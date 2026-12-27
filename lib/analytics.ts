/**
 * Prépare une visite avant son envoi à Vercel Web Analytics : l'administration
 * n'est pas mesurée, et tout ce qui suit le chemin est retiré. Les liens de
 * confirmation et d'annulation contiennent un jeton secret après le « ? ».
 */
export function anonymizeVisit<T extends { url: string }>(event: T): T | null {
    const url = new URL(event.url);
    if (url.pathname === "/admin" || url.pathname.startsWith("/admin/")) return null;
    return { ...event, url: `${url.origin}${url.pathname}` };
}
