import { contactInfo, type ContactInfo } from "./contact";

/**
 * Adresse sur une ligne : « rue, code postal ville, pays ».
 * Les champs vides sont ignorés.
 */
export function formatAddress(address: ContactInfo["address"]): string {
    const cityLine = [address.postalCode, address.city].filter(Boolean).join(" ");
    return [address.street, cityLine, address.country]
        .map((part) => part?.trim())
        .filter(Boolean)
        .join(", ");
}

/**
 * Informations légales et conditions commerciales affichées sur les pages
 * CGV et Livraison & Retours.
 *
 * ⚠️ Les valeurs « [à compléter] » doivent être renseignées avant la mise en ligne :
 * elles s'affichent telles quelles sur le site.
 */
export const TO_COMPLETE = "[à compléter]";

export const sellerInfo = {
    name: "Le Rucher d'Ahmed",
    /** Ex. « Entrepreneur individuel (micro-entreprise) » */
    legalForm: "Micro-entreprise (EI)",
    /** Nom et prénom de l'exploitant */
    owner: "Ahmed BENLEBNA",
    /** Adresse postale complète (renseignée dans contact.ts) ; la rue est obligatoire dans les CGV */
    address: contactInfo.address.street?.trim()
        ? formatAddress(contactInfo.address)
        : `${TO_COMPLETE}, ${formatAddress(contactInfo.address)}`,
    siret: contactInfo.siret || TO_COMPLETE,
    email: contactInfo.email,
    phone: contactInfo.phone,
    /** Ex. « TVA non applicable, art. 293 B du CGI » si franchise en base de TVA */
    vatMention: "TVA non applicable, art. 293 B du CGI",
};

export const salesTerms = {
    /** Ex. ["Virement bancaire", "Chèque", "Espèces lors d'un retrait au rucher"] */
    paymentMethods: ["virement bancaire", "chèque", "carte bancaire", "espèces lors d'un retrait au rucher"] as string[],
    shipping: {
        /** Ex. « France métropolitaine » */
        zones: "France métropolitaine" as string | null,
        /** Ex. « Expédition sous 3 jours ouvrés, livraison en 2 à 4 jours ouvrés » */
        delay: "Expédition sous 3 jours ouvrés, livraison en 2 à 4 jours ouvrés" as string | null,
        /** Ex. « 6,90 € par colis, offerts dès 50 € d'achat » */
        fees: "6,90 € par colis, offerts dès 50 € d'achat" as string | null,
        /** Ex. « Retrait gratuit au rucher, sur rendez-vous » — mettre null si non proposé */
        pickup: "Retrait gratuit au rucher, sur rendez-vous" as string | null,
    },
    /**
     * Médiateur de la consommation (obligatoire, art. L612-1 du Code de la consommation).
     * Ex. { name: "CNPM Médiation Consommation", website: "https://cnpm-mediation-consommation.eu" }
     */
    mediator: {
        name: TO_COMPLETE,
        website: TO_COMPLETE,
    },
    /** Date de dernière mise à jour des CGV et de la page Livraison */
    lastUpdate: "22 décembre 2026",
};
