"use server";

import { revalidatePath } from "next/cache";
import { contactInfo } from "@/lib/data/contact";
import { canCustomerCancel } from "@/lib/orderCancellation";
import { cancelledOrderEmail, orderMailConfig, sellerCancellationEmail, sendEmail } from "@/lib/orderEmail";
import { getOrderStore } from "@/lib/orderStore";
import { hashConfirmationToken } from "@/lib/orderStore/token";

export type CancelState =
    | { status: "idle" }
    | { status: "error"; message: string }
    | { status: "cancelled"; reference: string };

const UNAVAILABLE = `L'annulation en ligne est momentanément indisponible. Appelez-nous au ${contactInfo.phone}.`;
const TOO_LATE = `Il est trop tard pour annuler en ligne. Appelez-nous au ${contactInfo.phone}.`;

/** Annulation par le client, depuis le lien de son e-mail de confirmation. */
export async function cancelMyOrder(_previous: CancelState, formData: FormData): Promise<CancelState> {
    const store = getOrderStore();
    if (!store) return { status: "error", message: UNAVAILABLE };
    const token = formData.get("token");
    const now = new Date();

    let order;
    let result;
    try {
        order = await store.findByCancelToken(hashConfirmationToken(typeof token === "string" ? token : ""));
        if (!order) return { status: "error", message: "Ce lien d'annulation n'est pas valable." };
        // Deuxième clic, ou commande déjà annulée par le Rucher.
        if (order.status === "annulee") return { status: "cancelled", reference: order.reference };
        if (!canCustomerCancel(order, now)) return { status: "error", message: TOO_LATE };
        result = await store.cancelOrder(order.id, now);
    } catch (error) {
        console.error("[annulation] impossible", error);
        return { status: "error", message: UNAVAILABLE };
    }

    if (result.kind === "already") return { status: "cancelled", reference: order.reference };
    if (result.kind !== "cancelled") return { status: "error", message: TOO_LATE };

    // Les pots sont revenus dans le stock : le site les propose de nouveau.
    revalidatePath("/", "layout");

    const config = orderMailConfig();
    try {
        await sendEmail(sellerCancellationEmail(result.order, config.sellerAddress), config);
    } catch (error) {
        console.error(`[annulation] e-mail au Rucher pour ${order.reference} non envoyé`, error);
    }
    try {
        await sendEmail(cancelledOrderEmail(result.order, config.sellerAddress), config);
    } catch (error) {
        console.error(`[annulation] confirmation au client pour ${order.reference} non envoyée`, error);
    }
    return { status: "cancelled", reference: order.reference };
}
