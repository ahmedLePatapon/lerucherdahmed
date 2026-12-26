import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { HeroSectionP } from "@/components/sections/HeroSectionP";
import { TableOfContents } from "@/components/sections/TableOfContents";
import { Accordion, AccordionItem } from "@/components/ui/Accordion";
import { IdCard, Mail } from "lucide-react";
import { contactInfo } from "@/lib/data/contact";
import { sellerInfo } from "@/lib/data/sales";

export const metadata: Metadata = pageMetadata({
    title: "Mentions légales",
    description: "Mentions légales du site Le Rucher d'Ahmed : éditeur, hébergement, propriété intellectuelle, RGPD et cookies.",
    path: "/mentions-legales",
});

const itemsTableOfContents = [
    { href: "#introduction", label: "Introduction", active: true },
    { href: "#identite", label: "Identité de l'entreprise" },
    { href: "#hebergement", label: "Hébergement du site" },
    { href: "#propriete-intellectuelle", label: "Propriété Intellectuelle" },
    { href: "#rights", label: "Données Personnelles (RGPD)" },
    { href: "#cookies", label: "Cookies & Traceurs" },
];

const itemsAccordion = [
    {
        icon: "server",
        title: "Hébergement du site",
        id: "hebergement",
        content:
            `Le site Le Rucher d'Ahmed est hébergé par :<ul class="list-disc pl-5 mt-2"><li><strong>Hébergeur :</strong> Vercel Inc.</li><li><strong>Adresse :</strong> 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis</li><li><strong>Site web :</strong> vercel.com</li></ul>`,
        open: true,
    },
    {
        icon: "copyright",
        title: "Propriété Intellectuelle",
        id: "propriete-intellectuelle",
        content:
            `L'ensemble de ce site relève de la législation française et internationale sur le droit d'auteur et la propriété intellectuelle. Tous les droits de reproduction sont réservés, y compris pour les documents téléchargeables et les représentations iconographiques et photographiques. <br><br>La reproduction de tout ou partie de ce site sur un support électronique quel qu'il soit est formellement interdite sauf autorisation expresse du directeur de la publication. L'exploitation non autorisée du site ou de l'un quelconque des éléments qu'il contient sera considérée comme constitutive d'une contrefaçon et poursuivie conformément aux dispositions des articles L.335-2 et suivants du Code de Propriété Intellectuelle.`,
    },
    {
        icon: "file_user",
        title: "Données Personnelles (RGPD)",
        id: "rights",
        content:
            `Le Rucher d'Ahmed ne collecte des données personnelles que pour répondre à vos messages (formulaire de contact) et pour traiter vos commandes. Ces traitements respectent le Règlement général sur la protection des données (RGPD) et la loi Informatique et Libertés du 6 janvier 1978.
            <br><br>
            Les données collectées, leur durée de conservation, leurs destinataires et vos droits (accès, rectification, effacement, opposition, réclamation auprès de la CNIL) sont détaillés dans notre <a class="underline" href="/politique-de-confidentialite">politique de confidentialité</a>.`,
    },
    {
        icon: "cookie",
        title: "Cookies & Traceurs",
        id: "cookies",
        content:
            `Le site Le Rucher d'Ahmed ne dépose aucun cookie publicitaire. La fréquentation est mesurée sans cookie (Vercel Web Analytics), et la carte des marchés ne se charge qu'avec votre accord. Le détail et le réglage de vos préférences se trouvent dans notre <a class="underline" href="/politique-de-confidentialite#cookies">politique de confidentialité</a>.`,
    },
] as AccordionItem[];

