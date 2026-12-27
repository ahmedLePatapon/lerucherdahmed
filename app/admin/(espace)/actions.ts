"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { BOOKED_STATUSES } from "@/lib/availability";
import { requireAdmin } from "@/lib/admin/auth";
import { safeAdminPath } from "@/lib/admin/config";
import {
    MAX_SLOT_CAPACITY,
    MAX_STOCK,
    closureReason,
    field,
    isUuid,
    optionalInteger,
    withNotice,
} from "@/lib/admin/forms";
import { isIsoDate } from "@/lib/admin/orders";
import { cancelledOrderEmail, orderMailConfig, sendEmail } from "@/lib/orderEmail";
import { getOrderStore } from "@/lib/orderStore";
import type { PickupStatus } from "@/lib/orderStore/types";

function store() {
    const orderStore = getOrderStore();
    if (!orderStore) throw new Error("Supabase n'est pas configuré.");
    return orderStore;
}

/** Le stock, les dates et les créneaux s'affichent aussi sur le site public. */
function refreshSite() {
    revalidatePath("/", "layout");
}

/** Vrai si ce marché existe (masqué ou non). */
async function isKnownPoint(pointId: string): Promise<boolean> {
    return (await store().listPickupPoints()).some((point) => point.id === pointId);
}

const PICKUP_STATUSES: readonly PickupStatus[] = ["confirmee", "retiree", "non_retiree"];

export async function updatePickupStatus(formData: FormData): Promise<void> {
    await requireAdmin();
    const back = safeAdminPath(formData.get("back"));
    const id = field(formData, "id");
    const status = field(formData, "status") as PickupStatus;
    if (!isUuid(id) || !PICKUP_STATUSES.includes(status)) redirect(withNotice(back, "invalide"));

    let notice: string;
    try {
        notice = (await store().setPickupStatus(id, status, new Date())) ? "statut" : "statut-refuse";
    } catch (error) {
        console.error("[admin] statut de commande", error);
        notice = "erreur";
    }
    refreshSite();
    redirect(withNotice(back, notice));
}

/**
 * Même changement de statut, depuis la fiche de préparation : pas de
 * redirection, la page reste où elle est (au marché, sur le téléphone).
 */
export async function setPickupStatusInline(id: string, status: PickupStatus): Promise<"ok" | "refused" | "error"> {
    await requireAdmin();
    if (!isUuid(id) || !PICKUP_STATUSES.includes(status)) return "error";
    try {
        const changed = await store().setPickupStatus(id, status, new Date());
        refreshSite();
        return changed ? "ok" : "refused";
    } catch (error) {
        console.error("[admin] statut de commande", error);
        return "error";
    }
}

/** Remise en pourcentage lue dans un formulaire : vide vaut 0 ; null si hors de 0 à 100. */
function readDiscount(value: string): number | null {
    return optionalInteger(value, 0, 100) ?? (value === "" ? 0 : null);
}

/** Remise sur une commande, depuis la liste des commandes. */
export async function setOrderDiscount(formData: FormData): Promise<void> {
    await requireAdmin();
    const back = safeAdminPath(formData.get("back"));
    const id = field(formData, "id");
    const percent = readDiscount(field(formData, "percent"));
    if (!isUuid(id) || percent === null) redirect(withNotice(back, "invalide"));

    let notice: string;
    try {
        notice = (await store().setDiscount(id, percent)) ? "remise" : "remise-refusee";
    } catch (error) {
        console.error("[admin] remise de commande", error);
        notice = "erreur";
    }
    redirect(withNotice(back, notice));
}

/** Même remise, depuis la fiche de préparation, sans quitter la page. */
export async function setDiscountInline(id: string, percent: number): Promise<"ok" | "refused" | "error"> {
    await requireAdmin();
    if (!isUuid(id) || !Number.isInteger(percent) || percent < 0 || percent > 100) return "error";
    try {
        return (await store().setDiscount(id, percent)) ? "ok" : "refused";
    } catch (error) {
        console.error("[admin] remise de commande", error);
        return "error";
    }
}

