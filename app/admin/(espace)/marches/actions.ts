"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { field, withNotice } from "@/lib/admin/forms";
import { readPickupForm, validatePickupPoint, type PickupErrors, type PickupFormValues } from "@/lib/admin/pickupForm";
import { getOrderStore } from "@/lib/orderStore";

export type PickupFormState = {
    status: "idle" | "invalid" | "error" | "saved";
    errors: PickupErrors;
    message?: string;
    values: PickupFormValues;
};

const DB_ERROR = "La base de données n'a pas répondu. Réessayez dans un instant.";

/** Les marchés s'affichent sur la commande et la page Retrait. */
function refreshSite() {
    revalidatePath("/", "layout");
}

/** Ajoute un marché (mode « create ») ou modifie un marché existant. */
export async function savePickupPoint(previous: PickupFormState, formData: FormData): Promise<PickupFormState> {
    await requireAdmin();
    const creating = formData.get("mode") === "create";
    const values = readPickupForm(formData);
    const state = (patch: Partial<PickupFormState>): PickupFormState => ({
        ...previous,
        errors: {},
        message: undefined,
        values,
        ...patch,
    });

    const store = getOrderStore();
    if (!store) return state({ status: "error", message: "Supabase n'est pas configuré." });

    const validation = validatePickupPoint(values, { creating });
    if (!validation.ok) return state({ status: "invalid", errors: validation.errors, message: "Corrigez les champs signalés." });

    let saved: boolean;
    try {
        saved = creating ? await store.createPickupPoint(validation.point) : await store.updatePickupPoint(validation.point);
    } catch (error) {
        console.error("[admin] enregistrement d'un marché", error);
        return state({ status: "error", message: DB_ERROR });
    }
    if (!saved) {
        return creating
            ? state({ status: "invalid", errors: { id: "Un marché utilise déjà cet identifiant." }, message: "Corrigez les champs signalés." })
            : state({ status: "error", message: "Ce marché n'existe plus." });
    }

    refreshSite();
    if (creating) redirect(withNotice(`/admin/marches/${validation.point.id}`, "marche-cree"));
    return state({ status: "saved" });
}

/** Supprime un marché sans commande ; sinon, propose de le masquer. */
export async function deletePickupPoint(formData: FormData): Promise<void> {
    await requireAdmin();
    const id = field(formData, "id");
    const back = `/admin/marches/${encodeURIComponent(id)}`;
    const store = getOrderStore();
    if (!store) redirect(withNotice(back, "erreur"));

    let notice: string;
    try {
        const result = await store.deletePickupPoint(id);
        notice = result === "deleted" ? "marche-supprime" : result === "ordered" ? "marche-commande" : "marche-introuvable";
        if (result === "deleted") refreshSite();
    } catch (error) {
        console.error("[admin] suppression d'un marché", error);
        notice = "erreur";
    }
    redirect(withNotice(notice === "marche-supprime" || notice === "marche-introuvable" ? "/admin/marches" : back, notice));
}
