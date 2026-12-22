import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";

export const metadata: Metadata = {
    title: "Page introuvable",
};

export default function NotFound() {
    return (
        <>
            <Header />
            <main className="min-h-screen bg-white flex flex-col items-center justify-center px-4 pt-28 pb-16 text-center">
                <Image
                    src="/images/abeille_perdue.png"
                    alt=""
                    width={1152}
                    height={896}
                    priority
                    className="w-full max-w-md h-auto"
                />
                <p className="text-primary-dark text-sm font-bold uppercase tracking-wider">Erreur 404</p>
                <h1 className="text-3xl md:text-4xl font-bold text-text-main mt-4 mb-4">
                    Cette abeille s&apos;est perdue
                </h1>
                <p className="text-text-muted max-w-md mb-8">
                    La page que vous recherchez n&apos;existe pas ou a été déplacée.
                </p>
                <div className="flex flex-col sm:flex-row gap-4">
                    <Link
                        href="/"
                        className="inline-flex items-center justify-center h-12 px-8 bg-primary hover:bg-primary-dark text-text-main font-bold rounded-lg transition-colors"
                    >
                        Retour à l&apos;accueil
                    </Link>
                    <Link
                        href="/nos-miels"
                        className="inline-flex items-center justify-center h-12 px-8 border-2 border-border-light hover:border-primary text-text-main font-bold rounded-lg transition-colors"
                    >
                        Voir nos miels
                    </Link>
                </div>
            </main>
            <Footer />
        </>
    );
}
