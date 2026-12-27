import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, MapPin } from "lucide-react";
import { pageMetadata } from "@/lib/seo";
import { LegalArticle, LegalPageLayout } from "@/components/sections/LegalPageLayout";
import { formatSchedule, pickupSettings } from "@/lib/data/pickup";
import { visiblePickupPoints } from "@/lib/orderStore";
import { salesTerms, sellerInfo } from "@/lib/data/sales";
import { WITHDRAWAL_LINK_LABEL, WITHDRAWAL_PATH } from "@/lib/withdrawals";

export const metadata: Metadata = pageMetadata({
    title: "Retrait des commandes",
    description:
        "Nos points de retrait sur les marchés, le déroulement d'une commande, le paiement sur place, les retours et la rétractation.",
    path: "/retrait",
});

const toc = [
    { href: "#points", label: "Points de retrait" },
    { href: "#deroulement", label: "Déroulement" },
    { href: "#paiement", label: "Paiement" },
    { href: "#empechement", label: "Empêchement" },
    { href: "#retours", label: "Retours" },
];

export default async function RetraitPage() {
    const pickupPoints = await visiblePickupPoints();
    return (
        <LegalPageLayout
            title="Retrait des commandes"
            description="Nos miels ne sont pas expédiés : vous les retirez sur l'un de nos marchés, au créneau de votre choix."
            lastUpdate={salesTerms.lastUpdate}
            toc={toc}
        >
            <LegalArticle id="points" title="Points de retrait">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {pickupPoints.map((point) => (
                        <div key={point.id} className="rounded-xl border border-gray-200 bg-white p-5">
                            <h3 className="font-bold text-text-main mb-2">{point.name}</h3>
                            <p className="text-sm flex items-start gap-2">
                                <MapPin size={16} className="text-primary mt-0.5 shrink-0" aria-hidden="true" />
                                {point.address}
                            </p>
                            <p className="text-sm flex items-start gap-2 mt-1">
                                <CalendarClock size={16} className="text-primary mt-0.5 shrink-0" aria-hidden="true" />
                                <span className="first-letter:uppercase">{formatSchedule(point)}</span>
                            </p>
                            {point.details && <p className="text-sm mt-2">{point.details}</p>}
                        </div>
                    ))}
                </div>
                <p>Le retrait est gratuit. Aucune livraison à domicile n&apos;est proposée.</p>
            </LegalArticle>

            <LegalArticle id="deroulement" title="Déroulement d'une commande">
                <ol className="list-decimal pl-6 space-y-2">
                    <li>
                        <strong>Vous commandez</strong> sur la page{" "}
                        <Link href="/commander" className="underline decoration-primary">Commander</Link> : vos miels,
                        le marché, la date et le créneau de retrait. Les commandes doivent être passées au moins{" "}
                        {pickupSettings.minNoticeHours} heures avant le début du marché.
                    </li>
                    <li>
                        <strong>Vous confirmez votre commande</strong> grâce au lien reçu par e-mail (valable 24
                        heures). Sans cette confirmation, la commande ne nous est pas transmise.
                    </li>
                    <li>
                        <strong>Vous recevez une confirmation</strong> par e-mail, avec le récapitulatif de votre
                        commande.
                    </li>
                    <li>
                        <strong>Vous retirez vos pots</strong> sur notre stand, au créneau choisi, en donnant votre nom
                        ou la référence de la commande.
                    </li>
                </ol>
            </LegalArticle>

            <LegalArticle id="paiement" title="Paiement">
                <p>
                    Rien n&apos;est payé en ligne : vous réglez au moment du retrait, par{" "}
                    {salesTerms.paymentMethods.join(", ")}.
                </p>
            </LegalArticle>

            <LegalArticle id="empechement" title="Empêchement ou modification">
                <p>{salesTerms.unclaimedOrder}</p>
                <p>
                    Pour modifier ou annuler une commande avant le retrait, écrivez-nous à{" "}
                    <strong>{sellerInfo.email}</strong> ou appelez le <strong>{sellerInfo.phone}</strong>.
                </p>
            </LegalArticle>

            <LegalArticle id="retours" title="Retours et rétractation">
                <p>
                    Vous disposez de <strong>14 jours</strong> à compter du retrait de votre commande pour changer
                    d&apos;avis, sans avoir à vous justifier.
                </p>
                <ol className="list-decimal pl-6 space-y-2">
                    <li>
                        <strong>Prévenez-nous</strong> en ligne (
                        <Link href={WITHDRAWAL_PATH} className="underline decoration-primary">{WITHDRAWAL_LINK_LABEL}</Link>
                        ) ou par e-mail à {sellerInfo.email}, en indiquant la référence de votre commande.
                    </li>
                    <li>
                        <strong>Rapportez les pots non ouverts</strong> sur l&apos;un de nos marchés, ou renvoyez-les à
                        vos frais, dans les 14 jours qui suivent.
                    </li>
                    <li>
                        <strong>Remboursement</strong> sous 14 jours au plus tard après votre demande, dès que nous
                        avons récupéré les produits.
                    </li>
                </ol>
                <p>
                    Pour des raisons d&apos;hygiène, les pots ouverts ne peuvent pas être repris. Un pot abîmé ou une
                    erreur dans votre commande ? Signalez-le-nous au retrait ou par e-mail : nous le remplaçons ou vous
                    remboursons. Le détail figure à l&apos;article 8 des{" "}
                    <Link href="/cgv#retractation" className="underline decoration-primary">
                        conditions générales de vente
                    </Link>.
                </p>
            </LegalArticle>
        </LegalPageLayout>
    );
}
