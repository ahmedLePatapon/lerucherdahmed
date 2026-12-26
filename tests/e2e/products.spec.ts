import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { SupabaseOrderStore } from "@/lib/orderStore/supabase";
import { sampleOrder, sampleProduct } from "../support/fixtures";
import { ensureAdminUser, expectAccessible, signIn, supabaseTestSecretKey, supabaseTestUrl } from "./adminSession";

test.describe("administration du catalogue", () => {
    test.skip(!supabaseTestUrl || !supabaseTestSecretKey, "nécessite un Supabase local (npm run test:e2e:db)");
    test.describe.configure({ mode: "serial" });

    const store = () => SupabaseOrderStore.fromCredentials(supabaseTestUrl!, supabaseTestSecretKey!);

    test.beforeAll(ensureAdminUser);
    test.beforeEach(async ({ page }) => signIn(page));

    test("ajoute un miel, l'affiche sur le site, le masque puis le supprime", async ({ page }) => {
        const name = `Miel E2E ${randomUUID().slice(0, 6)}`;
        const slug = name.toLowerCase().replace(/ /g, "-");

        await page.goto("/admin/produits");
        await expectAccessible(page);
        await expect(page.getByRole("link", { name: "Modifier : Miel d'Acacia" })).toBeVisible();
        await page.getByRole("link", { name: "Ajouter un miel" }).click();
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ajouter un miel");

        // L'adresse se déduit du nom ; sans photo ni descriptions, le formulaire est refusé.
        await page.getByLabel("Nom du miel").fill(name);
        await expect(page.getByLabel("Adresse de la fiche")).toHaveValue(slug);
        await page.getByRole("button", { name: "Ajouter ce miel" }).click();
        await expect(page.getByText("Corrigez les champs signalés.")).toBeVisible();
        await expect(page.getByLabel("Photo du pot")).toHaveAttribute("aria-invalid", "true");
        await expect(page.getByText("Ajoutez une photo du pot.")).toBeVisible();
        await expectAccessible(page);

        await page.getByLabel("Prix du pot (€)").fill("9,90");
        await page.getByLabel("Description courte").fill("Un miel ajouté par les tests de bout en bout.");
        await page.getByLabel("Description détaillée").fill("Un miel ajouté par les tests de bout en bout, puis supprimé.");
        // Une vraie photo de 1024 × 1024 : le navigateur la réduit avant l'envoi.
        await page.getByLabel("Photo du pot").setInputFiles("public/images/products/miel-acacia.jpg");
        await expect(page.getByRole("button", { name: "Ajouter ce miel" })).toBeEnabled();
        await page.getByLabel("Fiche technique").fill("Origine : Charente\nPoids net : 500g");
        await page.getByLabel(/Afficher sur le site/).check();
        await page.getByRole("button", { name: "Ajouter ce miel" }).click();

        await expect(page).toHaveURL(new RegExp(`/admin/produits/${slug}\\?notice=produit-cree$`));
        await expect(page.getByRole("status")).toHaveText("Miel ajouté au catalogue.");
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);

        // La fiche publique existe, avec la photo envoyée (servie par Supabase Storage).
        await page.goto(`/nos-miels/${slug}`);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
        await expect(page.getByText("9,90 €").first()).toBeVisible();
        await page.getByRole("button", { name: "Caractéristiques" }).click();
        await expect(page.getByRole("row", { name: "Origine Charente" })).toBeVisible();
        const photo = page.getByRole("img", { name });
        await expect(photo).toHaveAttribute("src", /storage%2Fv1%2Fobject%2Fpublic%2Fproduits/);
        await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);

        // Modifié puis masqué : la fiche disparaît du site.
        await page.goto(`/admin/produits/${slug}`);
        await page.getByLabel("Prix du pot (€)").fill("10,50");
        await page.getByLabel(/Afficher sur le site/).uncheck();
        await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
        await expect(page.getByRole("status")).toHaveText("Modifications enregistrées : le site est à jour.");
        const stored = (await store().listProducts()).find((product) => product.slug === slug);
        // La photo a été réenregistrée par le navigateur : ses métadonnées (EXIF) ont disparu.
        const sent = Buffer.from(await (await fetch(stored!.image)).arrayBuffer());
        expect(sent.subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]));
        expect(sent.includes("Picasa")).toBe(false);
        expect(stored).toMatchObject({ price: 10.5, visible: false, specs: { Origine: "Charente", "Poids net": "500g" } });
        expect((await page.request.get(`/nos-miels/${slug}`)).status()).toBe(404);

        // Jamais commandé : il se supprime, avec sa photo.
        await page.getByText("Supprimer ce miel").click();
        await page.getByRole("button", { name: `Supprimer définitivement ${name}` }).click();
        await expect(page).toHaveURL(/\/admin\/produits\?notice=produit-supprime$/);
        await expect(page.getByRole("status")).toHaveText("Miel supprimé du catalogue.");
        await expect(page.getByRole("link", { name: `Modifier : ${name}` })).toHaveCount(0);
        expect((await fetch(stored!.image)).ok).toBe(false);
    });

    test("un miel déjà commandé ne se supprime pas", async ({ page }) => {
        const product = sampleProduct({ name: "Miel commandé E2E" });
        await store().createProduct(product);
        const { order, tokenHash, ipHash } = sampleOrder({ slugs: [product.slug, `autre-${randomUUID()}`] });
        await store().createPendingOrder({ order, tokenHash, ipHash, tokenExpiresAt: new Date(Date.now() + 3_600_000), now: new Date() });

        await page.goto(`/admin/produits/${product.slug}`);
        await page.getByText("Supprimer ce miel").click();
        await page.getByRole("button", { name: `Supprimer définitivement ${product.name}` }).click();
        await expect(page.getByText(/Ce miel figure dans des commandes/)).toBeVisible();
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(product.name);
    });
});
