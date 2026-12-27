import type { Metadata } from "next";
import Link from "next/link";
import { Mail, Phone } from "lucide-react";
import { pageMetadata } from "@/lib/seo";
import { PageHeader } from "@/components/sections/PageHeader";
import { MapConsent } from "@/components/sections/MapConsent";
import { ContactForm } from "@/components/contact/ContactForm";
import { contactInfo } from "@/lib/data/contact";
import { isUnderConstruction } from "@/lib/construction";
import { visibleCatalog } from "@/lib/orderStore";
import { localBusinessJsonLd } from "@/lib/structuredData";
import { JsonLd } from "@/components/seo/JsonLd";

export const metadata: Metadata = pageMetadata({
    title: "Contact",
    description: "Contactez-nous pour une visite du rucher ou une question sur nos miels.",
    path: "/contact",
});

export default async function ContactPage() {
    const { phone, email, address } = contactInfo;

    return (
        <div className="container mx-auto py-16 px-4">
            <JsonLd data={localBusinessJsonLd(await visibleCatalog())} />
            <PageHeader title="Contact" description="Nous sommes là pour répondre à vos questions." />

            <div className="max-w-7xl mx-auto lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-12">
                <div>
                    <h2 className="text-xl font-bold mb-4">Nous contacter</h2>
                    <p className="text-text-muted mb-6">
                        Pour une visite du rucher ou une question sur nos miels, appelez-nous, écrivez-nous ou utilisez
                        le formulaire ci-dessous : nous répondons rapidement.
                        {isUnderConstruction() ? null : (
                            <>
                                {" "}Pour commander, rendez-vous sur la page{" "}
                                <Link href="/commander" className="underline decoration-primary text-text-main">Commander</Link>.
                            </>
                        )}
                    </p>
                    <ul className="space-y-4">
                        <li>
                            <a
                                href={`tel:${phone.replace(/\s/g, "")}`}
                                className="inline-flex items-center gap-3 font-bold text-text-main hover:text-primary-ink transition-colors"
                            >
                                <Phone size={18} className="text-primary" aria-hidden="true" />
                                {phone}
                            </a>
                        </li>
                        <li>
                            <a
                                href={`mailto:${email}`}
                                className="inline-flex items-center gap-3 font-bold text-text-main hover:text-primary-ink transition-colors"
                            >
                                <Mail size={18} className="text-primary" aria-hidden="true" />
                                {email}
                            </a>
                        </li>
                    </ul>

                    <ContactForm turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY} />
                </div>

                <div>
                    <h2 className="text-xl font-bold mb-4">Nos coordonnées</h2>
                    {address.street && <p className="text-text-muted">{address.street}</p>}
                    <p className="text-text-muted">
                        {address.postalCode} {address.city}, {address.country}
                    </p>
                    <div className="mt-6 w-full h-64 bg-gray-100 rounded-lg overflow-hidden">
                        <MapConsent src={contactInfo.mapEmbedUrl} title={`Carte : ${address.city}, Charente`} />
                    </div>
                </div>
            </div>
        </div>
    );
}
