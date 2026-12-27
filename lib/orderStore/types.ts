import type { Availability } from "@/lib/availability";
import type { StoredPickupPoint } from "@/lib/data/pickup";
import type { CatalogProduct } from "@/lib/data/products";
import type { Order } from "@/lib/orders";
import type { RefusalReason, ReviewInput, ReviewStatus, StoredReview } from "@/lib/reviews";

export type OrderStatus = "en_attente" | "confirmee" | "retiree" | "non_retiree" | "annulee" | "expiree";

/** Commande telle qu'elle est enregistrée. */
export interface StoredOrder extends Order {
    id: string;
    status: OrderStatus;
    createdAt: Date;
    confirmedAt: Date | null;
    tokenExpiresAt: Date | null;
    /** Rappel de la veille envoyé. */
    reminderSentAt: Date | null;
    /** Remise accordée par l'apiculteur, en pourcentage (0 : aucune). */
    discountPercent: number;
    /** Demande d'avis envoyée au client. */
    reviewRequestedAt: Date | null;
}

/** Une remise se met sur une commande à retirer, ou se corrige après le retrait. */
export const DISCOUNTABLE_STATUSES = ["confirmee", "retiree"] as const satisfies readonly OrderStatus[];

/** Statuts que l'administration peut donner à une commande confirmée. */
export type PickupStatus = "confirmee" | "retiree" | "non_retiree";

/** D'où l'on peut passer à chaque statut de retrait (le retour à « confirmée » corrige une erreur). */
export const PICKUP_TRANSITIONS: Record<PickupStatus, readonly OrderStatus[]> = {
    retiree: ["confirmee", "non_retiree"],
    non_retiree: ["confirmee", "retiree"],
    confirmee: ["retiree", "non_retiree"],
};

export interface OrderFilter {
    /** Dates de retrait, « AAAA-MM-JJ », bornes comprises. */
    from?: string;
    to?: string;
    statuses?: readonly OrderStatus[];
    pointId?: string;
}

export type CancelResult =
    | { kind: "cancelled"; order: StoredOrder }
    /** Déjà annulée, ou jamais confirmée et expirée. */
    | { kind: "already" }
    /** Retirée ou non retirée : la remettre « à retirer » avant de l'annuler. */
    | { kind: "not_cancellable" }
    | { kind: "not_found" };

export interface Closure {
    pointId: string;
    date: string;
    reason: string;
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

/** Rétractation déclarée en ligne. */
export interface Withdrawal {
    id: string;
    name: string;
    email: string;
    /** Référence telle que le client l'a saisie. */
    reference: string;
    /** Commande qui porte cette référence ; null si elle est inconnue. */
    order: StoredOrder | null;
    createdAt: Date;
    /** Accusé de réception envoyé au client. */
    acknowledgedAt: Date | null;
    refundedAt: Date | null;
}

export interface WithdrawalInput {
    name: string;
    email: string;
    reference: string;
    ipHash: string;
    now: Date;
}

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

    /** Commandes triées par date, créneau puis heure de commande. */
    listOrders(filter: OrderFilter): Promise<StoredOrder[]>;
    /** Marque une commande retirée, non retirée ou de nouveau à retirer ; false si le statut actuel ne le permet pas. */
    setPickupStatus(orderId: string, status: PickupStatus, now: Date): Promise<boolean>;
    /** Remise en pourcentage (0 à 100) sur une commande confirmée ou retirée ; false sinon. */
    setDiscount(orderId: string, percent: number): Promise<boolean>;
    /** Annule une commande ; une commande confirmée rend ses pots au stock. Atomique. */
    cancelOrder(orderId: string, now: Date): Promise<CancelResult>;
    /** Dates fermées à partir d'une date « AAAA-MM-JJ », triées. */
    listClosures(from: string): Promise<Closure[]>;

