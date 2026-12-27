import { EMAIL_PATTERN } from "@/lib/orders";

/** Formulaire de contact : noms des champs et vérification, communs au navigateur et au serveur. */

export const CONTACT_FIELDS = { name: "name", email: "email", message: "message" } as const;

export const MAX_CONTACT_MESSAGE = 5_000;

type ContactField = keyof typeof CONTACT_FIELDS;
export type ContactMessage = Record<ContactField, string>;
export type ContactErrors = Partial<Record<ContactField, string>>;

/** Un lien est permis dans le message : la vérification anti-robot est faite à part. */
export function validateContact(form: Pick<FormData, "get">): { message: ContactMessage; errors: ContactErrors } {
    const text = (name: string) => {
        const value = form.get(name);
        return typeof value === "string" ? value.trim() : "";
    };
    // Le nom figure dans l'objet de l'e-mail : une seule ligne.
    const message = {
        name: text(CONTACT_FIELDS.name).replace(/\s+/g, " "),
        email: text(CONTACT_FIELDS.email),
        message: text(CONTACT_FIELDS.message),
    };

    const errors: ContactErrors = {};
    if (message.name.length < 2 || message.name.length > 100) errors.name = "Indiquez votre nom.";
    if (!EMAIL_PATTERN.test(message.email) || message.email.length > 200) errors.email = "Indiquez une adresse e-mail valide.";
    if (!message.message) errors.message = "Écrivez votre message.";
    else if (message.message.length > MAX_CONTACT_MESSAGE) errors.message = "Votre message ne doit pas dépasser 5 000 caractères.";
    return { message, errors };
}
