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

export const contactInfo: ContactInfo = {
    phone: "+33 6 52 79 12 29",
    email: "contact@lerucherdahmed.fr",
    address: {
        street: "14 rue grande",
        city: "Val-de-Cognac",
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
