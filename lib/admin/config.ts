/**
 * Réglages de l'administration, lus dans les variables d'environnement.
 * Sans dépendance à Next.js : utilisable par le proxy, les pages et les tests.
 */

type Env = Record<string, string | undefined>;

export const ADMIN_LOGIN_PATH = "/admin/connexion";
export const ADMIN_CONFIRM_PATH = "/admin/connexion/lien";
/** Seconde étape : le code de l'application d'authentification (Google Authenticator…). */
export const ADMIN_CODE_PATH = "/admin/connexion/code";

/** Code à 6 chiffres saisi, sans les espaces ; null s'il n'a pas la bonne forme. */
export function readAuthenticatorCode(value: FormDataEntryValue | null): string | null {
    const code = typeof value === "string" ? value.replace(/\s/g, "") : "";
    return /^\d{6}$/.test(code) ? code : null;
}

/** URL et clé publique Supabase, nécessaires à la connexion ; null si l'une manque. */
export function adminAuthConfig(env: Env = process.env): { url: string; publishableKey: string } | null {
    const url = env.NEXT_PUBLIC_SUPABASE_URL;
    const publishableKey = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    return url && publishableKey ? { url, publishableKey } : null;
}

/**
 * Seules les adresses listées dans ADMIN_EMAILS (séparées par des virgules)
 * ont accès à l'administration, même si un autre compte existait dans Supabase.
 */
export function isAdminEmail(email: string | null | undefined, env: Env = process.env): boolean {
    if (!email) return false;
    const allowed = (env.ADMIN_EMAILS ?? "")
        .split(",")
        .map((address) => address.trim().toLowerCase())
        .filter(Boolean);
    return allowed.includes(email.trim().toLowerCase());
}

/** Pages de l'administration ouvertes sans être connecté. */
export function isPublicAdminPath(pathname: string): boolean {
    return pathname === ADMIN_LOGIN_PATH || pathname.startsWith(`${ADMIN_LOGIN_PATH}/`);
}

/**
 * Chemin de retour après une action, pris dans le formulaire : seulement une
 * page de l'administration, pour qu'un lien piégé ne puisse pas renvoyer ailleurs.
 */
export function safeAdminPath(value: FormDataEntryValue | null, fallback = "/admin"): string {
    if (typeof value !== "string") return fallback;
    if (!/^\/admin(?:[/?#]|$)/.test(value) || value.includes("\\") || value.includes("//")) return fallback;
    return value;
}