export async function cancelOrder(formData: FormData): Promise<void> {
    await requireAdmin();
    const back = safeAdminPath(formData.get("back"));
    const id = field(formData, "id");
    if (!isUuid(id)) redirect(withNotice(back, "invalide"));
    const notify = formData.get("notify") === "1";

    let notice: string;
    try {
        const result = await store().cancelOrder(id, new Date());
        if (result.kind === "cancelled") {
            notice = "annulee";
            if (notify) {
                const config = orderMailConfig();
                try {
                    await sendEmail(cancelledOrderEmail(result.order, config.sellerAddress), config);
                    notice = "annulee-mail";
                } catch (error) {
                    console.error(`[admin] e-mail d'annulation de ${result.order.reference} non envoyé`, error);
                    notice = "annulee-mail-echec";
                }
            }
        } else {
            notice = { already: "deja-annulee", not_cancellable: "non-annulable", not_found: "introuvable" }[result.kind];
        }
    } catch (error) {
        console.error("[admin] annulation de commande", error);
        notice = "erreur";
    }
    refreshSite();
    redirect(withNotice(back, notice));
}

/** Note qu'une rétractation est remboursée, ou revient en arrière en cas d'erreur. */
export async function setWithdrawalRefunded(formData: FormData): Promise<void> {
    await requireAdmin();
    const back = "/admin/retractations";
    const id = field(formData, "id");
    const refunded = field(formData, "refunded") === "1";
    if (!isUuid(id)) redirect(withNotice(back, "invalide"));

    let notice: string;
    try {
        const found = await store().setWithdrawalRefunded(id, refunded ? new Date() : null);
        notice = !found ? "retractation-introuvable" : refunded ? "remboursee" : "a-rembourser";
    } catch (error) {
        console.error("[admin] remboursement d'une rétractation", error);
        notice = "erreur";
    }
    redirect(withNotice(back, notice));
}

export async function updateStock(formData: FormData): Promise<void> {
    await requireAdmin();
    const slug = field(formData, "slug");
    const quantity = optionalInteger(field(formData, "quantity"), 0, MAX_STOCK);
    if (quantity === undefined) redirect(withNotice("/admin/stock", "invalide"));

    let notice = "stock";
    try {
        if ((await store().listProducts()).some((product) => product.slug === slug)) {
            await store().setStock(slug, quantity);
        } else {
            notice = "invalide";
        }
    } catch (error) {
        console.error("[admin] stock", error);
        notice = "erreur";
    }
    refreshSite();
    redirect(withNotice("/admin/stock", notice));
}

export async function updateSlotCapacity(formData: FormData): Promise<void> {
    await requireAdmin();
    const pointId = field(formData, "pointId");
    const capacity = optionalInteger(field(formData, "capacity"), 0, MAX_SLOT_CAPACITY);
    if (capacity === undefined) redirect(withNotice("/admin/marches", "invalide"));

    let notice = "capacite";
    try {
        if (await isKnownPoint(pointId)) await store().setSlotCapacity(pointId, capacity);
        else notice = "invalide";
    } catch (error) {
        console.error("[admin] capacité des créneaux", error);
        notice = "erreur";
    }
    refreshSite();
    redirect(withNotice("/admin/marches", notice));
}

export type ClosureState =
    | { status: "idle" }
    | { status: "error"; message: string }
    /** Des commandes confirmées existent ce jour-là : il faut confirmer la fermeture. */
    | { status: "warn"; date: string; references: string[] }
    | { status: "done"; date: string; references: string[] };

export async function addClosure(_previous: ClosureState, formData: FormData): Promise<ClosureState> {
    await requireAdmin();
    const pointId = field(formData, "pointId");
    const date = field(formData, "date");
    if (!isIsoDate(date)) return { status: "error", message: "Choisissez une date." };
    const confirmed = field(formData, "confirmedDate") === date;

    try {
        if (!(await isKnownPoint(pointId))) return { status: "error", message: "Ce marché n'existe plus." };
        const orders = await store().listOrders({ pointId, from: date, to: date, statuses: BOOKED_STATUSES });
        const references = orders.map((order) => order.reference);
        if (references.length > 0 && !confirmed) return { status: "warn", date, references };

        await store().addClosure({ pointId, date, reason: closureReason(field(formData, "reason")) });
        refreshSite();
        return { status: "done", date, references };
    } catch (error) {
        console.error("[admin] fermeture d'une date", error);
        return { status: "error", message: "La base de données n'a pas répondu. Réessayez dans un instant." };
    }
}

export async function removeClosure(formData: FormData): Promise<void> {
    await requireAdmin();
    const pointId = field(formData, "pointId");
    const date = field(formData, "date");
    if (!isIsoDate(date)) redirect(withNotice("/admin/marches", "invalide"));

    let notice = "reouverture";
    try {
        if (await isKnownPoint(pointId)) await store().removeClosure(pointId, date);
        else notice = "invalide";
    } catch (error) {
        console.error("[admin] réouverture d'une date", error);
        notice = "erreur";
    }
    refreshSite();
    redirect(withNotice("/admin/marches", notice));
}
