"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { safeAdminPath } from "@/lib/admin/config";
import { field, isUuid, withNotice } from "@/lib/admin/forms";
import { orderMailConfig, refusedReviewEmail, reviewRequestEmail, sendEmail } from "@/lib/orderEmail";
import { getOrderStore } from "@/lib/orderStore";
import { createConfirmationToken } from "@/lib/orderStore/token";
import type { ReviewDecision } from "@/lib/orderStore/types";
import { REVIEW_PATH, isRefusalReason } from "@/lib/reviews";
import { SITE_URL } from "@/lib/seo";

function store() {
    const orderStore = getOrderStore();
    if (!orderStore) throw new Error("Supabase n'est pas configuré.");
    return orderStore;
}

export type ReviewRequestResult =
    /** `testLink` : en « dry run » seulement, aucun e-mail ne part. */
    { status: "sent"; testLink?: string } | { status: "refused" | "mail" | "error" };

/** Envoie au client le lien pour donner son avis sur une commande retirée. */
export async function requestReview(orderId: string): Promise<ReviewRequestResult> {
    await requireAdmin();
    if (!isUuid(orderId)) return { status: "error" };
    const config = orderMailConfig();
    const { token, hash } = createConfirmationToken();
    const path = `${REVIEW_PATH}?t=${token}`;

    try {
        // Noter la demande d'abord : deux clics simultanés n'envoient qu'un e-mail.
        const order = await store().requestReview(orderId, hash, new Date());
        if (!order) return { status: "refused" };
        try {
            await sendEmail(reviewRequestEmail(order, `${SITE_URL}${path}`, config.sellerAddress), config);
        } catch (error) {
            console.error(`[admin] demande d'avis de ${order.reference} non envoyée`, error);
            await store().clearReviewRequest(orderId);
            return { status: "mail" };
        }
    } catch (error) {
        console.error("[admin] demande d'avis", error);
        return { status: "error" };
    }
    return { status: "sent", testLink: config.dryRun ? path : undefined };
}

/** Publie un avis, ou le refuse pour l'un des motifs prévus ; le client est alors prévenu. */
export async function moderateReview(formData: FormData): Promise<void> {
    await requireAdmin();
    const back = safeAdminPath(formData.get("back"));
    const id = field(formData, "id");
    const reason = field(formData, "reason");
    let decision: ReviewDecision | null = null;
    if (field(formData, "decision") === "publier") decision = { status: "publiee" };
    else if (isRefusalReason(reason)) decision = { status: "refusee", reason };
    if (!isUuid(id) || !decision) redirect(withNotice(back, "invalide"));

    let notice: string;
    try {
        const review = await store().moderateReview(id, decision, new Date());
        if (!review) {
            notice = "avis-inchange";
        } else {
            // La fiche du miel affiche (ou retire) l'avis tout de suite.
            revalidatePath(`/nos-miels/${review.productSlug}`);
            notice = "avis-publie";
            if (decision.status === "refusee") {
                const config = orderMailConfig();
                try {
                    await sendEmail(refusedReviewEmail(review, decision.reason, config.sellerAddress), config);
                    notice = "avis-refuse";
                } catch (error) {
                    console.error(`[admin] motif de refus d'un avis de ${review.order.reference} non envoyé`, error);
                    notice = "avis-refuse-mail-echec";
                }
            }
        }
    } catch (error) {
        console.error("[admin] validation d'un avis", error);
        notice = "erreur";
    }
    redirect(withNotice(back, notice));
}
