/**
 * Protections du formulaire de commande contre les robots et les abus.
 *
 * Le risque principal n'est pas seulement de recevoir de fausses commandes :
 * un robot pourrait se servir du formulaire pour envoyer des e-mails de
 * confirmation, depuis notre domaine, à des adresses qui n'ont rien demandé.
 */

/** Nom du champ caché qui contient l'heure d'ouverture du formulaire. */
export const STARTED_AT_FIELD = "startedAt";

/** Nom du champ ajouté par Cloudflare Turnstile. */
export const TURNSTILE_FIELD = "cf-turnstile-response";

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

/**
 * Limiteur à fenêtre glissante, en mémoire.
 *
 * Sur Vercel, chaque instance du serveur a sa propre mémoire : la limite n'est
 * donc pas absolue, mais elle suffit à freiner un robot qui insiste.
 */
export class RateLimiter {
    private hits = new Map<string, number[]>();

    constructor(
        private readonly limit: number,
        private readonly windowMs: number
    ) {}

    private recent(key: string, now: number): number[] {
        const recent = (this.hits.get(key) ?? []).filter((time) => now - time < this.windowMs);
        if (recent.length > 0) this.hits.set(key, recent);
        else this.hits.delete(key);
        return recent;
    }

    /** Vrai si la clé a atteint sa limite. */
    isLimited(key: string, now: number = Date.now()): boolean {
        return this.recent(key, now).length >= this.limit;
    }

    /** Enregistre un passage. */
    record(key: string, now: number = Date.now()): void {
        this.hits.set(key, [...this.recent(key, now), now]);
        if (this.hits.size > 10_000) this.hits.delete(this.hits.keys().next().value as string);
    }
}

const HOUR = 3_600_000;

/**
 * Commandes déjà confirmées : un second clic sur le lien n'envoie pas la commande
 * une deuxième fois (dans la mémoire de l'instance, comme les limites).
 */
export const confirmedOrders = new RateLimiter(1, 48 * HOUR);

/** 5 commandes par heure et par adresse IP. */
export const ordersPerIp = new RateLimiter(5, HOUR);

/** 3 commandes par jour et par adresse e-mail (limite les e-mails envoyés à une même personne). */
export const ordersPerEmail = new RateLimiter(3, 24 * HOUR);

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
