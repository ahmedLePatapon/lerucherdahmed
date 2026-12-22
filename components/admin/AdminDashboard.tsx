// components/admin/AdminDashboard.tsx
"use client";
import React from 'react';
import ProductsTable from './ProductsTable';
import { products } from '@/lib/data/products';
import { Banknote, ShoppingCart, Users } from 'lucide-react';
import { SimpleCard } from '../cards/SimpleCard';
import Link from 'next/link';

const simpleDashboardItems = [
    {
        title: "Chiffre d'affaires",
        value: "12 450,00 €",
        icon: Banknote,
        percentage: "+12.5%",
    },
    {
        title: "Total Commandes",
        value: "342",
        icon: ShoppingCart,
        percentage: "+5.2%",
    },
    {
        title: "Utilisateurs Actifs",
        value: "1 205",
        icon: Users,
        percentage: "-2.1%",
    }
]

export default function AdminDashboard(): React.ReactElement {
    return (
        <div className="p-8 space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {simpleDashboardItems.map((item, index) => <SimpleCard {...item} key={index} />)}
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="text-lg font-bold">Produits Récents</h2>
                        <Link href="/admin/produits" className="text-sm text-primary font-bold hover:underline">Voir tout</Link>
                    </div>
                    <div
                        className="bg-white rounded-xl border border-[#e6e4db] dark:border-white/10 overflow-hidden shadow-sm">
                        <ProductsTable products={products.slice(0, 3)} />
                    </div>
                </div>
                <div className="space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="text-lg font-bold">Dernières Mises à Jour</h2>
                    </div>
                    <div
                        className="bg-white p-6 rounded-xl border border-[#e6e4db] shadow-sm space-y-6">
                        <div className="flex gap-4">
                            <div
                                className="size-10 shrink-0 bg-blue-100 rounded-lg flex items-center justify-center text-blue-600">
                                <span className="material-symbols-outlined">groups</span>
                            </div>
                            <div>
                                <p className="text-sm"><span className="font-bold">Nouvelle Rencontre</span> ajoutée :
                                    &ldquo;L&apos;Apiculteur de l&apos;Atlas&rdquo;</p>
                                <p className="text-xs text-gray-500 mt-1">Il y a 2 heures</p>
                            </div>
                        </div>
                        <div className="flex gap-4">
                            <div
                                className="size-10 shrink-0 bg-green-100 rounded-lg flex items-center justify-center text-green-600">
                                <span className="material-symbols-outlined">public</span>
                            </div>
                            <div>
                                <p className="text-sm"><span className="font-bold">Terroir mis à jour</span> : Zone de
                                    récolte Miel d&apos;Arganier</p>
                                <p className="text-xs text-gray-500 mt-1">Hier à 14:30</p>
                            </div>
                        </div>
                        <div className="flex gap-4">
                            <div
                                className="size-10 shrink-0 bg-yellow-100 rounded-lg flex items-center justify-center text-yellow-600">
                                <span className="material-symbols-outlined">edit</span>
                            </div>
                            <div>
                                <p className="text-sm"><span className="font-bold">Modification Blog</span> : &ldquo;Les vertus du
                                    miel de thym&rdquo;</p>
                                <p className="text-xs text-gray-500 mt-1">Le 24 Octobre 2023</p>
                            </div>
                        </div>
                        <div className="flex gap-4">
                            <div
                                className="size-10 shrink-0 bg-purple-100 rounded-lg flex items-center justify-center text-purple-600">
                                <span className="material-symbols-outlined">person_add</span>
                            </div>
                            <div>
                                <p className="text-sm"><span className="font-bold">Nouvel Utilisateur</span> inscrit : Marie
                                    Durand</p>
                                <p className="text-xs text-gray-500 mt-1">Le 23 Octobre 2023</p>
                            </div>
                        </div>
                        <button
                            className="w-full py-2 bg-background-light rounded-lg text-sm font-bold hover:bg-gray-200 transition-colors">
                            Voir tout le journal
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
