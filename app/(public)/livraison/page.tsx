import type { Metadata } from "next";
import Link from "next/link";
import { Clock, Euro, MapPin, Package, Store } from "lucide-react";
import { pageMetadata } from "@/lib/seo";
import { LegalArticle, LegalPageLayout } from "@/components/sections/LegalPageLayout";
import { salesTerms, sellerInfo } from "@/lib/data/sales";

export const metadata: Metadata = pageMetadata({
    title: "Livraison & retours",
    description:
        "Zones, délais et frais de livraison de nos miels, emballage, droit de rétractation et procédure de retour.",
    path: "/livraison",
});

const toc = [
    { href: "#livraison", label: "Livraison" },
    { href: "#emballage", label: "Emballage" },
    { href: "#incident", label: "Colis abîmé" },
    { href: "#retours", label: "Retours" },
];

export default function LivraisonPage() {
    const { shipping } = salesTerms;

    const shippingCards = [
        { icon: MapPin, title: "Zones desservies", text: shipping.zones },
        { icon: Clock, title: "Délais", text: shipping.delay },
        { icon: Euro, title: "Frais de port", text: shipping.fees },
        ...(shipping.pickup ? [{ icon: Store, title: "Retrait", text: shipping.pickup }] : []),
    ];

    return (
        <LegalPageLayout
            title="Livraison & retours"
            description="Du rucher à chez vous : comment nos pots voyagent, et que faire si quelque chose ne va pas."
            lastUpdate={salesTerms.lastUpdate}
            toc={toc}
        >
            <LegalArticle id="livraison" title="Livraison">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {shippingCards.map(({ icon: Icon, title, text }) => (
                        <div key={title} className="rounded-xl border border-gray-200 bg-white p-5">
                            <div className="flex items-center gap-2 mb-2">
                                <Icon size={18} className="text-primary" aria-hidden="true" />
                                <h3 className="font-bold text-text-main">{title}</h3>
                            </div>
                            <p className="text-sm">{text}</p>
                        </div>
                    ))}
                </div>
                <p>
                    Les commandes se font par téléphone ou par e-mail (voir la page{" "}
                    <Link href="/contact" className="underline decoration-primary">Contact</Link>). Le délai et les frais
                    exacts vous sont confirmés par écrit avant la validation de votre commande.
                </p>
            </LegalArticle>

            <LegalArticle id="emballage" title="Emballage">
                <div className="flex items-start gap-3">
                    <Package size={20} className="text-primary mt-1 shrink-0" aria-hidden="true" />
                    <p>
                        Les pots en verre sont calés individuellement dans un carton adapté au transport, pour
                        arriver intacts jusqu&apos;à vous.
                    </p>
                </div>
            </LegalArticle>

            <LegalArticle id="incident" title="Colis abîmé ou erreur de commande">
                <p>
                    Un pot cassé pendant le transport ou un produit qui ne correspond pas à votre commande ?
                    Écrivez-nous à <strong>{sellerInfo.email}</strong> avec une photo du colis et de son contenu :
                    nous vous proposerons un renvoi ou un remboursement.
                </p>
            </LegalArticle>

            <LegalArticle id="retours" title="Retours et rétractation">
                <p>
                    Vous disposez de <strong>14 jours</strong> à compter de la réception de votre commande pour changer
                    d&apos;avis, sans avoir à vous justifier.
                </p>
                <ol className="list-decimal pl-6 space-y-2">
                    <li>
                        <strong>Prévenez-nous</strong> par e-mail à {sellerInfo.email} en indiquant la date de votre
                        commande.
                    </li>
                    <li>
                        <strong>Renvoyez les pots non ouverts</strong>, bien calés, dans les 14 jours qui suivent.
                        Les frais de retour sont à votre charge.
                    </li>
                    <li>
                        <strong>Remboursement</strong> sous 14 jours au plus tard après votre demande, dès réception
                        des produits ou de la preuve de leur expédition.
                    </li>
                </ol>
                <p>
                    Pour des raisons d&apos;hygiène, les pots ouverts ne peuvent pas être repris. Le détail figure à
                    l&apos;article 8 des{" "}
                    <Link href="/cgv#retractation" className="underline decoration-primary">
                        conditions générales de vente
                    </Link>.
                </p>
            </LegalArticle>
        </LegalPageLayout>
    );
}
