import { expect, test, type Page } from "@playwright/test";

async function jsonLd(page: Page): Promise<Record<string, unknown>[]> {
    const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
    return blocks.map((block) => JSON.parse(block));
}

test("robots.txt et sitemap.xml sont servis", async ({ request }) => {
    const robots = await request.get("/robots.txt");
    expect(await robots.text()).toContain("Sitemap: https://lerucherdahmed.fr/sitemap.xml");

    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).toContain("<loc>https://lerucherdahmed.fr/commander</loc>");
    expect(sitemap).toContain("<loc>https://lerucherdahmed.fr/retrait</loc>");
});

test("l'accueil décrit l'entreprise locale et le site", async ({ page }) => {
    await page.goto("/");
    const types = (await jsonLd(page)).map((data) => data["@type"]);
    expect(types).toEqual(expect.arrayContaining(["LocalBusiness", "WebSite"]));
});

test("la page contact décrit l'entreprise locale", async ({ page }) => {
    await page.goto("/contact");
    const business = (await jsonLd(page)).find((data) => data["@type"] === "LocalBusiness");
    expect(business).toMatchObject({ address: { addressCountry: "FR" } });
});

test("une fiche miel décrit le produit et son fil d'Ariane", async ({ page }) => {
    await page.goto("/nos-miels/miel-acacia");
    const data = await jsonLd(page);
    const product = data.find((item) => item["@type"] === "Product");
    expect(product).toMatchObject({
        name: "Miel d'Acacia",
        offers: { priceCurrency: "EUR", availableDeliveryMethod: "https://schema.org/OnSitePickup" },
    });
    expect(data.some((item) => item["@type"] === "BreadcrumbList")).toBe(true);
});

test("les pages ont une image de partage", async ({ page }) => {
    await page.goto("/commander");
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /^https:\/\/lerucherdahmed\.fr\//);
});
