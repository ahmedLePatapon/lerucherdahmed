"use server";

import { headers } from "next/headers";
import {
    STARTED_AT_FIELD,
    TURNSTILE_FIELD,
    clientIp,
    hashIp,
    overRequestLimit,
    submittedTooFast,
    verifyTurnstile,
} from "@/lib/antiSpam";
import { contactInfo } from "@/lib/data/contact";
import { createOrderReference, isStillAvailable, validateOrder, type OrderErrors } from "@/lib/orders";
import {
    customerOrderEmail,
    orderMailConfig,
    sellerOrderEmail,
    sendEmail,
    verificationEmail,
} from "@/lib/orderEmail";
import { pickupSettings } from "@/lib/data/pickup";
import { getOrderStore, ipHashSecret, loadAvailability, visibleCatalog, visiblePickupPoints } from "@/lib/orderStore";
import { CONFIRMATION_PATH, CONFIRMATION_TTL_MS, createConfirmationToken, hashConfirmationToken } from "@/lib/orderStore/token";
import { tokenState } from "@/lib/orderStore/types";
import { SITE_URL } from "@/lib/seo";
import { CANCEL_PATH } from "@/lib/orderCancellation";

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
    | {
          status: "confirmed";
          reference: string;
          alreadyConfirmed: boolean;
          /** Lien « Annuler ma commande », renvoyé seulement en « dry run ». */
          testCancelLink?: string;
      };

const REJECTED = "Votre commande n'a pas pu être envoyée. Patientez quelques secondes et réessayez.";
const UNAVAILABLE = `Les commandes en ligne sont momentanément indisponibles. Appelez-nous au ${contactInfo.phone}.`;
const CONFIRM_ERRORS = {
    expired: "Ce lien de confirmation a expiré. Refaites votre commande.",
    invalid: "Ce lien de confirmation n'est plus valable. Refaites votre commande.",
    closed: "Le marché choisi est finalement fermé ce jour-là. Refaites votre commande pour une autre date.",
    full: "Le créneau choisi vient d'être complété. Refaites votre commande en choisissant un autre créneau.",
    sold_out:
        "Un des miels de votre commande vient d'être épuisé ou n'est plus disponible en quantité suffisante. Refaites votre commande.",
} as const;
const NO_LONGER_AVAILABLE =
    "Cette commande ne peut plus être confirmée : la date de retrait ou un des miels n'est plus disponible. Refaites votre commande.";

/**
 * Première étape : vérifie le formulaire et envoie au client un e-mail avec un
 * lien de confirmation. Rien n'est envoyé au Rucher tant que le client n'a pas confirmé.
 */
export async function requestOrder(_previous: OrderState, formData: FormData): Promise<OrderState> {
    const now = new Date();
    const ip = clientIp(await headers());

    let products;
    let points;
    try {
        [products, points] = await Promise.all([visibleCatalog(), visiblePickupPoints()]);
    } catch (error) {
        console.error("[commande] lecture du catalogue ou des marchés impossible", error);
        return { status: "error", message: UNAVAILABLE };
    }

    // Robots : champ piège rempli ou formulaire envoyé en moins de 3 secondes.
    const result = validateOrder(formData, { now, products, points, availability: await loadAvailability(now) });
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

    const store = getOrderStore();
    if (!store) {
        console.error("[commande] Supabase n'est pas configuré : impossible d'enregistrer la commande.");
        return { status: "error", message: UNAVAILABLE };
    }
    const config = orderMailConfig();
    const order = { ...result.order, reference: createOrderReference(now) };
    const ipHash = hashIp(ip, ipHashSecret());
    const emailKey = order.customer.email.toLowerCase();
    const { token, hash } = createConfirmationToken();

    try {
        // Limites par adresse IP et par e-mail. En « dry run », rien n'est envoyé : pas de limite.
        if (!config.dryRun && overRequestLimit(await store.countRecentRequests({ ipHash, emailKey, now }))) {
            console.warn(`[commande] limite atteinte (e-mail ${emailKey})`);
            return {
                status: "error",
                message: `Vous avez déjà passé plusieurs commandes récemment. Pour en ajouter une, appelez-nous au ${contactInfo.phone}.`,
            };
        }
        await store.createPendingOrder({
            order,
            tokenHash: hash,
            tokenExpiresAt: new Date(now.getTime() + CONFIRMATION_TTL_MS),
            ipHash,
            now,
        });
    } catch (error) {
        console.error("[commande] enregistrement impossible", error);
        return { status: "error", message: UNAVAILABLE };
    }

    // En « dry run », lien relatif : il fonctionne aussi en local et dans les tests.
    const path = `${CONFIRMATION_PATH}?t=${token}`;
    const link = config.dryRun ? path : `${SITE_URL}${path}`;

    try {
        await sendEmail(verificationEmail(order, link, config.sellerAddress), config);
    } catch (error) {
        console.error(`[commande] e-mail de confirmation de ${order.reference} non envoyé`, error);
        return {
            status: "error",
            message:
                "L'e-mail de confirmation n'a pas pu être envoyé. Vérifiez votre adresse, réessayez dans quelques instants ou contactez-nous par téléphone.",
        };
    }

    return { status: "sent", email: order.customer.email, testLink: config.dryRun ? link : undefined };
}

