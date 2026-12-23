import { createHash, randomBytes } from "node:crypto";

/** Durée de validité du lien de confirmation envoyé au client. */
export const CONFIRMATION_TTL_MS = 24 * 60 * 60 * 1000;

/** Chemin de la page de confirmation, où mène le lien de l'e-mail. */
export const CONFIRMATION_PATH = "/commander/confirmer";

/** Empreinte du lien : c'est elle qui est enregistrée, jamais le lien. */
export function hashConfirmationToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
}

/** Nouveau lien de confirmation, impossible à deviner (256 bits aléatoires). */
export function createConfirmationToken(): { token: string; hash: string } {
    const token = randomBytes(32).toString("base64url");
    return { token, hash: hashConfirmationToken(token) };
}
