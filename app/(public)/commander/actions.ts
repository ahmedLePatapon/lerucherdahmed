"use server";

import { headers } from "next/headers";
import {
    STARTED_AT_FIELD,
    TURNSTILE_FIELD,
    clientIp,
    confirmedOrders,
    ordersPerEmail,
    ordersPerIp,
    submittedTooFast,
    verifyTurnstile,
} from "@/lib/antiSpam";
import { contactInfo } from "@/lib/data/contact";
import { createOrderReference, validateOrder, type OrderErrors } from "@/lib/orders";
import {
    customerOrderEmail,
    orderMailConfig,
    sellerOrderEmail,
    sendEmail,
    verificationEmail,
} from "@/lib/orderEmail";
import { CONFIRMATION_PATH, createOrderToken, openPendingOrder } from "@/lib/orderToken";
import { SITE_URL } from "@/lib/seo";

export type OrderState =
    | { status: "idle" }
    | { status: "invalid"; errors: OrderErrors }
    | { status: "error"; message: string }
    | {
          status: "sent";
          email: string;
          /** Lien de confirmation, renvoyé seulement en « dry run » (aucun e-mail ne part). */
          testLink?: string;
      };

export type ConfirmState =
    | { status: "idle" }
    | { status: "error"; message: string }
    | { status: "confirmed"; reference: string; alreadyConfirmed: boolean };

const REJECTED = "Votre commande n'a pas pu être envoyée. Patientez quelques secondes et réessayez.";
const UNAVAILABLE = `Les commandes en ligne sont momentanément indisponibles. Appelez-nous au ${contactInfo.phone}.`;

/**
 * Première étape : vérifie le formulaire et envoie au client un e-mail avec un
 * lien de confirmation. Rien n'est envoyé au Rucher tant que le client n'a pas confirmé.
 */
export async function requestOrder(_previous: OrderState, formData: FormData): Promise<OrderState> {
    const now = new Date();
    const ip = clientIp(await headers());

    // Robots : champ piège rempli ou formulaire envoyé en moins de 3 secondes.
    const result = validateOrder(formData, { now });
    if (!result.ok && result.spam) {
        console.warn(`[commande] champ piège rempli, envoi ignoré (IP ${ip})`);
        return { status: "error", message: REJECTED };
    }
    const startedAt = formData.get(STARTED_AT_FIELD);
    if (submittedTooFast(typeof startedAt === "string" ? startedAt : null, now.getTime())) {
        console.warn(`[commande] formulaire envoyé trop vite, envoi ignoré (IP ${ip})`);
        return { status: "error", message: REJECTED };
    }

    // Captcha Cloudflare Turnstile, s'il est configuré.
    const turnstileSecret = process.env.TURNSTILE_SECRET_KEY;
    if (turnstileSecret) {
        const token = formData.get(TURNSTILE_FIELD);
        if (!(await verifyTurnstile(typeof token === "string" ? token : "", turnstileSecret, ip))) {
            return { status: "error", message: "La vérification anti-robot a échoué. Réessayez." };
        }
    }

    if (!result.ok) {
        return { status: "invalid", errors: result.errors };
    }

    const config = orderMailConfig();
    if (!config.linkSecret) {
        console.error("[commande] ORDER_LINK_SECRET manquante : impossible de créer le lien de confirmation.");
        return { status: "error", message: UNAVAILABLE };
    }

    const order = { ...result.order, reference: createOrderReference(now) };

    // Limites par adresse IP et par e-mail. En « dry run », rien n'est envoyé : pas de limite.
    const emailKey = order.customer.email.toLowerCase();
    if (!config.dryRun && (ordersPerIp.isLimited(ip) || ordersPerEmail.isLimited(emailKey))) {
        console.warn(`[commande] limite atteinte (IP ${ip}, e-mail ${emailKey})`);
        return {
            status: "error",
            message: `Vous avez déjà passé plusieurs commandes récemment. Pour en ajouter une, appelez-nous au ${contactInfo.phone}.`,
        };
    }

    // En « dry run », lien relatif : il fonctionne aussi en local et dans les tests.
    const path = `${CONFIRMATION_PATH}?t=${createOrderToken(order, config.linkSecret, now.getTime())}`;
    const link = config.dryRun ? path : `${SITE_URL}${path}`;

    try {
        await sendEmail(verificationEmail(order, link, config.sellerAddress), config);
    } catch (error) {
        console.error("[commande] e-mail de confirmation non envoyé", error);
        return {
            status: "error",
            message:
                "L'e-mail de confirmation n'a pas pu être envoyé. Vérifiez votre adresse, réessayez dans quelques instants ou contactez-nous par téléphone.",
        };
    }

    ordersPerIp.record(ip);
    ordersPerEmail.record(emailKey);

    return { status: "sent", email: order.customer.email, testLink: config.dryRun ? link : undefined };
}

/**
 * Seconde étape, depuis le lien de l'e-mail : la commande est relue, revalidée,
 * puis envoyée au Rucher, et le client reçoit sa confirmation définitive.
 */
export async function confirmOrder(_previous: ConfirmState, formData: FormData): Promise<ConfirmState> {
    const config = orderMailConfig();
    if (!config.linkSecret) {
        console.error("[commande] ORDER_LINK_SECRET manquante : impossible de lire le lien de confirmation.");
        return { status: "error", message: UNAVAILABLE };
    }

    const token = formData.get("token");
    const pending = openPendingOrder(typeof token === "string" ? token : "", config.linkSecret);
    if (!pending.ok) {
        return {
            status: "error",
            message:
                pending.reason === "unavailable"
                    ? "Cette commande ne peut plus être confirmée : la date de retrait ou un des miels n'est plus disponible. Refaites votre commande."
                    : "Ce lien de confirmation n'est plus valable. Refaites votre commande.",
        };
    }

    const { order } = pending;
    if (confirmedOrders.isLimited(order.reference)) {
        return { status: "confirmed", reference: order.reference, alreadyConfirmed: true };
    }

    try {
        // L'e-mail au Rucher d'abord : sans lui, la commande n'existe pas.
        await sendEmail(sellerOrderEmail(order, config.sellerAddress), config);
    } catch (error) {
        console.error(`[commande] envoi de ${order.reference} au Rucher impossible`, error);
        return {
            status: "error",
            message:
                "Votre commande n'a pas pu être enregistrée. Réessayez dans quelques instants ou contactez-nous par téléphone.",
        };
    }
    confirmedOrders.record(order.reference);

    try {
        await sendEmail(customerOrderEmail(order, config.sellerAddress), config);
    } catch (error) {
        // La commande est bien reçue : on ne bloque pas le client pour sa confirmation.
        console.error(`[commande] confirmation ${order.reference} non envoyée au client`, error);
    }

    return { status: "confirmed", reference: order.reference, alreadyConfirmed: false };
}
