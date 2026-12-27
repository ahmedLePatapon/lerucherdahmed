import type { MarketPreparation } from "@/lib/admin/orders";
import { formatPickupDate, formatSlot } from "@/lib/data/pickup";
import type { OrderStatus } from "@/lib/orderStore/types";
import { addDays } from "@/lib/parisTime";

/** Une commande sur la fiche de préparation : seulement ce que l'écran affiche. */
export interface PrepOrder {
    id: string;
    reference: string;
    status: OrderStatus;
    name: string;
    phone: string;
    note: string;
    lines: { slug: string; name: string; weight: string; quantity: number }[];
    total: number;
}

export interface PrepMarket {
    id: string;
    name: string;
    totals: MarketPreparation["totals"];
    jars: number;
    amount: number;
    slots: { slot: string; label: string; orders: PrepOrder[] }[];
}

/** Données de la fiche pour le navigateur (sans e-mail ni dates internes). */
export function toPreparationView(sheet: MarketPreparation[]): PrepMarket[] {
    return sheet.map((market) => ({
        id: market.point.id,
        name: market.point.name,
        totals: market.totals,
        jars: market.jars,
        amount: market.amount,
        slots: market.slots.map(({ slot, orders }) => ({
            slot,
            label: formatSlot(slot),
            orders: orders.map((order) => ({
                id: order.id,
                reference: order.reference,
                status: order.status,
                name: order.customer.name,
                phone: order.customer.phone,
                note: order.customer.note,
                lines: order.lines.map(({ slug, name, weight, quantity }) => ({ slug, name, weight, quantity })),
                total: order.total,
            })),
        })),
    }));
}

/** « Aujourd'hui », « Demain », sinon « samedi 3 janvier ». */
export function dayLabel(date: string, today: string): string {
    if (date === today) return "Aujourd'hui";
    if (date === addDays(today, 1)) return "Demain";
    return formatPickupDate(date).replace(/ \d{4}$/, "");
}

/** Minuscules, sans accents ni espaces superflus. */
function normalize(text: string): string {
    return text
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/\s+/g, " ")
        .trim();
}

/** Recherche d'un client au marché : nom, référence ou téléphone, sans tenir compte des accents. */
export function matchesSearch(order: Pick<PrepOrder, "name" | "reference" | "phone">, query: string): boolean {
    const wanted = normalize(query);
    if (!wanted) return true;
    const digits = wanted.replace(/\D/g, "");
    return (
        normalize(order.name).includes(wanted) ||
        normalize(order.reference).includes(wanted) ||
        (digits.length >= 2 && digits === wanted.replace(/\s/g, "") && order.phone.replace(/\D/g, "").includes(digits))
    );
}
