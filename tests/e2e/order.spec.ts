import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { sampleCustomer } from "../support/fixtures";
import { collectErrors } from "./helpers";

// Un client différent à chaque lancement : l'admin locale reste lisible.
const customer = sampleCustomer();
const customerEmail = `${customer.first.toLowerCase()}@example.fr`;

/**
 * Ouvre le formulaire comme si le visiteur l'avait affiché 10 secondes plus tôt :
 * le serveur refuse les envois en moins de 3 secondes (protection anti-robot).
 */
async function openOrderForm(page: Page, url: string) {
    await page.clock.setFixedTime(Date.now() - 10_000);
    await page.goto(url);
}

async function choosePickup(page: Page) {
    await page.getByRole("radio").first().check();
    const date = page.getByLabel("Date de retrait");
    await date.selectOption({ index: 1 });
    // Premier créneau encore libre (avec une base réelle, certains peuvent être complets).
    const slot = page.getByLabel("Créneau");
    const free = await slot.locator("option:not([disabled])").nth(1).getAttribute("value");
    await slot.selectOption(free!);
}

async function fillCustomer(page: Page) {
    await page.getByLabel("Nom et prénom").fill(customer.name);
    await page.getByLabel("E-mail").fill(customerEmail);
    await page.getByLabel("Téléphone").fill("06 12 34 56 78");
}

