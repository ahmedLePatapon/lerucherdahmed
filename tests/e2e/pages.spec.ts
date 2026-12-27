import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { sellerInfo } from "../../lib/data/sales";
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

test("aucune page ne reprend les anciennes informations ni les mentions interdites sur le miel", async ({ page }) => {
    test.slow();
    const forbidden = /\bSARL\b|Avignon|privacy@|Touvre|DLUO|Client(e)? vérifié|100 ?% (pur|naturel)|miels? (naturels?|purs?)\b|index glycémique|bienfaits|enzymes|\b1998\b|\b201[23]\b|plus de (25|dix) ans|agronom/i;
    for (const path of sitePaths) {
        const html = await (await page.request.get(path)).text();
        expect(html.match(forbidden)?.[0], path).toBeUndefined();
    }
});

test("la politique de confidentialité donne l'identité et l'adresse des mentions légales", async ({ page }) => {
    await page.goto("/politique-de-confidentialite");
    const contact = page.locator("#contact");
    await expect(contact.getByText(sellerInfo.address)).toBeVisible();
    await expect(contact.getByRole("link", { name: "Nous écrire" })).toHaveAttribute("href", `mailto:${sellerInfo.email}`);
});

test("les fiches miel tiennent dans la largeur d'un téléphone et n'affichent pas d'onglet vide", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/nos-miels/miel-acacia");
    await expect(page.getByRole("region", { name: "Détails du miel" })).toHaveCount(0);

    await page.goto("/nos-miels/miel-printemps");
    const details = page.getByRole("region", { name: "Détails du miel" });
    for (const tab of await details.getByRole("button").all()) {
        const box = await tab.boundingBox();
        expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    }
    await details.getByRole("button", { name: "Caractéristiques" }).click();
    await expect(details.getByRole("row", { name: "Durabilité minimale 24 mois" })).toBeVisible();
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

test("une page inconnue renvoie une 404 qui ramène vers le site", async ({ page }) => {
    for (const path of ["/cette-page-n-existe-pas", "/nos-miels/miel-inconnu"]) {
        expect((await page.goto(path))?.status(), path).toBe(404);
        await expect(page).toHaveTitle(/introuvable/);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cette abeille s'est égarée…");
        await expect(page.getByRole("banner")).toBeVisible();
    }

    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical")).toEqual([]);

    await page.getByRole("link", { name: "Retourner à l'accueil" }).click();
    await expect(page).toHaveURL(/\/$/);
});

test("la page en construction montre l'abeille au chantier, sans indexation", async ({ page }) => {
    await page.goto("/en-construction");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Notre abeille est en plein chantier…");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(page.locator('img[src*="abeille-chantier"]')).toBeVisible();

    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical")).toEqual([]);
});

test("la carte de visite donne les prochains marchés et le contact à enregistrer", async ({ page }) => {
    await page.goto("/carte");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Le Rucher d'Ahmed");
    await expect(page.getByRole("region", { name: "Où me retrouver" }).getByRole("listitem")).toHaveCount(5);
    await expect(page.getByRole("link", { name: /^Appeler le / })).toHaveAttribute("href", /^tel:\+33/);

    const download = page.waitForEvent("download");
    await page.getByRole("link", { name: "Enregistrer le contact" }).click();
    expect((await download).suggestedFilename()).toBe("le-rucher-d-ahmed.vcf");

    const vcard = await page.request.get("/carte/contact.vcf");
    expect(vcard.headers()["content-type"]).toContain("text/vcard");
    expect(await vcard.text()).toMatch(/^BEGIN:VCARD\r\n[\s\S]*TEL;TYPE=CELL,VOICE:\+33[\s\S]*END:VCARD\r\n$/);
});
