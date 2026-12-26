import type { Metadata } from "next";
import { ProductForm } from "@/components/admin/ProductForm";
import { requireAdmin } from "@/lib/admin/auth";
import { PRODUCT_LIMITS, productFormValues } from "@/lib/admin/productForm";
import { getOrderStore } from "@/lib/orderStore";

export const metadata: Metadata = { title: "Ajouter un miel" };
export const dynamic = "force-dynamic";

export default async function NewProductPage() {
    await requireAdmin();

    // Le nouveau miel se place après les autres.
    let last = 0;
    try {
        const products = (await getOrderStore()?.listProducts()) ?? [];
        last = Math.max(0, ...products.map((product) => product.position));
    } catch (error) {
        console.error("[admin] lecture du catalogue", error);
    }

    return (
        <>
            <h1 className="mb-2 text-3xl font-extrabold">Ajouter un miel</h1>
            <p className="mb-6 max-w-2xl text-text-muted">
                Le miel reste masqué tant que « Afficher sur le site » n&apos;est pas coché : vous pouvez le préparer
                tranquillement.
            </p>
            <ProductForm
                creating
                image=""
                initial={productFormValues(undefined, Math.min(PRODUCT_LIMITS.maxPosition, last + 10))}
            />
        </>
    );
}
