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
 * CGV et Retrait des commandes.
 *
 * ⚠️ Les valeurs « [à compléter] » doivent être renseignées avant la mise en ligne :
 * elles s'affichent telles quelles sur le site.
 */
const TO_COMPLETE = "[à compléter]";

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
    /** Moyens de paiement acceptés au retrait. Ex. ["espèces", "chèque", "carte bancaire"] */
    paymentMethods: ["espèces", "chèque", "carte bancaire"] as string[],
    /** Ce qu'il advient d'une commande non retirée au créneau choisi. */
    unclaimedOrder:
        "Si vous ne pouvez pas venir au créneau choisi, prévenez-nous : nous convenons ensemble d'un autre retrait. Une commande non retirée et pour laquelle nous ne parvenons pas à vous joindre est annulée, sans frais.",
    /**
     * Médiateur de la consommation (obligatoire, art. L612-1 du Code de la consommation).
     * Ex. { name: "CNPM Médiation Consommation", website: "https://cnpm-mediation-consommation.eu" }
     */
    mediator: {
        name: TO_COMPLETE,
        website: TO_COMPLETE,
    },
    /** Date de dernière mise à jour des CGV et de la page Retrait des commandes */
    lastUpdate: "23 décembre 2026",
};
