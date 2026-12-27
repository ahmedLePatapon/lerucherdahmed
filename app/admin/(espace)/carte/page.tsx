import type { Metadata } from "next";
import Image from "next/image";
import { ExternalLink } from "lucide-react";
import { ShareCard } from "@/components/admin/ShareCard";
import { requireAdmin } from "@/lib/admin/auth";
import { SITE_URL } from "@/lib/seo";

export const metadata: Metadata = { title: "Carte de visite" };
export const dynamic = "force-dynamic";

const CARD_URL = `${SITE_URL}/carte`;

/** La carte de visite à montrer à un client : QR code à scanner, ou lien à lui envoyer. */
export default async function BusinessCardAdminPage() {
    await requireAdmin();

    return (
        <>
            <h1 className="mb-2 text-3xl font-extrabold">Carte de visite</h1>
            <p className="mb-6 max-w-2xl text-text-muted">
                Montrez ce QR code au client : il le scanne avec l&apos;appareil photo de son téléphone et retrouve votre numéro, votre
                e-mail et vos prochains marchés. Vous pouvez aussi lui envoyer le lien.
            </p>

            <div className="flex flex-col gap-8 rounded-xl border border-border-light bg-white p-6 md:flex-row md:items-center">
                <Image
                    src="/images/carte-qr.svg"
                    alt="QR code de la carte de visite"
                    width={320}
                    height={320}
                    unoptimized
                    className="mx-auto size-72 md:mx-0 md:size-80"
                />
                <div className="flex flex-col gap-4">
                    <p className="text-lg font-semibold break-all select-all">{CARD_URL}</p>
                    <ShareCard url={CARD_URL} />
                    <a href="/carte" target="_blank" rel="noopener" className="inline-flex items-center gap-1 font-semibold underline">
                        Voir la carte
                        <ExternalLink aria-hidden="true" className="size-4" />
                        <span className="sr-only">(nouvel onglet)</span>
                    </a>
                </div>
            </div>
        </>
    );
}
