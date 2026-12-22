// components/admin/ProductsTable.tsx
'use client';
import { FilePenLine } from 'lucide-react';
import Link from 'next/link';
import React from 'react';
import { Product as LibProduct } from '@/lib/data/products';

export default function ProductsTable({ products = [] }: { products?: LibProduct[] }): React.ReactElement {
    const renderRows = () => {
        if (products.length === 0) {
            return (
                <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-sm text-gray-500">
                        Aucun produit pour le moment.
                    </td>
                </tr>
            );
        }

        return products.map((p) => {
            const quantity = (p as any).quantity ?? (p.inStock ? 10 : 0);
            return (
                <tr key={p.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                            <div className="size-10 rounded-lg bg-gray-100 overflow-hidden">
                                <img alt={p.name} className="w-full h-full object-cover" src={p.image ?? ''} />
                            </div>
                            <span className="text-sm font-semibold">{p.name}</span>
                        </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">{(p as any).category ?? '—'}</td>
                    <td className="px-6 py-4 text-sm font-bold">{typeof p.price === 'number' ? `${p.price.toFixed(2)} €` : p.price}</td>
                    <td className="px-6 py-4">
                        <span className={`px-2 py-1 rounded text-xs font-bold ${quantity > 5 ? 'bg-green-100 text-green-700 ' : quantity > 0 ? 'bg-orange-100  text-orange-700 ' : 'bg-red-100  text-red-700 '}`}>
                            {quantity > 5 ? 'En stock' : quantity > 0 ? 'Stock faible' : 'Rupture'}
                        </span>
                    </td>
                    <td className="px-6 py-4">
                        <div className="flex justify-end">
                            <Link href={`/admin/produits/${p.id}`} className="text-primary hover:text-primary/80">
                                <FilePenLine />
                            </Link>
                        </div>
                    </td>
                </tr>
            );
        });
    };

    return (
        <table className="w-full text-left">
            <thead className="bg-background-light dark:bg-white/5">
                <tr>
                    <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-gray-500">Produit</th>
                    <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-gray-500">Catégorie</th>
                    <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-gray-500">Prix</th>
                    <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-gray-500">Stock</th>
                    <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-gray-500 text-right">Action</th>
                </tr>
            </thead>
            <tbody className="divide-y divide-[#e6e4db] dark:divide-white/10">{renderRows()}</tbody>
        </table>
    );
}
