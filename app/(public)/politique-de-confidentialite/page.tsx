import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { sellerInfo } from "@/lib/data/sales";
import { REVIEW_RETENTION_YEARS } from "@/lib/reviews";
// Page Politique de Confidentialité - Le Rucher d'Ahmed
import { Accordion } from "@/components/ui/Accordion"
import { InfoCard } from "@/components/ui/InfoCard"
import { CookiePreferences } from "@/components/sections/CookiePreferences"
import { RightsList } from "@/components/sections/RightsList"
import { ContactPrivacy } from "@/components/sections/ContactPrivacy"
import { TableOfContents } from "@/components/sections/TableOfContents"
import { HeroSectionP } from "@/components/sections/HeroSectionP"

export const metadata: Metadata = pageMetadata({
    title: "Politique de confidentialité",
    description:
        "Découvrez comment nous protégeons vos données personnelles lorsque vous dégustez nos miels.",
    path: "/politique-de-confidentialite",
});

const items = [
    { href: "#introduction", label: "Introduction", active: true },
    { href: "#data-collection", label: "Collecte des données" },
    { href: "#data-usage", label: "Usage & Finalités" },
    { href: "#cookies", label: "Cookies & Traceurs" },
    { href: "#rights", label: "Vos droits (RGPD)" },
    { href: "#contact", label: "Nous écrire" },
];

import type { AccordionItem } from "@/components/ui/Accordion";

const itemsAccordion: AccordionItem[] = [
    {
        icon: "person",
        title: "Informations de commande",
        content:
            "Lorsque vous commandez, nous collectons vos nom et prénom, votre adresse e-mail, votre numéro de téléphone et, le cas échéant, votre message. Ils servent à préparer votre commande, à vous la confirmer, à vous rappeler votre retrait et à vous joindre en cas d'imprévu. Votre commande est enregistrée dans notre base de données, hébergée dans l'Union européenne par notre prestataire Supabase ; les e-mails sont envoyés via notre prestataire Resend. Ces prestataires n'utilisent pas vos données à d'autres fins. Une commande jamais confirmée par le lien reçu par e-mail est supprimée au bout de 48 heures. Pour une commande confirmée, vos coordonnées sont effacées 3 ans après le retrait ; le contenu et le montant de la commande sont conservés pendant la durée imposée par nos obligations comptables.",
        open: true,
    },
    {
        icon: "store",
        title: "Retrait de la commande",
        content:
            "Nous enregistrons le marché, la date et le créneau de retrait que vous choisissez. Aucune adresse de livraison n'est demandée : nos miels ne sont pas expédiés.",
    },
    {
        icon: "undo",
        title: "Rétractation en ligne",
        content:
            "Lorsque vous vous rétractez en ligne, nous enregistrons votre nom, votre adresse e-mail, la référence de la commande, la date et l'heure de votre déclaration. Ces informations servent à vous envoyer un accusé de réception, à vous rembourser et à prouver que votre demande a été traitée. Elles sont supprimées au bout de 3 ans.",
    },
    {
        icon: "mail",
        title: "Formulaire de contact",
        content:
            "Lorsque vous nous écrivez depuis la page Contact, votre nom, votre adresse e-mail et votre message nous sont envoyés par e-mail, via notre prestataire Resend, et servent seulement à vous répondre. Le site ne les enregistre pas dans sa base de données.",
    },
    {
        icon: "credit_card",
        title: "Paiement",
        content:
            "Aucun paiement n'a lieu sur le site : vous réglez au retrait. Le site ne collecte donc aucune donnée bancaire.",
    },
    {
        icon: "star",
        title: "Avis sur nos miels",
        content:
            `Après le retrait de votre commande, nous pouvons vous envoyer un seul e-mail pour vous demander votre avis. Vous êtes libre de ne pas répondre. Si vous donnez un avis, nous enregistrons votre note, votre commentaire et le nom que vous choisissez pour le signer, liés à votre commande. Une fois relu, l'avis est affiché sur la fiche du miel avec ce nom, sa date de publication et la date de votre retrait. Il est supprimé ${REVIEW_RETENTION_YEARS} ans après le retrait, ou avant si vous nous le demandez. Base légale : intérêt légitime à connaître et à faire connaître l'opinion de nos clients.`,
    },
    {
        icon: "server",
        title: "Protection contre les abus",
        content:
            "Pour empêcher les robots d'utiliser les formulaires de commande et de rétractation, nous limitons le nombre de demandes par adresse e-mail et par adresse IP. Votre adresse IP est enregistrée avec votre demande sous une forme brouillée, qui ne permet pas de la retrouver, et effacée au bout de 24 heures. Elle n'est utilisée à aucune autre fin."
            + (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
                ? " Les formulaires, celui de contact compris, sont également protégés par Cloudflare Turnstile, une vérification anti-robot sans cookie publicitaire, qui traite des informations techniques sur votre navigateur."
                : ""),
    },
    {
        icon: "chart",
        title: "Mesure d'audience",
        content:
            "Nous mesurons la fréquentation du site avec Vercel Web Analytics, sans cookie. Seules des statistiques agrégées sont conservées (pages vues, pays, type d'appareil et de navigateur, site de provenance) : elles ne permettent pas de vous identifier ni de vous suivre d'un site à l'autre.",
    },
];

export default function PolitiqueConfidentialitePage() {
    return (
        <div className="grow">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 lg:py-20">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 py-10 lg:py-20 scroll-mt-28" id="introduction">
                    <aside className="lg:col-span-3 hidden lg:block">
                        <TableOfContents items={items} />
                    </aside>
                    <article className="lg:col-span-9 flex flex-col gap-12">
                        <HeroSectionP
                            badge="Légal"
                            title="Politique de"
                            highlight="Confidentialité"
                            description="Chez Le Rucher d'Ahmed, la transparence est notre priorité. Découvrez comment nous protégeons vos données personnelles lorsque vous dégustez nos miels."
                            date="27 décembre 2026"
                        />
                        {/* Intro */}
                        <div>
                            <p className="text-lg leading-relaxed text-gray-800">
                                Cette politique de confidentialité décrit les pratiques de <strong className="text-brand-main">{sellerInfo.name}</strong>, micro-entreprise exploitée par {sellerInfo.owner}, concernant la collecte, l&apos;utilisation et la divulgation de vos informations que nous recueillons lorsque vous utilisez notre site web. En accédant au service, vous consentez à la collecte et à l&apos;utilisation de vos informations conformément à cette politique de confidentialité.
                            </p>
                        </div>
                        {/* Accordéons collecte des données */}
                        <section id="data-collection" className="scroll-mt-28">
                            <Accordion items={itemsAccordion} titleAccueil={true} />
                        </section>
                        {/* Finalités du traitement */}
                        <section id="data-usage" className="scroll-mt-28">
                            <div className="mb-6 border-l-4 border-primary pl-4">
                                <h2 className="text-2xl font-bold text-brand-main">2. Finalités du traitement</h2>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <InfoCard type="order" />
                                <InfoCard type="support" />
                                <InfoCard type="analytics" />
                            </div>
                        </section>
                        {/* Cookies */}
                        <section id="cookies" className="scroll-mt-28">
                            <CookiePreferences />
                        </section>
                        {/* Droits RGPD */}
                        <section id="rights" className="scroll-mt-28">
                            <RightsList />
                        </section>
                        {/* Contact pour les données */}
                        <section id="contact" className="scroll-mt-28">
                            <ContactPrivacy />
                        </section>
                    </article>
                </div>
            </div>
        </div>
    )
}
