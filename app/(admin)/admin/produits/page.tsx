import Link from "next/link";
import ProductsTable from "@/components/admin/ProductsTable";
import { products } from "@/lib/data/products";

export default function AdminProduitsPage() {
    return (
        <div className="p-8">
            <h1 className="text-2xl font-bold mb-4">Gestion des Produits</h1>
            <p>Cliquez sur l&apos;icône d&apos;édition pour modifier un produit.</p>
            <div className="lg:col-span-2 space-y-4">
                <div className="flex items-center justify-between">
                    <h2 className="text-lg font-bold">Produits</h2>
                    <Link href="/nos-miels" className="text-sm text-primary font-bold hover:underline">Voir la boutique</Link>
                </div>
                <div className="bg-white rounded-xl border border-[#e6e4db] dark:border-white/10 overflow-hidden shadow-sm">
                    <ProductsTable products={products} />
                </div>
            </div>
        </div>
    );
}
