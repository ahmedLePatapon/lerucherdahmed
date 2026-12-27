"use server";

import { headers } from "next/headers";
import { clientIp, detectRobot } from "@/lib/antiSpam";
import { validateContact, type ContactErrors } from "@/lib/contact";
import { contactInfo } from "@/lib/data/contact";
import { contactEmail, orderMailConfig, sendEmail } from "@/lib/orderEmail";

export type ContactState =
    | { status: "idle" }
    | { status: "invalid"; errors: ContactErrors }
    | { status: "error"; message: string }
    | { status: "sent"; email: string };

/** Envoie le message au Rucher ; répondre à l'e-mail reçu écrit directement au visiteur. */
export async function sendContactMessage(_previous: ContactState, formData: FormData): Promise<ContactState> {
    const ip = clientIp(await headers());
    if (await detectRobot(formData, ip, new Date(), "contact")) {
        return {
            status: "error",
            message: `Votre message n'est pas parti. Patientez quelques secondes et réessayez, ou écrivez-nous à ${contactInfo.email}.`,
        };
    }

    const { message, errors } = validateContact(formData);
    if (Object.keys(errors).length > 0) return { status: "invalid", errors };

    try {
        await sendEmail(contactEmail(message, contactInfo.email), orderMailConfig());
    } catch (error) {
        console.error("[contact] message non envoyé", error);
        return {
            status: "error",
            message: `Votre message n'a pas pu partir. Réessayez dans quelques instants ou écrivez-nous à ${contactInfo.email}.`,
        };
    }
    return { status: "sent", email: message.email };
}