export default function MentionsLegalesPage() {
    return (
        <div className="grow" >
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 lg:py-20">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 py-10 lg:py-20 scroll-mt-28" id="introduction">
                    <aside className="lg:col-span-3 hidden lg:block">
                        <TableOfContents items={itemsTableOfContents} />
                    </aside>
                    <article className="lg:col-span-9 flex flex-col gap-12">
                        <div className="w-full max-w-[800px] flex flex-col gap-10">
                            {/* Titre et date */}
                            <HeroSectionP
                                title="Mentions Légales"
                                description=""
                                date="Décembre 2026"
                            />
                            {/* Intro */}
                            <section>
                                <p className="text-base md:text-lg leading-relaxed text-text-main-light dark:text-text-main-dark">
                                    Conformément aux dispositions des articles 6-III et 19 de la Loi n° 2004-575 du 21 juin 2004 pour la Confiance dans l&apos;économie numérique, dite L.C.E.N., nous portons à la connaissance des utilisateurs et visiteurs du site <span className="font-semibold text-primary-ink">Le Rucher d&apos;Ahmed</span> les informations suivantes :
                                </p>
                            </section>
                            {/* Identité entreprise */}
                            <section className="rounded-xl border border-gray-200 bg-surface-light overflow-hidden shadow-sm" id="identite">
                                <div className="bg-primary/10 px-6 py-4 border-b border-gray-200">
                                    <h2 className="text-lg font-bold flex items-center gap-2">
                                        <IdCard className="text-primary dark:text-primary" />
                                        Identité de l&apos;entreprise
                                    </h2>
                                </div>
                                <dl className="divide-y divide-border-light">
                                    <div className="grid grid-cols-1 md:grid-cols-[30%_1fr] p-5 gap-y-1">
                                        <dt className="text-text-secondary-light dark:text-text-secondary-dark font-medium text-sm">Raison Sociale</dt>
                                        <dd className="text-text-main-light dark:text-text-main-dark font-medium">{sellerInfo.name}</dd>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-[30%_1fr] p-5 gap-y-1">
                                        <dt className="text-text-secondary-light dark:text-text-secondary-dark font-medium text-sm">Statut Juridique</dt>
                                        <dd className="text-text-main-light dark:text-text-main-dark font-medium">{sellerInfo.legalForm}</dd>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-[30%_1fr] p-5 gap-y-1">
                                        <dt className="text-text-secondary-light dark:text-text-secondary-dark font-medium text-sm">Responsable de publication</dt>
                                        <dd className="text-text-main-light dark:text-text-main-dark font-medium">{sellerInfo.owner}</dd>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-[30%_1fr] p-5 gap-y-1">
                                        <dt className="text-text-secondary-light dark:text-text-secondary-dark font-medium text-sm">Siège Social</dt>
                                        <dd className="text-text-main-light dark:text-text-main-dark font-medium">{sellerInfo.address}</dd>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-[30%_1fr] p-5 gap-y-1">
                                        <dt className="text-text-secondary-light dark:text-text-secondary-dark font-medium text-sm">Numéro SIRET</dt>
                                        <dd className="text-text-main-light dark:text-text-main-dark font-medium">{sellerInfo.siret}</dd>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-[30%_1fr] p-5 gap-y-1">
                                        <dt className="text-text-secondary-light dark:text-text-secondary-dark font-medium text-sm">Contact</dt>
                                        <dd className="text-text-main-light dark:text-text-main-dark font-medium">
                                            <a className="underline decoration-primary decoration-2 hover:bg-primary/20 transition-colors" href={`mailto:${contactInfo.email}`}>{contactInfo.email}</a>
                                            <br />
                                            <a className="underline decoration-primary decoration-2 hover:bg-primary/20 transition-colors" href={`tel:${contactInfo.phone.replace(/\s/g, "")}`}>{contactInfo.phone}</a>
                                        </dd>
                                    </div>
                                </dl>
                            </section>
                            {/* Accordéons */}
                            <section id="data-collection" className="scroll-mt-28">
                                <Accordion items={itemsAccordion} />
                            </section>
                            {/* Contact rapide */}
                            <section className="mt-8 p-6 rounded-xl bg-primary/5 border border-primary/20 text-center">
                                <p className="text-text-secondary-light dark:text-text-secondary-dark mb-4">
                                    Vous avez une question spécifique concernant nos mentions légales ?
                                </p>
                                <a className="inline-flex items-center gap-2 px-6 py-3 bg-primary hover:bg-[#ffc400] text-black font-bold rounded-lg transition-colors shadow-sm" href={`mailto:${contactInfo.email}`}>
                                    <Mail className="text-black" size={20} />
                                    Nous contacter
                                </a>
                            </section>
                        </div>
                    </article>
                </div>
            </div>
        </div >

    );
}