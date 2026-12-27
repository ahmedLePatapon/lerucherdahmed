import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";

export const metadata: Metadata = { title: "Page introuvable" };

const LINKS = [
    { href: "/nos-miels", label: "Nos miels" },
    { href: "/commander", label: "Commander" },
    { href: "/retrait", label: "Points de retrait" },
];

/** Page affichée pour une adresse inconnue (404). */
export default function NotFound() {
    return (
        <>
            <Header />
            <main className="flex min-h-[70vh] items-center px-4 pt-32 pb-16">
                <div className="mx-auto flex max-w-xl flex-col items-center text-center">
                    <Image
                        src="/images/abeille-perdue.webp"
                        alt=""
                        width={506}
                        height={450}
                        priority
                        className="mb-6 h-auto w-44 sm:w-56"
                    />
                    <p className="mb-2 text-sm font-bold tracking-widest text-primary-ink uppercase">Erreur 404</p>
                    <h1 className="mb-4 text-3xl font-extrabold sm:text-4xl">Cette abeille s&apos;est égarée…</h1>
                    <p className="mb-8 text-lg text-text-muted">
                        La page que vous cherchez n&apos;existe pas ou a été déplacée. Pas de panique, la ruche n&apos;est pas loin.
                    </p>
                    <Link
                        href="/"
                        className="mb-6 inline-flex h-12 items-center justify-center rounded-lg bg-primary px-8 font-bold text-neutral-dark shadow-lg shadow-primary/10 transition-colors hover:bg-primary-dark"
                    >
                        Retourner à l&apos;accueil
                    </Link>
                    <nav aria-label="Pages utiles">
                        <ul className="flex flex-wrap justify-center gap-x-6 gap-y-2">
                            {LINKS.map((link) => (
                                <li key={link.href}>
                                    <Link href={link.href} className="font-semibold text-primary-ink underline underline-offset-4">
                                        {link.label}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </nav>
                </div>
            </main>
            <Footer />
        </>
    );
}
