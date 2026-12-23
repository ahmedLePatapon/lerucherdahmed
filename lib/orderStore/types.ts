import type { Availability } from "@/lib/availability";
import type { Order } from "@/lib/orders";

export type OrderStatus = "en_attente" | "confirmee" | "retiree" | "non_retiree" | "annulee" | "expiree";

/** Commande telle qu'elle est enregistrée. */
export interface StoredOrder extends Order {
    id: string;
    status: OrderStatus;
    createdAt: Date;
    confirmedAt: Date | null;
    tokenExpiresAt: Date | null;
}

export interface PendingOrderInput {
    order: Order;
    /** Empreinte du lien de confirmation (le lien lui-même n'est jamais stocké). */
    tokenHash: string;
    tokenExpiresAt: Date;
    /** Adresse IP brouillée, pour les limites de demandes. */
    ipHash: string;
    now: Date;
}

/** Où en est un lien de confirmation. */
export type TokenState = "pending" | "already" | "expired" | "invalid";

export type ConfirmResult =
    | { kind: "confirmed"; order: StoredOrder }
    | { kind: "already"; order: StoredOrder }
    | { kind: "expired" }
    | { kind: "invalid" }
    /** Le marché a été fermé ce jour-là entre-temps. */
    | { kind: "closed" }
    /** Le créneau s'est rempli entre-temps. */
    | { kind: "full" }
    /** Un des miels n'est plus disponible en quantité suffisante. */
    | { kind: "sold_out" };

export interface OrderStore {
    /** Enregistre une commande en attente de confirmation. */
    createPendingOrder(input: PendingOrderInput): Promise<void>;
    /** Demandes récentes pour cette adresse IP (dernière heure) et cet e-mail (dernières 24 h). */
    countRecentRequests(query: { ipHash: string; emailKey: string; now: Date }): Promise<{ byIp: number; byEmail: number }>;
    /** Commande liée à un lien de confirmation, quel que soit son statut. */
    findByToken(tokenHash: string): Promise<StoredOrder | null>;
    /**
     * Confirme la commande si elle est encore en attente, que le lien n'a pas
     * expiré, que la date n'est pas fermée, qu'il reste de la place dans le
     * créneau et assez de stock ; le stock est alors décompté. L'opération est
     * atomique : deux clics simultanés ne confirment qu'une fois, et deux
     * clients ne peuvent pas prendre le même dernier pot ou la même dernière place.
     */
    confirm(tokenHash: string, now: Date, defaultCapacity: number): Promise<ConfirmResult>;

    /** Dates fermées, créneaux pris (entre deux dates « AAAA-MM-JJ »), stock et capacités. */
    getAvailability(window: { from: string; to: string }): Promise<Availability>;
    /** Fixe le nombre de pots disponibles d'un miel (null : ne plus suivre son stock). */
    setStock(productSlug: string, quantity: number | null): Promise<void>;
    /** Ferme un marché à une date. */
    addClosure(closure: { pointId: string; date: string; reason?: string }): Promise<void>;
    /** Rouvre un marché à une date. */
    removeClosure(pointId: string, date: string): Promise<void>;
    /** Nombre maximum de commandes par créneau pour un marché (null : valeur par défaut). */
    setSlotCapacity(pointId: string, maxOrdersPerSlot: number | null): Promise<void>;
}

/** État d'un lien de confirmation d'après la commande qu'il désigne. */
export function tokenState(order: StoredOrder | null, now: Date): TokenState {
    if (!order) return "invalid";
    switch (order.status) {
        case "en_attente":
            return order.tokenExpiresAt && order.tokenExpiresAt > now ? "pending" : "expired";
        case "confirmee":
        case "retiree":
        case "non_retiree":
            return "already";
        case "expiree":
            return "expired";
        case "annulee":
            return "invalid";
    }
}
