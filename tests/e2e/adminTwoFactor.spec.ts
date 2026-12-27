import { expect, test } from "@playwright/test";
import { createAdminUser, expectAccessible, openLoginLink, removeAuthenticators, supabaseTestSecretKey, supabaseTestUrl } from "./adminSession";
import { ADMIN_TEST_NEW_EMAIL } from "./testSecrets";
import { authenticatorCode } from "./totp";

/**
 * Un compte à part, utilisé seulement ici : les autres fichiers de tests, qui se
 * connectent en parallèle avec le compte habituel, ne ferment pas sa session.
 */
test.describe("double vérification (Google Authenticator)", () => {
    test.skip(!supabaseTestUrl || !supabaseTestSecretKey, "nécessite un Supabase local (npm run test:e2e:db)");
    test.describe.configure({ mode: "serial" });

    let secret = "";

    test("à la première connexion, on configure Google Authenticator", async ({ page }) => {
        await createAdminUser(ADMIN_TEST_NEW_EMAIL);
        await removeAuthenticators(ADMIN_TEST_NEW_EMAIL);

        await openLoginLink(page, ADMIN_TEST_NEW_EMAIL);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sécuriser l'accès");
        await page.getByRole("button", { name: "Configurer Google Authenticator" }).click();
        await expect(page.getByRole("img", { name: "QR code à scanner avec Google Authenticator" })).toBeVisible();
        await expectAccessible(page);

        // La clé affichée est celle du QR code : l'« application » en calcule le code.
        secret = (await page.getByTestId("cle-secrete").textContent())!;
        await page.getByLabel("Code à 6 chiffres").fill(authenticatorCode(secret));
        await page.getByRole("button", { name: "Activer et se connecter" }).click();
        await expect(page).toHaveURL(/\/admin$/);
    });

    test("ensuite, chaque connexion demande le code ; sans le bon, l'administration reste fermée", async ({ page }) => {
        await openLoginLink(page, ADMIN_TEST_NEW_EMAIL);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("Code de vérification");
        await expectAccessible(page);

        // Le lien seul ne suffit pas : toute page de l'administration renvoie au code.
        await page.goto("/admin/stock");
        await expect(page).toHaveURL(/\/admin\/connexion\/code$/);

        await page.getByLabel("Code à 6 chiffres").fill("12 345");
        await page.getByRole("button", { name: "Valider" }).click();
        await expect(page.getByText("Le code se compose de 6 chiffres.")).toBeVisible();

        const code = authenticatorCode(secret);
        await page.getByLabel("Code à 6 chiffres").fill(code === "000000" ? "111111" : "000000");
        await page.getByRole("button", { name: "Valider" }).click();
        await expect(page.getByText(/^Code incorrect ou expiré/)).toBeVisible();
        await page.goto("/admin");
        await expect(page).toHaveURL(/\/admin\/connexion\/code$/);

        await page.getByLabel("Code à 6 chiffres").fill(authenticatorCode(secret));
        await page.getByRole("button", { name: "Valider" }).click();
        await expect(page).toHaveURL(/\/admin$/);
        await page.goto("/admin/stock");
        await expect(page).toHaveURL(/\/admin\/stock$/);
    });
});
