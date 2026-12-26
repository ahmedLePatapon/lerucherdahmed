import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Notice } from "@/components/admin/Notice";
import { ProductForm } from "@/components/admin/ProductForm";
import { requireAdmin } from "@/lib/admin/auth";
import { productFormValues } from "@/lib/admin/productForm";
import type { CatalogProduct } from "@/lib/data/products";
import { getOrderStore } from "@/lib/orderStore";
import { deleteProduct } from "../actions";

export const metadata: Metadata = { title: "Modifier un miel" };
export const dynamic = "force-dynamic";

type Props = {
    params: Promise<{ slug: string }>;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function EditProductPage({ params, searchParams }: Props) {
    await requireAdmin();
    const [{ slug }, query] = await Promise.all([params, searchParams]);

    let product: CatalogProduct | undefined;
    try {
        product = (await getOrderStore()?.listProducts())?.find((candidate) => candidate.slug === slug);
    } catch (error) {
        console.error("[admin] lecture d'un miel", error);
        return (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-800">
                Impossible de lire ce miel : la base de données n&apos;a pas répondu.
            </p>
        );
    }
    if (!product) notFound();

    return (
        <>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <h1 className="text-3xl font-extrabold">{product.name}</h1>
                {product.visible ? (
                    <Link
                        href={`/nos-miels/${product.slug}`}
                        target="_blank"
                        className="inline-flex h-10 items-center rounded-lg border-2 border-border-light px-4 text-sm font-bold hover:border-primary"
                    >
                        Voir la fiche sur le site
                    </Link>
                ) : null}
            </div>
            <Notice code={query.notice} />

            <ProductForm initial={productFormValues(product)} image={product.image} creating={false} />

            <details className="mt-10 rounded-xl border border-red-200 bg-white p-5">
                <summary className="cursor-pointer font-bold text-red-800">Supprimer ce miel</summary>
                <div className="mt-3 flex flex-col gap-3 text-sm">
                    <p>
                        Seul un miel jamais commandé peut être supprimé. Pour retirer du site un miel déjà commandé,
                        décochez « Afficher sur le site ».
                    </p>
                    <form action={deleteProduct}>
                        <input type="hidden" name="slug" value={product.slug} />
                        <button
                            type="submit"
                            className="h-10 rounded-lg bg-red-700 px-4 font-bold text-white hover:bg-red-800"
                        >
                            Supprimer définitivement {product.name}
                        </button>
                    </form>
                </div>
            </details>
        </>
    );
}
