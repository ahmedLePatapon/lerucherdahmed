import { expect, test } from "@playwright/test";

test("le bouton Commander de l'en-tête mène au formulaire", async ({ page, isMobile }) => {
    test.skip(isMobile, "bouton affiché sur grand écran");
    await page.goto("/");
    await page.getByRole("banner").getByRole("link", { name: "Commander" }).click();
    await expect(page).toHaveURL(/\/commander$/);
});

test("le menu mobile s'ouvre et mène aux pages @mobile", async ({ page, isMobile }) => {
    test.skip(!isMobile, "menu réservé aux petits écrans");
    await page.goto("/");
    const menu = page.getByRole("dialog", { name: "Menu" });
    await expect(menu).not.toBeInViewport();

    await page.getByRole("button", { name: "Ouvrir le menu" }).click();
    await expect(menu).toBeInViewport();
    await menu.getByRole("link", { name: "Nos Miels" }).click();
    await expect(page).toHaveURL(/\/nos-miels$/);

    await page.getByRole("button", { name: "Ouvrir le menu" }).click();
    await menu.getByRole("link", { name: "Commander" }).click();
    await expect(page).toHaveURL(/\/commander$/);
});

test("le formulaire de commande est utilisable sur mobile @mobile", async ({ page, isMobile }) => {
    test.skip(!isMobile, "vérification petit écran");
    await page.goto("/commander");
    const submit = page.getByRole("button", { name: "Recevoir le lien de confirmation" });
    await submit.scrollIntoViewIfNeeded();
    await expect(submit).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
});

test("la carte Google ne se charge qu'après un clic", async ({ page }) => {
    await page.goto("/contact");
    await expect(page.locator('iframe[src*="google.com/maps"]')).toHaveCount(0);
    await page.getByRole("button", { name: "Afficher la carte" }).click();
    await expect(page.locator('iframe[src*="google.com/maps"]')).toHaveCount(1);
});

test("le pied de page mène aux pages légales", async ({ page }) => {
    await page.goto("/");
    const footer = page.getByRole("contentinfo");
    for (const [name, url] of [
        ["Retrait des commandes", /\/retrait$/],
        ["Conditions générales de vente", /\/cgv$/],
        ["Mentions légales", /\/mentions-legales$/],
    ] as const) {
        await footer.getByRole("link", { name }).click();
        await expect(page).toHaveURL(url);
        await page.goBack();
    }
});
