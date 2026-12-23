import type { Product } from "@/lib/data/products";
import { pickupSettings, pickupSlots, upcomingPickupDates, type PickupPoint } from "@/lib/data/pickup";

/**
 * Ce qui limite les commandes au-delà du calendrier des marchés : dates
 * fermées, créneaux déjà pris et stock réel. Lu dans la base de données.
 */
export interface Availability {
    /** Dates fermées par marché. */
    closures: { pointId: string; date: string }[];
    /** Commandes confirmées par créneau (clé : slotKey). */
    booked: Record<string, number>;
    /** Capacité d'un créneau, par marché ; sinon la valeur par défaut. */
    capacity: Record<string, number>;
    /** Pots disponibles par miel suivi ; un miel absent n'est pas suivi. */
    stock: Record<string, number>;
}

/** Aucune restriction : sans base de données, seul le catalogue compte. */
export const NO_RESTRICTIONS: Availability = { closures: [], booked: {}, capacity: {}, stock: {} };

/** Statuts qui occupent une place dans un créneau. */
export const BOOKED_STATUSES = ["confirmee", "retiree", "non_retiree"] as const;

type Settings = typeof pickupSettings;

export function slotKey(pointId: string, date: string, slot: string): string {
    return `${pointId}|${date}|${slot}`;
}

export function isClosed(availability: Availability, pointId: string, date: string): boolean {
    return availability.closures.some((closure) => closure.pointId === pointId && closure.date === date);
}

function slotCapacity(availability: Availability, pointId: string, settings: Settings = pickupSettings): number {
    return availability.capacity[pointId] ?? settings.maxOrdersPerSlot;
}

export function isSlotFull(
    availability: Availability,
    pointId: string,
    date: string,
    slot: string,
    settings: Settings = pickupSettings
): boolean {
    return (availability.booked[slotKey(pointId, date, slot)] ?? 0) >= slotCapacity(availability, pointId, settings);
}

/** Pots restants d'un miel, ou undefined si son stock n'est pas suivi. */
export function stockFor(availability: Availability, slug: string): number | undefined {
    return availability.stock[slug];
}

/** Le produit avec sa disponibilité réelle : épuisé si son stock suivi est à zéro. */
export function withStock<T extends Product>(product: T, availability: Availability): T {
    const remaining = stockFor(availability, product.slug);
    if (remaining === undefined) return product;
    return { ...product, inStock: product.inStock && remaining > 0, quantity: remaining };
}

/**
 * Dates et créneaux encore proposés pour un marché : hors dates fermées, et
 * sans les jours dont tous les créneaux sont complets.
 */
export function pickupCalendar(
    point: PickupPoint,
    availability: Availability,
    now: Date = new Date(),
    settings: Settings = pickupSettings
): { dates: string[]; slots: string[]; fullSlots: Record<string, string[]> } {
    const slots = pickupSlots(point);
    const fullSlots: Record<string, string[]> = {};
    const dates = upcomingPickupDates(point, now, settings).filter((date) => {
        if (isClosed(availability, point.id, date)) return false;
        const full = slots.filter((slot) => isSlotFull(availability, point.id, date, slot, settings));
        if (full.length === slots.length) return false;
        if (full.length > 0) fullSlots[date] = full;
        return true;
    });
    return { dates, slots, fullSlots };
}

/** Période à lire dans la base : d'aujourd'hui à la dernière date proposée. */
export function availabilityWindow(now: Date = new Date(), settings: Settings = pickupSettings) {
    const day = 24 * 60 * 60 * 1000;
    const iso = (date: Date) => date.toISOString().slice(0, 10);
    return { from: iso(new Date(now.getTime() - day)), to: iso(new Date(now.getTime() + (settings.weeksAhead + 1) * 7 * day)) };
}
