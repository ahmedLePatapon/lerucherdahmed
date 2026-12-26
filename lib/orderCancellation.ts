import { formatTime } from "@/lib/data/pickup";
import { parisTimeToDate } from "@/lib/parisTime";
import type { StoredOrder } from "@/lib/orderStore/types";

/** Page ouverte par le lien « Annuler ma commande » de l'e-mail de confirmation. */
export const CANCEL_PATH = "/commander/annuler";

/** Le client peut annuler en ligne jusqu'à 24 heures avant le début de son créneau. */
export const CANCEL_NOTICE_HOURS = 24;

/** Dernier moment pour annuler en ligne. */
export function cancellationDeadline(order: Pick<StoredOrder, "pickup">): Date {
    const start = parisTimeToDate(order.pickup.date, order.pickup.slot.split("-")[0]);
    return new Date(start.getTime() - CANCEL_NOTICE_HOURS * 3_600_000);
}

/** Seule une commande confirmée, avant la limite, s'annule en ligne. */
export function canCustomerCancel(order: Pick<StoredOrder, "pickup" | "status">, now: Date): boolean {
    return order.status === "confirmee" && now < cancellationDeadline(order);
}

/** « vendredi 25 décembre à 8 h 30 », à l'heure de Paris. */
export function formatDeadline(deadline: Date): string {
    const parts = Object.fromEntries(
        new Intl.DateTimeFormat("fr-FR", {
            timeZone: "Europe/Paris",
            weekday: "long",
            day: "numeric",
            month: "long",
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
        })
            .formatToParts(deadline)
            .map((part) => [part.type, part.value])
    );
    return `${parts.weekday} ${parts.day} ${parts.month} à ${formatTime(`${parts.hour}:${parts.minute}`)}`;
}
