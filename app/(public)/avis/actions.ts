"use server";

import { contactInfo } from "@/lib/data/contact";
import { orderMailConfig, sellerReviewEmail, sendEmail } from "@/lib/orderEmail";
import { getOrderStore } from "@/lib/orderStore";
import { hashConfirmationToken } from "@/lib/orderStore/token";
import { canReview, validateReviews, type ReviewErrors } from "@/lib/reviews";
import { SITE_URL } from "@/lib/seo";

export type ReviewState =
    | { status: "idle" }
    | { status: "invalid"; errors: ReviewErrors }
    | { status: "error"; message: string }
    | { status: "sent" };

const UNAVAILABLE = `Votre avis n'a pas pu être enregistré. Réessayez dans un instant, ou écrivez-nous à ${contactInfo.email}.`;

/** Enregistre les avis d'un client, depuis le lien personnel reçu après le retrait. */
export async function sendReviews(_previous: ReviewState, formData: FormData): Promise<ReviewState> {
    const store = getOrderStore();
    if (!store) return { status: "error", message: UNAVAILABLE };
    const token = formData.get("token");
    const now = new Date();

    let order;
    let reviews;
    try {
        const found = await store.findByReviewToken(hashConfirmationToken(typeof token === "string" ? token : ""));
        if (!found || !canReview(found.order, now)) {
            return { status: "error", message: "Ce lien n'est pas valable ou a expiré." };
        }
        order = found.order;
        const remaining = order.lines.filter((line) => !found.reviewedSlugs.includes(line.slug));
        // Deuxième envoi du même formulaire : tout est déjà enregistré.
        if (remaining.length === 0) return { status: "sent" };

        const result = validateReviews(formData, remaining);
        if (!result.ok) return { status: "invalid", errors: result.errors };
        reviews = result.reviews;
        if (!(await store.addReviews(order, reviews, now))) return { status: "sent" };
    } catch (error) {
        console.error("[avis] enregistrement impossible", error);
        return { status: "error", message: UNAVAILABLE };
    }

    const config = orderMailConfig();
    try {
        await sendEmail(sellerReviewEmail(order, reviews, config.sellerAddress, `${SITE_URL}/admin/avis`), config);
    } catch (error) {
        // L'avis est enregistré : il apparaît dans l'administration même sans cet e-mail.
        console.error(`[avis] e-mail au Rucher pour ${order.reference} non envoyé`, error);
    }
    return { status: "sent" };
}
