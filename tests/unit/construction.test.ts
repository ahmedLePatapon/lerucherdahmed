import { NextRequest } from "next/server";
import { getRedirectUrl, unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import robots from "@/app/robots";
import { isOpenDuringConstruction, isUnderConstruction } from "@/lib/construction";
import { config, proxy } from "@/proxy";

describe("site en construction", () => {
    afterEach(() => vi.unstubAllEnvs());

    it("ne s'active qu'avec SITE_EN_CONSTRUCTION=1", () => {
        expect(isUnderConstruction({ SITE_EN_CONSTRUCTION: "1" })).toBe(true);
        expect(isUnderConstruction({ SITE_EN_CONSTRUCTION: "" })).toBe(false);
        expect(isUnderConstruction({})).toBe(false);
    });

    it("garde ouverts le contact, les pages légales, l'administration et les fichiers", () => {
        for (const path of ["/en-construction", "/contact", "/mentions-legales", "/politique-de-confidentialite"]) {
            expect(isOpenDuringConstruction(path), path).toBe(true);
        }
        for (const path of ["/admin", "/admin/preparation", "/api/cron/quotidien", "/robots.txt", "/images/hero-accueil.jpg"]) {
            expect(isOpenDuringConstruction(path), path).toBe(true);
        }
        for (const path of ["/", "/nos-miels", "/nos-miels/miel-toutes-fleurs", "/commander", "/carte", "/administration", "/sitemap"]) {
            expect(isOpenDuringConstruction(path), path).toBe(false);
        }
    });

    it("renvoie les pages fermées vers la page d'attente", async () => {
        vi.stubEnv("SITE_EN_CONSTRUCTION", "1");
        expect(getRedirectUrl(await proxy(new NextRequest("https://lerucherdahmed.fr/nos-miels")))).toBe(
            "https://lerucherdahmed.fr/en-construction"
        );
        expect(getRedirectUrl(await proxy(new NextRequest("https://lerucherdahmed.fr/contact")))).toBeNull();
    });

    it("ne change rien quand le site est ouvert", async () => {
        expect(getRedirectUrl(await proxy(new NextRequest("https://lerucherdahmed.fr/nos-miels")))).toBeNull();
    });

    it("le proxy passe sur les pages, pas sur les fichiers de Next ni les images", () => {
        const doesMatch = (url: string) => unstable_doesMiddlewareMatch({ config, url });
        expect(doesMatch("/")).toBe(true);
        expect(doesMatch("/nos-miels")).toBe(true);
        expect(doesMatch("/admin/stock")).toBe(true);
        expect(doesMatch("/_next/static/chunks/app.js")).toBe(false);
        expect(doesMatch("/images/abeille-chantier.svg")).toBe(false);
    });

    it("robots.txt interdit tout pendant la construction", () => {
        vi.stubEnv("SITE_EN_CONSTRUCTION", "1");
        expect(robots().rules).toEqual({ userAgent: "*", disallow: "/" });
    });
});
