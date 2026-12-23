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
    | { kind: "invalid" };

export interface OrderStore {
    /** Enregistre une commande en attente de confirmation. */
    createPendingOrder(input: PendingOrderInput): Promise<void>;
    /** Demandes récentes pour cette adresse IP (dernière heure) et cet e-mail (dernières 24 h). */
    countRecentRequests(query: { ipHash: string; emailKey: string; now: Date }): Promise<{ byIp: number; byEmail: number }>;
    /** Commande liée à un lien de confirmation, quel que soit son statut. */
    findByToken(tokenHash: string): Promise<StoredOrder | null>;
    /**
     * Confirme la commande si elle est encore en attente et que le lien n'a pas
     * expiré. L'opération est atomique : deux clics simultanés ne confirment qu'une fois.
     */
    confirm(tokenHash: string, now: Date): Promise<ConfirmResult>;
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

/** Résultat d'une confirmation qui n'a pas abouti, d'après l'état actuel de la commande. */
export function unconfirmedResult(order: StoredOrder | null, now: Date): ConfirmResult {
    const state = tokenState(order, now);
    if (state === "already" && order) return { kind: "already", order };
    // Un lien encore « pending » ici a expiré entre la lecture et la mise à jour.
    return { kind: state === "invalid" ? "invalid" : "expired" };
}
