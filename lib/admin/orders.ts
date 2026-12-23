import { BOOKED_STATUSES } from "@/lib/availability";
import { pickupPoints } from "@/lib/data/pickup";
import type { OrderFilter, OrderStatus, StoredOrder } from "@/lib/orderStore/types";

export const STATUS_LABELS: Record<OrderStatus, string> = {
    en_attente: "En attente de confirmation",
    confirmee: "À retirer",
    retiree: "Retirée",
    non_retiree: "Non retirée",
    annulee: "Annulée",
    expiree: "Expirée",
};

/** Choix du filtre « statut » de la liste des commandes. */
export const STATUS_FILTERS = {
    "a-retirer": { label: "À retirer", statuses: ["confirmee"] },
    retirees: { label: "Retirées", statuses: ["retiree"] },
    "non-retirees": { label: "Non retirées", statuses: ["non_retiree"] },
    annulees: { label: "Annulées", statuses: ["annulee"] },
    "en-attente": { label: "En attente de confirmation", statuses: ["en_attente"] },
    toutes: { label: "Toutes", statuses: undefined },
} as const satisfies Record<string, { label: string; statuses: readonly OrderStatus[] | undefined }>;

type StatusFilterKey = keyof typeof STATUS_FILTERS;

/** Date du jour à Paris, « AAAA-MM-JJ ». */
export function parisToday(now: Date = new Date()): string {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(now);
}

export function isIsoDate(value: unknown): value is string {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

type SearchParams = Record<string, string | string[] | undefined>;

function single(params: SearchParams, name: string): string | undefined {
    const value = params[name];
    return Array.isArray(value) ? value[0] : value;
}

export interface OrderListQuery {
    statusKey: StatusFilterKey;
    pointId: string;
    /** Champs « du » et « au » tels qu'affichés ; vide : pas de limite. */
    from: string;
    to: string;
    filter: OrderFilter;
}

/**
 * Filtres de la liste des commandes, lus dans l'URL. Par défaut : les
 * commandes à retirer, à partir d'aujourd'hui.
 */
export function parseOrderQuery(params: SearchParams, today: string): OrderListQuery {
    const status = single(params, "statut");
    const statusKey: StatusFilterKey = status && status in STATUS_FILTERS ? (status as StatusFilterKey) : "a-retirer";
    const marche = single(params, "marche") ?? "";
    const pointId = pickupPoints.some((point) => point.id === marche) ? marche : "";
    const rawFrom = single(params, "du");
    const from = rawFrom === undefined ? today : isIsoDate(rawFrom) ? rawFrom : "";
    const rawTo = single(params, "au");
    const to = isIsoDate(rawTo) ? rawTo : "";

    return {
        statusKey,
        pointId,
        from,
        to,
        filter: {
            statuses: STATUS_FILTERS[statusKey].statuses,
            pointId: pointId || undefined,
            from: from || undefined,
            to: to || undefined,
        },
    };
}

/** Les commandes groupées par date de retrait, dans l'ordre reçu. */
export function groupByDate(orders: StoredOrder[]): { date: string; orders: StoredOrder[] }[] {
    const groups: { date: string; orders: StoredOrder[] }[] = [];
    for (const order of orders) {
        const last = groups.at(-1);
        if (last?.date === order.pickup.date) last.orders.push(order);
        else groups.push({ date: order.pickup.date, orders: [order] });
    }
    return groups;
}

export interface MarketPreparation {
    point: StoredOrder["pickup"]["point"];
    /** Pots à préparer par miel, triés par nom. */
    totals: { slug: string; name: string; weight: string; quantity: number }[];
    jars: number;
    amount: number;
    slots: { slot: string; orders: StoredOrder[] }[];
}

/**
 * Fiche de préparation d'une journée : pour chaque marché, le total à
 * préparer par miel, puis les commandes créneau par créneau. Seules les
 * commandes confirmées (retirées ou non) comptent.
 */
export function preparationSheet(orders: StoredOrder[]): MarketPreparation[] {
    const booked = orders.filter((order) => (BOOKED_STATUSES as readonly string[]).includes(order.status));
    const byPoint = new Map<string, StoredOrder[]>();
    for (const order of booked) {
        const list = byPoint.get(order.pickup.point.id) ?? [];
        list.push(order);
        byPoint.set(order.pickup.point.id, list);
    }

    const rank = (pointId: string) => {
        const index = pickupPoints.findIndex((point) => point.id === pointId);
        return index === -1 ? pickupPoints.length : index;
    };

    return [...byPoint.entries()]
        .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
        .map(([, pointOrders]) => {
            const totals = new Map<string, MarketPreparation["totals"][number]>();
            for (const line of pointOrders.flatMap((order) => order.lines)) {
                const total = totals.get(line.slug) ?? { slug: line.slug, name: line.name, weight: line.weight, quantity: 0 };
                total.quantity += line.quantity;
                totals.set(line.slug, total);
            }
            const slots = new Map<string, StoredOrder[]>();
            for (const order of pointOrders) {
                slots.set(order.pickup.slot, [...(slots.get(order.pickup.slot) ?? []), order]);
            }
            const sortedTotals = [...totals.values()].sort((a, b) => a.name.localeCompare(b.name, "fr"));
            return {
                point: pointOrders[0].pickup.point,
                totals: sortedTotals,
                jars: sortedTotals.reduce((sum, total) => sum + total.quantity, 0),
                amount: Math.round(pointOrders.reduce((sum, order) => sum + order.total, 0) * 100) / 100,
                slots: [...slots.entries()]
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([slot, slotOrders]) => ({ slot, orders: slotOrders })),
            };
        });
}

/** « 2 × Miel d'Acacia (500g), 1 × Miel de Châtaignier (500g) » */
export function orderContents(order: StoredOrder): string {
    return order.lines.map((line) => `${line.quantity} × ${line.name} (${line.weight})`).join(", ");
}
