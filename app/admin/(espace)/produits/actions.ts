"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { field, withNotice } from "@/lib/admin/forms";
import { readProductForm, validateProduct, type ProductErrors, type ProductFormValues } from "@/lib/admin/productForm";
import { readProductImage } from "@/lib/admin/productImage";
import type { CatalogProduct } from "@/lib/data/products";
import { getOrderStore } from "@/lib/orderStore";
import type { OrderStore } from "@/lib/orderStore/types";

export type ProductFormState = {
    status: "idle" | "invalid" | "error" | "saved";
    errors: ProductErrors;
    message?: string;
    values: ProductFormValues;
    /** Photo actuelle du miel. */
    image: string;
};

const DB_ERROR = "La base de données n'a pas répondu. Réessayez dans un instant.";

/** Le catalogue s'affiche sur tout le site public. */
function refreshSite() {
    revalidatePath("/", "layout");
}

async function findProduct(store: OrderStore, slug: string): Promise<CatalogProduct | undefined> {
    return (await store.listProducts()).find((product) => product.slug === slug);
}

/** Supprime une photo devenue inutile ; un échec ne bloque pas l'enregistrement. */
async function discardImage(store: OrderStore, url: string) {
    try {
        await store.deleteProductImage(url);
    } catch (error) {
        console.error("[admin] suppression d'une photo", error);
    }
}

/** Ajoute un miel (mode « create ») ou modifie un miel existant. */
export async function saveProduct(previous: ProductFormState, formData: FormData): Promise<ProductFormState> {
    await requireAdmin();
    const creating = formData.get("mode") === "create";
    const values = readProductForm(formData);
    const state = (patch: Partial<ProductFormState>): ProductFormState => ({
        ...previous,
        errors: {},
        message: undefined,
        values,
        ...patch,
    });

    const store = getOrderStore();
    if (!store) return state({ status: "error", message: "Supabase n'est pas configuré." });

    let current: CatalogProduct | undefined;
    if (!creating) {
        try {
            current = await findProduct(store, values.slug);
        } catch (error) {
            console.error("[admin] lecture d'un miel", error);
            return state({ status: "error", message: DB_ERROR });
        }
        if (!current) return state({ status: "error", message: "Ce miel n'existe plus." });
    }

    const upload = await readProductImage(formData.get("image"));
    // L'adresse de la photo n'est connue qu'après l'envoi, qui n'a lieu que si tout le reste est valable.
    const validation = validateProduct(values, {
        creating,
        image: upload.kind === "ok" ? "envoi-en-attente" : (current?.image ?? ""),
    });
    const errors: ProductErrors = validation.ok ? {} : { ...validation.errors };
    if (upload.kind === "error") errors.image = upload.message;
    if (!validation.ok || upload.kind === "error") {
        return state({ status: "invalid", errors, message: "Corrigez les champs signalés." });
    }

    const product = validation.product;
    try {
        if (upload.kind === "ok") product.image = await store.uploadProductImage(product.slug, upload.image);
    } catch (error) {
        console.error("[admin] envoi d'une photo", error);
        return state({ status: "error", message: "La photo n'a pas pu être enregistrée. Réessayez." });
    }

    let saved: boolean;
    try {
        saved = creating ? await store.createProduct(product) : await store.updateProduct(product);
    } catch (error) {
        console.error("[admin] enregistrement d'un miel", error);
        if (upload.kind === "ok") await discardImage(store, product.image);
        return state({ status: "error", message: DB_ERROR });
    }
    if (!saved) {
        if (upload.kind === "ok") await discardImage(store, product.image);
        return creating
            ? state({ status: "invalid", errors: { slug: "Un miel utilise déjà cette adresse." }, message: "Corrigez les champs signalés." })
            : state({ status: "error", message: "Ce miel n'existe plus." });
    }

    if (current && current.image !== product.image) await discardImage(store, current.image);
    refreshSite();
    if (creating) redirect(withNotice(`/admin/produits/${product.slug}`, "produit-cree"));
    return state({ status: "saved", image: product.image });
}

/** Supprime un miel jamais commandé ; sinon, propose de le masquer. */
export async function deleteProduct(formData: FormData): Promise<void> {
    await requireAdmin();
    const slug = field(formData, "slug");
    const back = `/admin/produits/${encodeURIComponent(slug)}`;
    const store = getOrderStore();
    if (!store) redirect(withNotice(back, "erreur"));

    let notice: string;
    try {
        const product = await findProduct(store, slug);
        const result = product ? await store.deleteProduct(slug) : "not_found";
        if (result === "deleted" && product) {
            await discardImage(store, product.image);
            refreshSite();
            notice = "produit-supprime";
        } else {
            notice = result === "ordered" ? "produit-commande" : "produit-introuvable";
        }
    } catch (error) {
        console.error("[admin] suppression d'un miel", error);
        notice = "erreur";
    }
    redirect(withNotice(notice === "produit-supprime" || notice === "produit-introuvable" ? "/admin/produits" : back, notice));
}
