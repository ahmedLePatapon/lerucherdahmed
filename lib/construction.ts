/**
 * Site « en construction » : avec SITE_EN_CONSTRUCTION=1, chaque page renvoie
 * vers la page d'attente, sauf le contact et les pages légales. L'administration,
 * les tâches automatiques et les fichiers (images, robots.txt…) restent servis.
 * Sur Vercel, la variable ne s'applique qu'au déploiement suivant.
 */
export const CONSTRUCTION_PATH = "/en-construction";

const OPEN_PAGES = new Set([CONSTRUCTION_PATH, "/contact", "/mentions-legales", "/politique-de-confidentialite"]);

type Env = Record<string, string | undefined>;

export function isUnderConstruction(env: Env = process.env): boolean {
    return env.SITE_EN_CONSTRUCTION === "1";
}

/** Adresses encore servies pendant la construction. */
export function isOpenDuringConstruction(pathname: string): boolean {
    if (OPEN_PAGES.has(pathname)) return true;
    if (pathname === "/admin" || pathname.startsWith("/admin/")) return true;
    if (pathname.startsWith("/api/") || pathname.startsWith("/_next/")) return true;
    // Un fichier : image, favicon, robots.txt…
    return /\.[a-z0-9]+$/i.test(pathname.slice(pathname.lastIndexOf("/") + 1));
}