/**
 * Seconde étape, depuis le lien de l'e-mail : la commande est relue, revalidée,
 * puis envoyée au Rucher, et le client reçoit sa confirmation définitive.
 */
export async function confirmOrder(_previous: ConfirmState, formData: FormData): Promise<ConfirmState> {
    const store = getOrderStore();
    if (!store) {
        console.error("[commande] Supabase n'est pas configuré : impossible de confirmer la commande.");
        return { status: "error", message: UNAVAILABLE };
    }
    const config = orderMailConfig();
    const now = new Date();
    const token = formData.get("token");
    const tokenHash = hashConfirmationToken(typeof token === "string" ? token : "");

    let result;
    try {
        // Vérifie d'abord que la date de retrait et les miels sont toujours disponibles.
        const pending = await store.findByToken(tokenHash);
        if (
            pending &&
            tokenState(pending, now) === "pending" &&
            !isStillAvailable(pending, {
                now,
                products: await visibleCatalog(),
                points: await visiblePickupPoints(),
                availability: await loadAvailability(now),
            })
        ) {
            return { status: "error", message: NO_LONGER_AVAILABLE };
        }
        result = await store.confirm(tokenHash, now, pickupSettings.maxOrdersPerSlot);
    } catch (error) {
        console.error("[commande] confirmation impossible", error);
        return { status: "error", message: UNAVAILABLE };
    }

    if (result.kind === "already") {
        return { status: "confirmed", reference: result.order.reference, alreadyConfirmed: true };
    }
    if (result.kind !== "confirmed") {
        return { status: "error", message: CONFIRM_ERRORS[result.kind] };
    }

    const { order } = result;

    // Lien « Annuler ma commande » pour le client ; sans lui, l'e-mail part quand même.
    let cancelLink: string | undefined;
    try {
        const cancel = createConfirmationToken();
        await store.setCancelToken(order.id, cancel.hash);
        const path = `${CANCEL_PATH}?t=${cancel.token}`;
        cancelLink = config.dryRun ? path : `${SITE_URL}${path}`;
    } catch (error) {
        console.error(`[commande] lien d'annulation de ${order.reference} non créé`, error);
    }

    try {
        await sendEmail(sellerOrderEmail(order, config.sellerAddress), config);
    } catch (error) {
        // La commande est enregistrée : elle apparaîtra dans l'administration même sans cet e-mail.
        console.error(`[commande] e-mail de ${order.reference} au Rucher non envoyé`, error);
    }
    try {
        await sendEmail(customerOrderEmail(order, config.sellerAddress, cancelLink), config);
    } catch (error) {
        console.error(`[commande] confirmation ${order.reference} non envoyée au client`, error);
    }

    return {
        status: "confirmed",
        reference: order.reference,
        alreadyConfirmed: false,
        testCancelLink: config.dryRun ? cancelLink : undefined,
    };
}
