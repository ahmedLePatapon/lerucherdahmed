import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

export const metadata: Metadata = {
    title: "En construction",
    robots: { index: false, follow: true },
};

const LINKS = [
    { href: "/nos-miels", label: "Nos miels" },
    { href: "/commander", label: "Commander" },
    { href: "/retrait", label: "Points de retrait" },
];

/** Page d'attente pour une rubrique pas encore prête. */
export default function UnderConstruction() {
    return (
        <div className="flex min-h-[70vh] items-center px-4 pt-32 pb-16">
            <div className="mx-auto flex max-w-xl flex-col items-center text-center">
                <Image
                    src="/images/abeille-chantier.svg"
                    alt=""
                    width={780}
                    height={450}
                    priority
                    unoptimized
                    className="mb-6 h-auto w-72 sm:w-96"
                />
                <p className="mb-2 text-sm font-bold tracking-widest text-primary-ink uppercase">En cours de construction</p>
                <h1 className="mb-4 text-3xl font-extrabold sm:text-4xl">Notre abeille est en plein chantier…</h1>
                <p className="mb-8 text-lg text-text-muted">
                    Cette page se monte brique par brique et sera bientôt prête. En attendant, nos miels vous attendent.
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
        </div>
    );
}
