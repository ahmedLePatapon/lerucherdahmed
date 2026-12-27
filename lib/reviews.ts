import { containsLink } from "@/lib/antiSpam";
import type { StoredOrder } from "@/lib/orderStore/types";

/** Avis des clients : seul un client qui a retiré sa commande en reçoit le lien. */

/** Page ouverte par le lien « Donner mon avis » de l'e-mail. */
export const REVIEW_PATH = "/avis";

/** Durée de validité du lien, en jours. */
export const REVIEW_LINK_DAYS = 90;

/** Délai maximum annoncé pour relire un avis, puis le publier ou le refuser. */
export const REVIEW_PUBLICATION_DAYS = 15;

/** Un avis est supprimé 3 ans après le retrait, comme les coordonnées du client. */
export const REVIEW_RETENTION_YEARS = 3;

export const MAX_REVIEW_COMMENT = 1000;
const MAX_REVIEW_AUTHOR = 50;

export type ReviewStatus = "en_attente" | "publiee" | "refusee";

/**
 * Seuls motifs de refus possibles, affichés aux visiteurs et communiqués au
 * client. Une mauvaise note n'en est pas un.
 */
export const REFUSAL_REASONS = {
    injurieux: "il contient des propos injurieux, discriminatoires ou contraires à la loi",
    "donnees-personnelles": "il contient des informations personnelles (nom complet, téléphone, adresse…)",
    "hors-sujet": "il ne porte ni sur le miel ni sur la commande",
    publicite: "il contient de la publicité",
    "demande-client": "son auteur a demandé son retrait",
} as const;

export type RefusalReason = keyof typeof REFUSAL_REASONS;

export function isRefusalReason(value: string): value is RefusalReason {
    return Object.hasOwn(REFUSAL_REASONS, value);
}

/** Avis écrit par un client sur un miel de sa commande. */
export interface ReviewInput {
    productSlug: string;
    productName: string;
    rating: number;
    comment: string;
    author: string;
}

export interface StoredReview extends ReviewInput {
    id: string;
    status: ReviewStatus;
    refusalReason: RefusalReason | null;
    /** Date de retrait de la commande, « AAAA-MM-JJ ». */
    pickupDate: string;
    createdAt: Date;
    publishedAt: Date | null;
    /** Commande liée ; jamais affichée sur le site public. */
    order: { reference: string; customerName: string; customerEmail: string };
}

/** Noms des champs du formulaire d'avis. */
export const REVIEW_FIELDS = {
    author: "author",
    rating: (slug: string) => `rating-${slug}`,
    comment: (slug: string) => `comment-${slug}`,
} as const;

export type ReviewErrors = Record<string, string>;

/** « Camille Martin » → « Camille M. », nom proposé pour signer l'avis. */
export function publicAuthor(name: string): string {
    const [first = "", ...rest] = name.trim().split(/\s+/);
    const last = rest.at(-1);
    return (last ? `${first} ${last[0].toUpperCase()}.` : first).slice(0, MAX_REVIEW_AUTHOR);
}

/** Vrai si le lien d'avis de cette commande peut encore servir. */
export function canReview(order: Pick<StoredOrder, "status" | "reviewRequestedAt">, now: Date): boolean {
    return (
        order.status === "retiree" &&
        order.reviewRequestedAt !== null &&
        now.getTime() < order.reviewRequestedAt.getTime() + REVIEW_LINK_DAYS * 86_400_000
    );
}

/** Vérifie le formulaire d'avis. `lines` : les miels de la commande qui n'ont pas encore d'avis. */
export function validateReviews(
    form: Pick<FormData, "get">,
    lines: readonly { slug: string; name: string }[]
): { ok: true; reviews: ReviewInput[] } | { ok: false; errors: ReviewErrors } {
    const text = (name: string) => {
        const value = form.get(name);
        return typeof value === "string" ? value.trim() : "";
    };
    const errors: ReviewErrors = {};
    const reviews: ReviewInput[] = [];

    const author = text(REVIEW_FIELDS.author).replace(/\s+/g, " ");
    if (author.length < 2 || author.length > MAX_REVIEW_AUTHOR) {
        errors[REVIEW_FIELDS.author] = `Indiquez un nom de 2 à ${MAX_REVIEW_AUTHOR} caractères.`;
    } else if (containsLink(author)) {
        errors[REVIEW_FIELDS.author] = "Le nom ne doit pas contenir de lien.";
    }

    for (const { slug, name } of lines) {
        const rating = text(REVIEW_FIELDS.rating(slug));
        // Un retour à la ligne compte pour un caractère, comme dans le navigateur.
        const comment = text(REVIEW_FIELDS.comment(slug)).replace(/\r\n/g, "\n");
        if (!rating && !comment) continue;
        if (!/^[1-5]$/.test(rating)) {
            errors[REVIEW_FIELDS.rating(slug)] = "Choisissez une note de 1 à 5 étoiles.";
        }
        if (comment.length > MAX_REVIEW_COMMENT) {
            errors[REVIEW_FIELDS.comment(slug)] = "Votre commentaire ne doit pas dépasser 1 000 caractères.";
        } else if (containsLink(comment)) {
            errors[REVIEW_FIELDS.comment(slug)] = "Votre commentaire ne doit pas contenir de lien.";
        }
        reviews.push({ productSlug: slug, productName: name, rating: Number(rating), comment, author });
    }

    if (Object.keys(errors).length > 0) return { ok: false, errors };
    if (reviews.length === 0) return { ok: false, errors: { form: "Donnez une note à au moins un miel." } };
    return { ok: true, reviews };
}

/** Note moyenne arrondie au dixième ; null sans avis. */
export function averageRating(reviews: readonly Pick<ReviewInput, "rating">[]): number | null {
    if (reviews.length === 0) return null;
    return Math.round((reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length) * 10) / 10;
}

/** « 4,5 » */
export function formatRating(rating: number): string {
    return rating.toLocaleString("fr-FR");
}

/** « 27 décembre 2026 », à l'heure de Paris. */
export function formatReviewDate(date: Date): string {
    return new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", dateStyle: "long" }).format(date);
}
