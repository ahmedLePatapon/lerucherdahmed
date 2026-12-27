import type { Metadata } from "next";
import Link from "next/link";
import { WithdrawalForm } from "@/components/order/WithdrawalForm";
import { PageHeader } from "@/components/sections/PageHeader";
import { sellerInfo } from "@/lib/data/sales";
import { pageMetadata } from "@/lib/seo";
import { WITHDRAWAL_DAYS, WITHDRAWAL_PATH } from "@/lib/withdrawals";

export const metadata: Metadata = pageMetadata({
    title: "Se rétracter",
    description: "Renoncez en ligne à une commande passée au Rucher d'Ahmed, dans les 14 jours qui suivent son retrait.",
    path: WITHDRAWAL_PATH,
});

type Props = { searchParams: Promise<{ commande?: string | string[] }> };

export default async function RetractationPage({ searchParams }: Props) {
    const { commande } = await searchParams;

    return (
        <>
            <PageHeader
                badge="Droit de rétractation"
                title="Renoncer à votre contrat"
                description={`Vous avez ${WITHDRAWAL_DAYS} jours après le retrait de votre commande pour changer d'avis, sans donner de raison.`}
            />
            <section className="py-12 lg:py-16 bg-background-light">
                <div className="max-w-2xl mx-auto px-4 lg:px-8 flex flex-col gap-6">
                    <WithdrawalForm
                        reference={typeof commande === "string" ? commande.slice(0, 60) : ""}
                        turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
                    />
                    <p className="text-sm text-text-muted">
                        Vous pouvez aussi vous rétracter par e-mail à {sellerInfo.email} ou par courrier. Les pots ouverts ne
                        peuvent pas être repris. Le détail figure à l&apos;article 8 des{" "}
                        <Link href="/cgv#retractation" className="underline decoration-primary">
                            conditions générales de vente
                        </Link>
                        .
                    </p>
                </div>
            </section>
        </>
    );
}
