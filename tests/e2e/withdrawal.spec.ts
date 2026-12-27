import { expect, test } from "@playwright/test";
import { expectAccessible } from "./adminSession";

test("un client se rétracte en ligne, depuis le pied de page", async ({ page }) => {
    // Formulaire ouvert 10 secondes plus tôt : le serveur refuse les envois trop rapides.
    await page.clock.setFixedTime(Date.now() - 10_000);
    await page.goto("/");
    await page.getByRole("contentinfo").getByRole("link", { name: "Renoncer au contrat ici" }).click();
    await expect(page).toHaveURL(/\/retractation$/);

    await page.getByRole("button", { name: "Continuer" }).click();
    await expect(page.getByText("Indiquez une adresse e-mail valide.")).toBeVisible();

    await page.getByLabel("Nom et prénom").fill("Camille Martin");
    await page.getByLabel("Référence de la commande").fill("RA-000000-ZZZZ");
    await page.getByLabel(/^E-mail/).fill("camille@example.fr");
    await page.getByRole("button", { name: "Continuer" }).click();

    await expect(page.getByRole("heading", { name: "Vérifiez votre déclaration" })).toBeFocused();
    await expectAccessible(page);
    await page.getByRole("button", { name: "Modifier" }).click();
    await expect(page.getByLabel("Référence de la commande")).toHaveValue("RA-000000-ZZZZ");
    await page.getByRole("button", { name: "Continuer" }).click();
    await page.getByRole("button", { name: "Confirmer la rétractation" }).click();

    await expect(page.getByRole("heading", { name: "Votre rétractation est enregistrée" })).toBeVisible();
    await expect(page.getByText(/Déclaration reçue le .+ à \d\d:\d\d/)).toBeVisible();
    await expect(page.getByText("Un accusé de réception vous a été envoyé")).toBeVisible();
});

test("le lien de l'e-mail remplit la référence", async ({ page }) => {
    await page.goto("/retractation?commande=RA-261227-ABCD");
    await expect(page.getByLabel("Référence de la commande")).toHaveValue("RA-261227-ABCD");
});