test.describe("commande en retrait", () => {
    test("depuis une fiche produit, le miel est présélectionné", async ({ page }) => {
        await page.goto("/nos-miels/miel-acacia");
        await page.getByRole("link", { name: "Commander", exact: true }).last().click();

        await expect(page).toHaveURL(/\/commander\?produit=miel-acacia$/);
        await expect(page.getByRole("spinbutton", { name: "Miel d'Acacia" })).toHaveValue("1");
        await expect(page.getByTestId("order-total")).toHaveText(/14,00\s€/);
    });

    test("le total suit les quantités", async ({ page }) => {
        await page.goto("/commander");
        await expect(page.getByTestId("order-total")).toHaveText(/0,00\s€/);

        await page.getByRole("button", { name: "Ajouter un pot de Miel d'Acacia" }).click();
        await page.getByRole("button", { name: "Ajouter un pot de Miel d'Acacia" }).click();
        await page.getByRole("button", { name: "Ajouter un pot de Miel de Châtaignier" }).click();
        await expect(page.getByTestId("order-total")).toHaveText(/39,00\s€/);

        await page.getByRole("button", { name: "Retirer un pot de Miel d'Acacia" }).click();
        await expect(page.getByTestId("order-total")).toHaveText(/25,00\s€/);
    });

    test("une commande complète est confirmée par le lien reçu par e-mail", async ({ page }) => {
        const errors = collectErrors(page);
        await openOrderForm(page, "/commander?produit=miel-chataignier");

        await choosePickup(page);
        await fillCustomer(page);
        await page.getByLabel("Message (facultatif)").fill("Je passerai vers 9 h.");
        await page.getByRole("checkbox").check();
        await page.getByRole("button", { name: "Recevoir le lien de confirmation" }).click();

        // Première étape : le client doit ouvrir l'e-mail (en test, le lien est affiché).
        const sent = page.getByRole("status");
        await expect(sent.getByRole("heading", { name: /confirmez votre commande/ })).toBeVisible();
        await expect(sent).toContainText(customerEmail);
        await sent.getByRole("link", { name: "ouvrir le lien de confirmation" }).click();

        // Seconde étape : la page de confirmation relit la commande depuis le lien.
        await expect(page).toHaveURL(/\/commander\/confirmer\?t=/);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("Confirmer votre commande");
        await expect(page.getByText("1 × Miel de Châtaignier")).toBeVisible();
        await expect(page.getByText("Je passerai vers 9 h.")).toBeVisible();
        const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
        expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
        await page.getByRole("button", { name: "Commander et payer au retrait" }).click();

        const confirmation = page.getByRole("status");
        await expect(confirmation.getByRole("heading", { name: /votre commande est enregistrée/ })).toBeVisible();
        await expect(confirmation).toContainText(/RA-\d{6}-[A-Z2-9]{4}/);
        await expect(confirmation).toContainText(customerEmail);

        // Rouvrir le lien n'envoie pas la commande une deuxième fois.
        await page.reload();
        await expect(page.getByRole("heading", { name: "Cette commande est déjà confirmée" })).toBeVisible();
        await expect(page.getByRole("button", { name: "Commander et payer au retrait" })).toHaveCount(0);
        expect(errors).toEqual([]);
    });

    test("une commande confirmée s'annule depuis le lien de l'e-mail", async ({ page }) => {
        await openOrderForm(page, "/commander?produit=miel-chataignier");
        await page.getByRole("radio").first().check();
        // Dernière date proposée : bien avant la limite d'annulation (24 h avant le créneau).
        const date = page.getByLabel("Date de retrait");
        const last = await date.locator("option").last().getAttribute("value");
        await date.selectOption(last!);
        const slot = page.getByLabel("Créneau");
        await slot.selectOption((await slot.locator("option:not([disabled])").nth(1).getAttribute("value"))!);
        await fillCustomer(page);
        await page.getByRole("checkbox").check();
        await page.getByRole("button", { name: "Recevoir le lien de confirmation" }).click();
        await page.getByRole("link", { name: "ouvrir le lien de confirmation" }).click();
        await page.getByRole("button", { name: "Commander et payer au retrait" }).click();
        const reference = (await page.getByRole("status").locator("strong").first().textContent())!;

        await page.getByRole("link", { name: "ouvrir le lien d'annulation" }).click();
        await expect(page).toHaveURL(/\/commander\/annuler\?t=/);
        await expect(page.getByRole("heading", { level: 2 })).toHaveText(`Commande ${reference}`);
        await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
        const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
        expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);

        await page.getByRole("button", { name: "Annuler ma commande" }).click();
        await expect(page.getByRole("heading", { name: "Votre commande est annulée" })).toBeVisible();

        // Le lien rouvert indique que la commande est annulée.
        await page.reload();
        await expect(page.getByRole("heading", { name: "Votre commande est annulée" })).toBeVisible();
        await expect(page.getByRole("button", { name: "Annuler ma commande" })).toHaveCount(0);
    });

    test("un lien d'annulation inventé est refusé", async ({ page }) => {
        await page.goto("/commander/annuler?t=lien-invente");
        await expect(page.getByRole("heading", { name: "Lien non valable" })).toBeVisible();
        await expect(page.getByRole("button", { name: "Annuler ma commande" })).toHaveCount(0);
    });

    test("un lien de confirmation modifié est refusé", async ({ page }) => {
        await page.goto("/commander/confirmer?t=lien-invente");
        await expect(page.getByRole("heading", { name: "Lien non valable" })).toBeVisible();
        await expect(page.getByRole("button", { name: "Commander et payer au retrait" })).toHaveCount(0);
        await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    });

    test("un formulaire incomplet affiche les erreurs et garde la saisie", async ({ page }) => {
        await openOrderForm(page, "/commander");
        await page.getByLabel("Nom et prénom").fill(customer.name);
        await page.getByRole("button", { name: "Recevoir le lien de confirmation" }).click();

        await expect(page.getByText(/Certaines informations sont manquantes/)).toBeVisible();
        await expect(page.getByText("Choisissez au moins un pot de miel.")).toBeVisible();
        await expect(page.getByText("Choisissez un point de retrait.")).toBeVisible();
        await expect(page.getByText("Indiquez une adresse e-mail valide.")).toBeVisible();
        await expect(page.getByText("Vous devez accepter les conditions générales de vente.")).toBeVisible();
        await expect(page.getByLabel("Nom et prénom")).toHaveValue(customer.name);
    });

    test("changer de marché réinitialise la date et le créneau", async ({ page }) => {
        await page.goto("/commander");
        const radios = page.getByRole("radio");
        test.skip((await radios.count()) < 2, "un seul point de retrait configuré");

        await choosePickup(page);
        await radios.nth(1).check();
        await expect(page.getByLabel("Date de retrait")).toHaveValue("");
        await expect(page.getByLabel("Créneau")).toHaveValue("");
    });

    test("un envoi trop rapide est refusé", async ({ page }) => {
        await page.goto("/commander?produit=miel-acacia");
        await choosePickup(page);
        await fillCustomer(page);
        await page.getByRole("checkbox").check();
        await page.getByRole("button", { name: "Recevoir le lien de confirmation" }).click();

        await expect(page.getByText(/n'a pas pu être envoyée/)).toBeVisible();
        await expect(page.getByLabel("Nom et prénom")).toHaveValue(customer.name);
    });

    test("un lien dans le message est refusé", async ({ page }) => {
        await openOrderForm(page, "/commander?produit=miel-acacia");
        await choosePickup(page);
        await fillCustomer(page);
        await page.getByLabel("Message (facultatif)").fill("Promo sur https://spam.example");
        await page.getByRole("checkbox").check();
        await page.getByRole("button", { name: "Recevoir le lien de confirmation" }).click();

        await expect(page.getByText("Votre message ne doit pas contenir de lien.")).toBeVisible();
    });

    test("l'ancienne page Livraison redirige vers le retrait", async ({ page }) => {
        await page.goto("/livraison");
        await expect(page).toHaveURL(/\/retrait$/);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("Retrait des commandes");
    });
});
