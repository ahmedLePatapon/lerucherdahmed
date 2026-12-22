import { contactInfo } from "./contact";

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
    /** Adresse postale complète */
    address: TO_COMPLETE,
    siret: TO_COMPLETE,
    email: contactInfo.email,
    phone: contactInfo.phone,
    /** Ex. « TVA non applicable, art. 293 B du CGI » si franchise en base de TVA */
    vatMention: TO_COMPLETE,
};

export const salesTerms = {
    /** Ex. ["Virement bancaire", "Chèque", "Espèces lors d'un retrait au rucher"] */
    paymentMethods: [TO_COMPLETE],
    shipping: {
        /** Ex. « France métropolitaine » */
        zones: "France métropolitaine" as string | null,
        /** Ex. « Expédition sous 3 jours ouvrés, livraison en 2 à 4 jours ouvrés » */
        delay: "Expédition sous 3 jours ouvrés, livraison en 2 à 4 jours ouvrés" as string | null,
        /** Ex. « 6,90 € par colis, offerts dès 50 € d'achat » */
        fees: "§,90 € par colis, offerts dès 50 € d'achat" as string | null,
        /** Ex. « Retrait gratuit au rucher, sur rendez-vous » — mettre null si non proposé */
        pickup: "Retrait gratuit au rucher, sur rendez- vous" as string | null,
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
