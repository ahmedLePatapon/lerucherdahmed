import { expect, test } from "@playwright/test";
import { collectErrors, sitePaths } from "./helpers";

test.describe("toutes les pages", () => {
    for (const path of sitePaths) {
        test(`${path} s'affiche sans erreur`, async ({ page }) => {
            const errors = collectErrors(page);
            const response = await page.goto(path);

            expect(response?.status()).toBe(200);
            await expect(page).toHaveTitle(/Le Rucher d'Ahmed/);
            await expect(page.locator("h1")).toHaveCount(1);
            await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
                "href",
                `https://lerucherdahmed.fr${path === "/" ? "" : path}`
            );
            await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /.{30,}/);

            // Toutes les images chargées par la page doivent exister.
            const images = await page.locator("img").evaluateAll((nodes) =>
                nodes.map((img) => (img as HTMLImageElement).currentSrc || (img as HTMLImageElement).src)
            );
            for (const src of new Set(images.filter(Boolean))) {
                const image = await page.request.get(src);
                expect(image.status(), src).toBe(200);
            }

            expect(errors).toEqual([]);
        });
    }
});

test("aucun lien interne n'est cassé", async ({ page }) => {
    test.slow();
    const links = new Set<string>();
    for (const path of sitePaths) {
        await page.goto(path);
        const hrefs = await page.locator("a[href]").evaluateAll((nodes) =>
            nodes.map((a) => a.getAttribute("href") ?? "")
        );
        for (const href of hrefs) {
            if (href.startsWith("/") && !href.startsWith("//")) links.add(href.split("#")[0]);
        }
    }

    const broken: string[] = [];
    for (const link of links) {
        const response = await page.request.get(link);
        if (response.status() >= 400) broken.push(`${link} → ${response.status()}`);
    }
    expect(broken).toEqual([]);
});

test("les ancres de la table des matières existent", async ({ page }) => {
    for (const path of ["/cgv", "/retrait"]) {
        await page.goto(path);
        const anchors = await page.locator('nav a[href^="#"]').evaluateAll((nodes) =>
            nodes.map((a) => a.getAttribute("href")!)
        );
        expect(anchors.length, path).toBeGreaterThan(0);
        for (const anchor of anchors) {
            await expect(page.locator(anchor), `${path}${anchor}`).toHaveCount(1);
        }
    }
});

test("une page inconnue renvoie une 404", async ({ page }) => {
    expect((await page.goto("/cette-page-n-existe-pas"))?.status()).toBe(404);
    expect((await page.goto("/nos-miels/miel-inconnu"))?.status()).toBe(404);
});
