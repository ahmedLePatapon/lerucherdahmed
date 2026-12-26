import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Notice } from "@/components/admin/Notice";
import { requireAdmin } from "@/lib/admin/auth";
import type { CatalogProduct } from "@/lib/data/products";
import { getOrderStore } from "@/lib/orderStore";
import { formatPrice } from "@/lib/orders";

export const metadata: Metadata = { title: "Produits" };
export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function ProductsPage({ searchParams }: { searchParams: SearchParams }) {
    await requireAdmin();
    const params = await searchParams;

    let products: CatalogProduct[] | null = null;
    try {
        products = (await getOrderStore()?.listProducts()) ?? null;
    } catch (error) {
        console.error("[admin] lecture du catalogue", error);
    }

    return (
        <>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-4">
                <h1 className="text-3xl font-extrabold">Produits</h1>
                <Link
                    href="/admin/produits/nouveau"
                    className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-bold text-neutral-dark hover:bg-primary-dark"
                >
                    Ajouter un miel
                </Link>
            </div>
            <p className="mb-6 max-w-2xl text-text-muted">
                Les miels du site, dans leur ordre d&apos;affichage. Un miel masqué n&apos;apparaît plus sur le site et ne
                peut plus être commandé ; le nombre de pots se règle dans <Link href="/admin/stock" className="font-semibold underline">Stock</Link>.
            </p>
            <Notice code={params.notice} />

            {products === null ? (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-800">
                    Impossible de lire le catalogue : la base de données n&apos;a pas répondu.
                </p>
            ) : (
                <ul className="flex flex-col gap-3">
                    {products.map((product) => (
                        <li
                            key={product.slug}
                            className="flex flex-wrap items-center gap-4 rounded-xl border border-border-light bg-white p-4"
                        >
                            <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-gray-100">
                                <Image src={product.image} alt="" fill sizes="64px" className="object-cover" />
                            </div>
                            <div className="min-w-48 flex-1">
                                <p className="font-bold">{product.name}</p>
                                <p className="text-sm text-text-muted">
                                    {formatPrice(product.price)} · pot de {product.weight}
                                </p>
                            </div>
                            <ul className="flex flex-wrap gap-2 text-xs font-semibold" aria-label="État">
                                <li
                                    className={
                                        product.visible
                                            ? "rounded-full bg-accent/10 px-3 py-1 text-accent"
                                            : "rounded-full bg-gray-200 px-3 py-1 text-text-main"
                                    }
                                >
                                    {product.visible ? "Affiché" : "Masqué"}
                                </li>
                                {product.featured ? (
                                    <li className="rounded-full bg-primary/20 px-3 py-1 text-text-main">À la une</li>
                                ) : null}
                            </ul>
                            <Link
                                href={`/admin/produits/${product.slug}`}
                                aria-label={`Modifier : ${product.name}`}
                                className="inline-flex h-10 items-center rounded-lg border-2 border-border-light px-4 text-sm font-bold hover:border-primary"
                            >
                                Modifier
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </>
    );
}
