export interface ContactInfo {
    phone: string;
    email: string;
    siret: string;
    address: {
        /** Adresse postale précise : à renseigner (laisser vide pour ne pas l'afficher). */
        street?: string;
        city: string;
        postalCode: string;
        country: string;
    };
    social: {
        facebook?: string;
        instagram?: string;
    };
    mapEmbedUrl: string;
}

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

export const contactInfo: ContactInfo = {
    phone: "+33 6 52 79 12 29",
    email: "contact@lerucherdahmed.fr",
    address: {
        street: "14 rue grande",
        city: "Cherves-Richemont",
        postalCode: "16370",
        country: "France",
    },
    social: {
        facebook: "https://facebook.com/lerucherdahmed",
        instagram: "https://instagram.com/lerucherdahmed",
    },
    siret: "123 456 789 00000",
    mapEmbedUrl: "https://www.google.com/maps?q=Cherves-Richemont%2016370&z=11&output=embed",
};
