import { expect, test } from "@playwright/test";

test("le formulaire de contact garde le texte en cas d'erreur, puis confirme l'envoi", async ({ page }) => {
    // Formulaire ouvert 10 secondes plus tôt : le serveur refuse les envois trop rapides.
    await page.clock.setFixedTime(Date.now() - 10_000);
    await page.goto("/contact");
    const main = page.getByRole("main");
    await main.getByLabel("Nom").fill("Camille Martin");
    await main.getByLabel("E-mail").fill("camille");
    await main.getByLabel("Message").fill("Peut-on visiter le rucher ?");
    await main.getByRole("button", { name: "Envoyer" }).click();
    await expect(main.getByText("Indiquez une adresse e-mail valide.")).toBeVisible();
    await expect(main.getByLabel("Message")).toHaveValue("Peut-on visiter le rucher ?");

    await main.getByLabel("E-mail").fill("camille@example.fr");
    await main.getByRole("button", { name: "Envoyer" }).click();
    await expect(main.getByRole("status")).toContainText("votre message est envoyé");
});
