import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

export const metadata: Metadata = {
    title: "Site en construction",
    robots: { index: false, follow: false },
};

/** Page d'attente, en ligne tant que le site n'est pas fini (lib/construction). */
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
                <p className="mb-2 text-sm font-bold tracking-widest text-primary-ink uppercase">Site en construction</p>
                <h1 className="mb-4 text-3xl font-extrabold sm:text-4xl">Notre abeille est en plein chantier…</h1>
                <p className="mb-8 text-lg text-text-muted">
                    Le site du Rucher d&apos;Ahmed se monte brique par brique et ouvrira bientôt. Une question sur nos miels d&apos;ici
                    là ? Écrivez-nous ou appelez-nous.
                </p>
                <Link
                    href="/contact"
                    className="inline-flex h-12 items-center justify-center rounded-lg bg-primary px-8 font-bold text-neutral-dark shadow-lg shadow-primary/10 transition-colors hover:bg-primary-dark"
                >
                    Nous contacter
                </Link>
            </div>
        </div>
    );
}
