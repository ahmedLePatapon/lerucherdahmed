"use server";

import { headers } from "next/headers";
import { clientIp, detectRobot, hashIp, overRequestLimit } from "@/lib/antiSpam";
import { contactInfo } from "@/lib/data/contact";
import { orderMailConfig, sellerWithdrawalEmail, sendEmail, withdrawalReceiptEmail } from "@/lib/orderEmail";
import { getOrderStore, ipHashSecret } from "@/lib/orderStore";
import { formatWithdrawalDate, validateWithdrawal, type WithdrawalErrors, type WithdrawalValues } from "@/lib/withdrawals";

export type WithdrawalState =
    | { status: "idle" }
    | { status: "invalid"; errors: WithdrawalErrors }
    | { status: "error"; message: string }
    | {
          status: "received";
          values: WithdrawalValues;
          /** Date et heure de la déclaration, à Paris. */
          receivedAt: string;
          /** L'accusé de réception est parti par e-mail. */
          acknowledged: boolean;
      };

/** Le client doit toujours pouvoir exercer son droit : chaque refus donne l'autre moyen de le faire. */
const OTHERWISE = `Vous pouvez aussi vous rétracter par e-mail à ${contactInfo.email}.`;

/**
 * Enregistre la rétractation, puis envoie l'accusé de réception au client et
 * prévient le Rucher. La réponse est la même que la référence existe ou non :
 * la page ne dit pas à un inconnu si une commande existe.
 */
export async function submitWithdrawal(_previous: WithdrawalState, formData: FormData): Promise<WithdrawalState> {
    const now = new Date();
    const ip = clientIp(await headers());

    if (await detectRobot(formData, ip, now, "rétractation")) {
        return { status: "error", message: `Votre déclaration n'est pas partie. Patientez quelques secondes et réessayez. ${OTHERWISE}` };
    }

    const { values, errors } = validateWithdrawal(formData);
    if (Object.keys(errors).length > 0) return { status: "invalid", errors };

    const store = getOrderStore();
    const config = orderMailConfig();
    const declaration = { ...values, now };
    let id: string;
    try {
        if (!store) throw new Error("Supabase n'est pas configuré.");
        const ipHash = hashIp(ip, ipHashSecret());
        const recent = { ipHash, emailKey: values.email.toLowerCase(), now };
        // En « dry run », rien n'est envoyé : pas de limite.
        if (!config.dryRun && overRequestLimit(await store.countRecentWithdrawals(recent))) {
            return { status: "error", message: `Vous avez déjà envoyé plusieurs déclarations récemment. ${OTHERWISE}` };
        }
        id = await store.createWithdrawal({ ...declaration, ipHash });
    } catch (error) {
        console.error("[rétractation] enregistrement impossible", error);
        return { status: "error", message: `Votre déclaration n'a pas pu être enregistrée. ${OTHERWISE}` };
    }

    // Le Rucher d'abord : il doit être prévenu même si l'accusé de réception échoue.
    try {
        await sendEmail(sellerWithdrawalEmail(declaration, config.sellerAddress), config);
    } catch (error) {
        // Elle apparaît dans l'administration même sans cet e-mail.
        console.error(`[rétractation] e-mail au Rucher non envoyé (${id})`, error);
    }

    let acknowledged = false;
    try {
        await sendEmail(withdrawalReceiptEmail(declaration, config.sellerAddress), config);
        acknowledged = true;
        await store.setWithdrawalAcknowledged(id, new Date());
    } catch (error) {
        console.error(`[rétractation] accusé de réception (${id})`, error);
    }

    return { status: "received", values, receivedAt: formatWithdrawalDate(now), acknowledged };
}