    /** Enregistre l'empreinte du lien « Annuler ma commande » envoyé au client. */
    setCancelToken(orderId: string, tokenHash: string): Promise<void>;
    /** Commande liée à un lien d'annulation, quel que soit son statut. */
    findByCancelToken(tokenHash: string): Promise<StoredOrder | null>;
    /**
     * Note l'envoi du rappel de la veille : renvoie false s'il était déjà
     * noté (deux exécutions simultanées n'envoient qu'un rappel). null efface
     * la note, si l'envoi a échoué.
     */
    setReminderSent(orderId: string, at: Date | null): Promise<boolean>;
    /**
     * Note la demande d'avis d'une commande retirée et l'empreinte de son lien.
     * Renvoie la commande, ou null si elle n'est pas retirée, si la demande est
     * déjà partie ou si ses coordonnées sont effacées (deux clics n'envoient qu'un e-mail).
     */
    requestReview(orderId: string, tokenHash: string, now: Date): Promise<StoredOrder | null>;
    /** Efface la demande d'avis, si l'envoi a échoué. */
    clearReviewRequest(orderId: string): Promise<void>;
    /** Commande liée à un lien d'avis, avec les miels déjà notés. */
    findByReviewToken(tokenHash: string): Promise<{ order: StoredOrder; reviewedSlugs: string[] } | null>;
    /** Enregistre les avis d'une commande, tous ou aucun ; false si l'un des miels est déjà noté. */
    addReviews(order: StoredOrder, reviews: ReviewInput[], now: Date): Promise<boolean>;
    /** Avis du plus récent au plus ancien (date de publication, sinon de dépôt). */
    listReviews(filter: ReviewFilter): Promise<StoredReview[]>;
    /** Publie ou refuse un avis ; null s'il n'existe pas ou a déjà ce statut. */
    moderateReview(reviewId: string, decision: ReviewDecision, now: Date): Promise<StoredReview | null>;

    /** Enregistre une rétractation, même si la référence est inconnue ; renvoie son identifiant. */
    createWithdrawal(input: WithdrawalInput): Promise<string>;
    /** Rétractations récentes, avec les mêmes limites que les commandes. */
    countRecentWithdrawals(query: { ipHash: string; emailKey: string; now: Date }): Promise<{ byIp: number; byEmail: number }>;
    /** Note l'envoi de l'accusé de réception. */
    setWithdrawalAcknowledged(id: string, at: Date): Promise<void>;
    /** Note le remboursement (null : pas encore remboursée) ; false si la rétractation n'existe plus. */
    setWithdrawalRefunded(id: string, at: Date | null): Promise<boolean>;
    /** Toutes les rétractations, de la plus récente à la plus ancienne. */
    listWithdrawals(): Promise<Withdrawal[]>;

    /** Purge des données personnelles (voir la politique de confidentialité). */
    purge(now: Date): Promise<PurgeResult>;

    /** Tout le catalogue, miels masqués compris, dans l'ordre d'affichage. */
    listProducts(): Promise<CatalogProduct[]>;
    /** Ajoute un miel ; false si ce slug existe déjà. */
    createProduct(product: CatalogProduct): Promise<boolean>;
    /** Modifie un miel (son slug ne change pas) ; false s'il n'existe pas. */
    updateProduct(product: CatalogProduct): Promise<boolean>;
    /** Supprime un miel jamais commandé ; un miel commandé se masque. Atomique. */
    deleteProduct(slug: string): Promise<DeleteProductResult>;
    /** Enregistre la photo d'un miel et renvoie son adresse publique. */
    uploadProductImage(slug: string, image: ProductImage): Promise<string>;
    /** Supprime une photo envoyée ; une image du site (/images/…) est ignorée. */
    deleteProductImage(url: string): Promise<void>;

    /** Tous les marchés, masqués compris, dans l'ordre d'affichage. */
    listPickupPoints(): Promise<StoredPickupPoint[]>;
    /** Ajoute un marché ; false si cet identifiant existe déjà. */
    createPickupPoint(point: StoredPickupPoint): Promise<boolean>;
    /** Modifie un marché (son identifiant ne change pas) ; false s'il n'existe pas. */
    updatePickupPoint(point: StoredPickupPoint): Promise<boolean>;
    /** Supprime un marché sans commande, avec ses dates fermées et sa capacité. Atomique. */
    deletePickupPoint(id: string): Promise<DeleteProductResult>;
}

export interface ReviewFilter {
    status: ReviewStatus;
    productSlug?: string;
}

export type ReviewDecision = { status: "publiee" } | { status: "refusee"; reason: RefusalReason };

/** Résultat d'une suppression : un miel ou un marché présent dans une commande ne se supprime pas. */
export type DeleteProductResult = "deleted" | "ordered" | "not_found";

/** Photo vérifiée côté serveur (format reconnu à son contenu). */
export interface ProductImage {
    bytes: Uint8Array;
    contentType: "image/jpeg" | "image/png" | "image/webp";
}

export interface PurgeResult {
    /** Commandes jamais confirmées, supprimées après 48 heures. */
    deleted: number;
    /** Adresses IP brouillées effacées après 24 heures. */
    ipCleared: number;
    /** Commandes dont les coordonnées sont effacées, 3 ans après le retrait. */
    anonymized: number;
    /** Rétractations supprimées après 3 ans. */
    withdrawals: number;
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
