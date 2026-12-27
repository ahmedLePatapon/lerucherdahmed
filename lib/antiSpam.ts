import { createHmac } from "node:crypto";

/**
 * Protections du formulaire de commande contre les robots et les abus.
 *
 * Le risque principal n'est pas seulement de recevoir de fausses commandes :
 * un robot pourrait se servir du formulaire pour envoyer des e-mails de
 * confirmation, depuis notre domaine, à des adresses qui n'ont rien demandé.
 */

/** Nom du champ caché qui contient l'heure d'ouverture du formulaire. */
export const STARTED_AT_FIELD = "startedAt";

/** Nom du champ piège invisible : rempli uniquement par les robots. */
export const HONEYPOT_FIELD = "website";

/** Nom du champ ajouté par Cloudflare Turnstile. */
const TURNSTILE_FIELD = "cf-turnstile-response";

/** Un humain met plus de 3 secondes à remplir le formulaire. */
const MIN_FILL_MS = 3_000;

/** Vrai si le formulaire a été envoyé trop vite (ou sans heure d'ouverture valable). */
export function submittedTooFast(startedAt: string | null, now: number = Date.now()): boolean {
    const started = Number(startedAt);
    if (!startedAt || !Number.isFinite(started)) return true;
    return now - started < MIN_FILL_MS;
}

/** Détecte un lien ou une adresse web dans un texte libre. */
export function containsLink(text: string): boolean {
    return /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|info|ru|cn|xyz|top|biz|io|link|click|shop|site|online)\b)/i.test(
        text
    );
}

/** Limites de demandes de commande, comptées dans la base des commandes. */
export const REQUEST_LIMITS = {
    /** Demandes par adresse IP sur une heure. */
    perIp: 5,
    ipWindowMs: 60 * 60 * 1000,
    /** Demandes par adresse e-mail sur 24 heures (limite les e-mails envoyés à une même personne). */
    perEmail: 3,
    emailWindowMs: 24 * 60 * 60 * 1000,
} as const;

/** Vrai si l'une des limites est atteinte. */
export function overRequestLimit(recent: { byIp: number; byEmail: number }): boolean {
    return recent.byIp >= REQUEST_LIMITS.perIp || recent.byEmail >= REQUEST_LIMITS.perEmail;
}

/**
 * Adresse IP brouillée : on peut compter les demandes d'une même adresse sans
 * pouvoir retrouver l'adresse elle-même.
 */
export function hashIp(ip: string, secret: string): string {
    return createHmac("sha256", secret).update(ip).digest("hex");
}

/** Adresse IP du visiteur, d'après les en-têtes posés par l'hébergeur. */
export function clientIp(headers: { get(name: string): string | null }): string {
    return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "inconnue";
}

/**
 * Vérifie le jeton Cloudflare Turnstile auprès de Cloudflare.
 * https://developers.cloudflare.com/turnstile/get-started/server-side-validation/
 */
export async function verifyTurnstile(
    token: string,
    secret: string,
    ip: string,
    fetchImpl: typeof fetch = fetch
): Promise<boolean> {
    if (!token) return false;
    try {
        const body = new URLSearchParams({ secret, response: token });
        if (ip !== "inconnue") body.set("remoteip", ip);
        const response = await fetchImpl("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
            method: "POST",
            body,
        });
        const result = (await response.json()) as { success?: boolean };
        return result.success === true;
    } catch {
        return false;
    }
}

/** Pourquoi un envoi est refusé, ou null s'il semble venir d'une personne. */
export type RobotCheck = "robot" | "captcha" | null;

/** Champ piège, délai minimum de remplissage, puis captcha s'il est configuré : commun à tous les formulaires publics. */
export async function detectRobot(form: Pick<FormData, "get">, ip: string, now: Date, label: string): Promise<RobotCheck> {
    if (form.get(HONEYPOT_FIELD)) {
        console.warn(`[${label}] champ piège rempli, envoi ignoré (IP ${ip})`);
        return "robot";
    }
    const startedAt = form.get(STARTED_AT_FIELD);
    if (submittedTooFast(typeof startedAt === "string" ? startedAt : null, now.getTime())) {
        console.warn(`[${label}] formulaire envoyé trop vite, envoi ignoré (IP ${ip})`);
        return "robot";
    }
    const secret = process.env.TURNSTILE_SECRET_KEY;
    if (!secret) return null;
    const token = form.get(TURNSTILE_FIELD);
    return (await verifyTurnstile(typeof token === "string" ? token : "", secret, ip)) ? null : "captcha";
}
