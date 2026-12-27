import { createHash } from "node:crypto";
import { amountDue } from "@/lib/orders";
import type { StoredOrder } from "@/lib/orderStore/types";

/** Un client est reconnu à son adresse e-mail (le nom peut s'écrire autrement d'une fois à l'autre). */
function customerKey(email: string): string {
    return email.trim().toLowerCase();
}

/** Identifiant de la fiche client dans l'adresse de la page, sans y mettre l'e-mail. */
export function customerId(email: string): string {
    return createHash("sha256").update(customerKey(email)).digest("hex").slice(0, 16);
}

/**
 * Nombre de commandes déjà retirées par le même client, avant la date de
 * retrait de chaque commande. `retired` : les commandes retirées, toutes dates.
 */
export function previousPickupsCounter(retired: StoredOrder[]): (order: Pick<StoredOrder, "id" | "customer" | "pickup">) => number {
    const dates = new Map<string, { id: string; date: string }[]>();
    for (const order of retired) {
        if (order.status !== "retiree" || !order.customer.email) continue;
        const key = customerKey(order.customer.email);
        dates.set(key, [...(dates.get(key) ?? []), { id: order.id, date: order.pickup.date }]);
    }
    return (order) =>
        order.customer.email
            ? (dates.get(customerKey(order.customer.email)) ?? []).filter((past) => past.id !== order.id && past.date < order.pickup.date).length
            : 0;
}

export interface CustomerSummary {
    id: string;
    name: string;
    email: string;
    phone: string;
    /** Commandes retirées. */
    pickups: number;
    /** Pots retirés. */
    jars: number;
    /** Montant encaissé (remises déduites). */
    spent: number;
    /** Commandes réservées mais pas venues chercher. */
    noShows: number;
    lastPickup: string | null;
}

/**
 * Les clients, du plus fidèle au moins fidèle (commandes retirées, puis montant).
 * Seules les commandes retirées ou « pas venu » comptent ; les coordonnées
 * affichées sont celles de la commande la plus récente.
 */
export function summarizeCustomers(orders: StoredOrder[]): CustomerSummary[] {
    const customers = new Map<string, CustomerSummary & { latest: string }>();
    for (const order of orders) {
        if (!order.customer.email || (order.status !== "retiree" && order.status !== "non_retiree")) continue;
        const key = customerKey(order.customer.email);
        const customer = customers.get(key) ?? {
            id: customerId(order.customer.email),
            name: order.customer.name,
            email: order.customer.email,
            phone: order.customer.phone,
            pickups: 0,
            jars: 0,
            spent: 0,
            noShows: 0,
            lastPickup: null,
            latest: "",
        };
        if (order.pickup.date >= customer.latest) {
            Object.assign(customer, { name: order.customer.name, email: order.customer.email, phone: order.customer.phone, latest: order.pickup.date });
        }
        if (order.status === "retiree") {
            customer.pickups += 1;
            customer.jars += order.lines.reduce((sum, line) => sum + line.quantity, 0);
            customer.spent = Math.round((customer.spent + amountDue(order)) * 100) / 100;
            if (!customer.lastPickup || order.pickup.date > customer.lastPickup) customer.lastPickup = order.pickup.date;
        } else {
            customer.noShows += 1;
        }
        customers.set(key, customer);
    }
    return [...customers.values()]
        .map((customer): CustomerSummary => {
            const { id, name, email, phone, pickups, jars, spent, noShows, lastPickup } = customer;
            return { id, name, email, phone, pickups, jars, spent, noShows, lastPickup };
        })
        .sort((a, b) => b.pickups - a.pickups || b.spent - a.spent || a.name.localeCompare(b.name, "fr"));
}
