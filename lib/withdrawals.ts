import { containsLink } from "@/lib/antiSpam";
import type { Withdrawal } from "@/lib/orderStore/types";
import { EMAIL_PATTERN } from "@/lib/orders";
import { addDays, parisToday } from "@/lib/parisTime";

/** Rétractation en ligne : la page publique, l'accusé de réception et le suivi dans l'administration. */

export const WITHDRAWAL_PATH = "/retractation";

/** Libellés sans ambiguïté du lien et du bouton, comme la loi le demande. */
export const WITHDRAWAL_LINK_LABEL = "Renoncer au contrat ici";
export const WITHDRAWAL_CONFIRM_LABEL = "Confirmer la rétractation";

/** Délai de rétractation après le retrait, et de remboursement après la déclaration. */
export const WITHDRAWAL_DAYS = 14;

export const WITHDRAWAL_FIELDS = { name: "name", reference: "reference", email: "email" } as const;

type WithdrawalField = keyof typeof WITHDRAWAL_FIELDS;
export type WithdrawalValues = Record<WithdrawalField, string>;
export type WithdrawalErrors = Partial<Record<WithdrawalField, string>>;

/** Lit et vérifie la déclaration ; la référence n'est pas comparée aux commandes, pour ne rien révéler. */
export function validateWithdrawal(form: Pick<FormData, "get">): { values: WithdrawalValues; errors: WithdrawalErrors } {
    const line = (name: string) => {
        const value = form.get(name);
        return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
    };
    const values = {
        name: line(WITHDRAWAL_FIELDS.name),
        reference: line(WITHDRAWAL_FIELDS.reference),
        email: line(WITHDRAWAL_FIELDS.email),
    };

    const errors: WithdrawalErrors = {};
    if (values.name.length < 2 || values.name.length > 100 || containsLink(values.name)) {
        errors.name = "Indiquez vos nom et prénom.";
    }
    if (values.reference.length < 3 || values.reference.length > 60 || containsLink(values.reference)) {
        errors.reference = "Indiquez la référence de votre commande, ou sa date si vous ne l'avez plus.";
    }
    if (!EMAIL_PATTERN.test(values.email) || values.email.length > 200) {
        errors.email = "Indiquez une adresse e-mail valide.";
    }
    return { values, errors };
}

/** « dimanche 27 décembre 2026 à 14:05 », à l'heure de Paris. */
export function formatWithdrawalDate(date: Date): string {
    return new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", dateStyle: "full", timeStyle: "short" }).format(date);
}

/**
 * Dernier jour pour se rétracter : 14 jours après le retrait, reporté au lundi
 * s'il tombe un week-end. Un jour férié, non géré ici, le reporte aussi.
 */
export function withdrawalDeadline(pickupDate: string): string {
    const last = addDays(pickupDate, WITHDRAWAL_DAYS);
    const weekday = new Date(`${last}T00:00:00Z`).getUTCDay();
    return addDays(last, weekday === 6 ? 2 : weekday === 0 ? 1 : 0);
}

/** Dernier jour pour rembourser. */
export function refundDeadline(withdrawal: Pick<Withdrawal, "createdAt">): string {
    return addDays(parisToday(withdrawal.createdAt), WITHDRAWAL_DAYS);
}

export type WithdrawalTiming = "before_pickup" | "in_time" | "late" | "unknown";

/** La déclaration est-elle arrivée à temps ? */
export function withdrawalTiming({ order, createdAt }: Pick<Withdrawal, "order" | "createdAt">): WithdrawalTiming {
    if (!order) return "unknown";
    if (order.status !== "retiree") return "before_pickup";
    return parisToday(createdAt) <= withdrawalDeadline(order.pickup.date) ? "in_time" : "late";
}
