import { pageMetadata } from "@/lib/seo";
import { PageHeader } from "../../../components/sections/PageHeader";
import { contactInfo } from "@/lib/data/contact";
import { MapConsent } from "@/components/sections/MapConsent";
import { ContactForm } from "@/components/contact/ContactForm";

import { Metadata } from "next";

export const metadata: Metadata = pageMetadata({
    title: "Contact",
    description: "Contactez-nous pour commandes, visites ou questions sur nos miels.",
    path: "/contact",
});

export default function ContactPage() {
    return (
        <div className="container mx-auto py-16 px-4">
            <PageHeader title="Contact" description="Nous sommes là pour répondre à vos questions." />

            <div className="max-w-7xl mx-auto lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-12">
                <div>
                    <h3 className="text-xl font-bold mb-4">Nous contacter</h3>
                    <p className="text-text-muted mb-4">Par téléphone : <strong>{contactInfo.phone}</strong></p>
                    <p className="text-text-muted mb-4">Par e-mail : <strong>{contactInfo.email}</strong></p>

                    <ContactForm email={contactInfo.email} />
                </div>

                <div>
                    <h3 className="text-xl font-bold mb-4">Nos coordonnées</h3>
                    <p className="text-text-muted">{contactInfo.address.street}</p>
                    <p className="text-text-muted">{contactInfo.address.postalCode} {contactInfo.address.city}</p>
                    <div className="mt-6 w-full h-64 bg-gray-100 rounded-lg overflow-hidden">
                        <MapConsent src={contactInfo.mapEmbedUrl} title="Carte du rucher" />
                    </div>
                </div>
            </div>
        </div>
    );
}
