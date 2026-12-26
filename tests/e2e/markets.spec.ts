import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { SupabaseOrderStore } from "@/lib/orderStore/supabase";
import { sampleOrder, samplePickupPoint } from "../support/fixtures";
import { ensureAdminUser, expectAccessible, signIn, supabaseTestSecretKey, supabaseTestUrl } from "./adminSession";

test.describe("administration des marchés", () => {
    test.skip(!supabaseTestUrl || !supabaseTestSecretKey, "nécessite un Supabase local (npm run test:e2e:db)");
    test.describe.configure({ mode: "serial" });

    const store = () => SupabaseOrderStore.fromCredentials(supabaseTestUrl!, supabaseTestSecretKey!);

    test.beforeAll(ensureAdminUser);
    test.beforeEach(async ({ page }) => signIn(page));

    test("ajoute un marché, le propose aux clients, le masque puis le supprime", async ({ page }) => {
        const name = `Marché E2E ${randomUUID().slice(0, 6)}`;
        const id = name.toLowerCase().replace("é", "e").replace(/ /g, "-");

        await page.goto("/admin/marches");
        await expectAccessible(page);
        await page.getByRole("link", { name: "Ajouter un marché" }).click();
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ajouter un marché");

        // Horaires impossibles : refusés.
        await page.getByLabel("Nom").fill(name);
        await expect(page.getByLabel("Identifiant")).toHaveValue(id);
        await page.getByLabel("Adresse", { exact: true }).fill("Place du Marché, 16000 Angoulême");
        await page.getByLabel("Jour du marché").selectOption({ label: "Mercredi" });
        await page.getByLabel("Début").fill("18:00");
        await page.getByLabel("Fin").fill("17:00");
        await page.getByRole("button", { name: "Ajouter ce marché" }).click();
        await expect(page.getByText("L'heure de fin doit être après l'heure de début.")).toBeVisible();
        await expectAccessible(page);

        await page.getByLabel("Début").fill("16:00");
        await page.getByLabel("Fin").fill("19:00");
        await page.getByLabel("Durée d'un créneau de retrait").selectOption("20");
        await page.getByRole("button", { name: "Ajouter ce marché" }).click();
        await expect(page).toHaveURL(new RegExp(`/admin/marches/${id}\\?notice=marche-cree$`));
        await expect(page.getByRole("status")).toHaveText("Marché ajouté.");

        // Masqué par défaut : pas encore proposé aux clients.
        await page.goto("/retrait");
        await expect(page.getByRole("heading", { name })).toHaveCount(0);
        await page.goto("/admin/marches");
        await expect(page.getByRole("region", { name })).toContainText("Masqué");

        await page.getByRole("link", { name: `Modifier : ${name}` }).click();
        await page.getByLabel(/Proposer aux clients/).check();
        await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
        await expect(page.getByRole("status")).toHaveText("Modifications enregistrées : le site est à jour.");

        await page.goto("/retrait");
        await expect(page.getByRole("heading", { name })).toBeVisible();
        await expect(page.getByText("Mercredi, de 16 h à 19 h").first()).toBeVisible();
        await page.goto("/commander");
        await expect(page.getByRole("radio", { name: new RegExp(name) })).toBeVisible();

        // Masqué : plus proposé.
        await page.goto(`/admin/marches/${id}`);
        await page.getByLabel(/Proposer aux clients/).uncheck();
        await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
        await expect(page.getByRole("status")).toHaveText("Modifications enregistrées : le site est à jour.");
        await page.goto("/commander");
        await expect(page.getByRole("radio", { name: new RegExp(name) })).toHaveCount(0);

        // Jamais commandé : il se supprime.
        await page.goto(`/admin/marches/${id}`);
        await page.getByText("Supprimer ce marché").click();
        await page.getByRole("button", { name: `Supprimer définitivement ${name}` }).click();
        await expect(page).toHaveURL(/\/admin\/marches\?notice=marche-supprime$/);
        await expect(page.getByRole("status")).toHaveText("Marché supprimé.");
        expect((await store().listPickupPoints()).some((point) => point.id === id)).toBe(false);
    });

    test("un marché qui a des commandes ne se supprime pas", async ({ page }) => {
        const point = samplePickupPoint({ name: "Marché commandé E2E" });
        await store().createPickupPoint(point);
        const { order, tokenHash, ipHash } = sampleOrder({ pointId: point.id });
        await store().createPendingOrder({ order, tokenHash, ipHash, tokenExpiresAt: new Date(Date.now() + 3_600_000), now: new Date() });

        await page.goto(`/admin/marches/${point.id}`);
        await page.getByText("Supprimer ce marché").click();
        await page.getByRole("button", { name: `Supprimer définitivement ${point.name}` }).click();
        await expect(page.getByText(/Ce marché a déjà des commandes/)).toBeVisible();
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(point.name);
    });
});
