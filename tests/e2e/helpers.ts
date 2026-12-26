import type { Page } from "@playwright/test";
import { seedProducts } from "../../lib/data/products";
import { sitemapEntries } from "../../lib/sitemap";
import { SITE_URL } from "../../lib/seo";

/** Chemins de toutes les pages publiques, tirés du sitemap (catalogue de départ). */
export const sitePaths: string[] = sitemapEntries(seedProducts).map((entry) => entry.url.replace(SITE_URL, "") || "/");

/**
 * Collecte les erreurs JavaScript et les erreurs de console d'une page.
 * Le script de Vercel Analytics n'existe que sur Vercel : son absence en local est ignorée.
 */
export function collectErrors(page: Page): string[] {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
        if (message.type() !== "error") return;
        const text = message.text();
        const url = message.location().url ?? "";
        if (url.includes("/_vercel/insights") || text.includes("/_vercel/insights")) return;
        if (text.includes("Failed to load resource") && url.includes("/_vercel/")) return;
        errors.push(text);
    });
    return errors;
}
