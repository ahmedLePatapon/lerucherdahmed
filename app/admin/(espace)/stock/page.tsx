import type { Metadata } from "next";
import { Notice } from "@/components/admin/Notice";
import { requireAdmin } from "@/lib/admin/auth";
import { MAX_STOCK } from "@/lib/admin/forms";
import { availabilityWindow } from "@/lib/availability";
import type { CatalogProduct } from "@/lib/data/products";
import { getOrderStore } from "@/lib/orderStore";
import { updateStock } from "../actions";

export const metadata: Metadata = { title: "Stock" };
export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function StockPage({ searchParams }: { searchParams: SearchParams }) {
    await requireAdmin();
    const params = await searchParams;

    let stock: Record<string, number> | null = null;
    let products: CatalogProduct[] = [];
    try {
        const store = getOrderStore();
        if (store) {
            const [availability, catalog] = await Promise.all([
                store.getAvailability(availabilityWindow()),
                store.listProducts(),
            ]);
            stock = availability.stock;
            products = catalog;
        }
    } catch (error) {
        console.error("[admin] lecture du stock", error);
    }

    return (
        <>
            <h1 className="mb-2 text-3xl font-extrabold">Stock</h1>
            <p className="mb-6 max-w-2xl text-text-muted">
                Nombre de pots disponibles à la vente en ligne. Chaque commande confirmée les décompte, chaque
                annulation les rend. Laissez vide pour ne pas suivre le stock d&apos;un miel : il reste alors
                commandable sans limite.
            </p>
            <Notice code={params.notice} />

            {stock === null ? (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-800">
                    Impossible de lire le stock : la base de données n&apos;a pas répondu.
                </p>
            ) : (
                <ul className="flex flex-col gap-3">
                    {products.map((product) => {
                        const remaining = stock[product.slug];
                        return (
                            <li key={product.slug}>
                                <form
                                    action={updateStock}
                                    className="flex flex-wrap items-center gap-4 rounded-xl border border-border-light bg-white p-4"
                                >
                                    <input type="hidden" name="slug" value={product.slug} />
                                    <div className="min-w-56 flex-1">
                                        <p className="font-bold">{product.name}</p>
                                        <p className="text-sm text-text-muted">
                                            {!product.visible
                                                ? "Masqué : il n'apparaît pas sur le site."
                                                : remaining === undefined
                                                  ? "Stock non suivi."
                                                  : remaining === 0
                                                    ? "Épuisé : plus commandable."
                                                    : `${remaining} pot${remaining > 1 ? "s" : ""} disponible${remaining > 1 ? "s" : ""}.`}
                                        </p>
                                    </div>
                                    <label className="flex items-center gap-2 text-sm font-semibold">
                                        Pots disponibles
                                        <input
                                            type="number"
                                            name="quantity"
                                            min={0}
                                            max={MAX_STOCK}
                                            step={1}
                                            inputMode="numeric"
                                            defaultValue={remaining ?? ""}
                                            placeholder="non suivi"
                                            aria-label={`Pots disponibles : ${product.name}`}
                                            className="h-10 w-28 rounded-lg border border-border-light px-3 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                                        />
                                    </label>
                                    <button
                                        type="submit"
                                        aria-label={`Enregistrer le stock : ${product.name}`}
                                        className="h-10 rounded-lg bg-primary px-4 text-sm font-bold text-neutral-dark hover:bg-primary-dark"
                                    >
                                        Enregistrer
                                    </button>
                                </form>
                            </li>
                        );
                    })}
                </ul>
            )}
        </>
    );
}
