import { expect, test } from "@playwright/test";
import { seedPickupPoints } from "@/lib/data/pickup";
import { SupabaseOrderStore } from "@/lib/orderStore/supabase";
import { addDays, parisToday } from "@/lib/parisTime";
import {
    adminClient,
    ensureAdminUser,
    expectAccessible,
    signIn,
    supabaseTestSecretKey as secretKey,
    supabaseTestUrl as url,
} from "./adminSession";

test("un lien d'avis inventé est refusé", async ({ page }) => {
    await page.goto("/avis?t=lien-invente");
    await expect(page.getByRole("heading", { name: "Lien non valable" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Envoyer mon avis" })).toHaveCount(0);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test.describe("avis des clients", () => {
    test.skip(!url || !secretKey, "nécessite un Supabase local (npm run test:e2e:db)");

    const reference = `RA-${String(Date.now()).slice(-6)}-AVIS`;
    const comment = `Doux et parfumé (${reference}).`;
    // Une date passée, que les autres tests n'utilisent pas.
    const date = addDays(parisToday(), -20);

    test.beforeAll(ensureAdminUser);
    test.afterAll(async () => {
        // Les avis de la commande partent avec elle.
        await adminClient().from("orders").delete().eq("reference", reference);
    });

    test("se demandent sur une commande retirée, puis s'affichent une fois publiés", async ({ page }) => {
        const store = SupabaseOrderStore.fromCredentials(url!, secretKey!);
        const now = new Date();
        await store.createPendingOrder({
            order: {
                reference,
                lines: [
                    { slug: "miel-acacia", name: "Miel d'Acacia", weight: "500g", unitPrice: 14, quantity: 1, total: 14 },
                    { slug: "miel-chataignier", name: "Miel de Châtaignier", weight: "500g", unitPrice: 11, quantity: 1, total: 11 },
                ],
                total: 25,
                pickup: { point: seedPickupPoints[0], date, slot: "09:00-09:30" },
                customer: { name: "Camille Avis", email: "avis-e2e@example.fr", phone: "0612345678", note: "" },
            },
            tokenHash: reference,
            tokenExpiresAt: new Date(now.getTime() + 3_600_000),
            ipHash: "avis-e2e",
            now,
        });
        // Directement en base : le stock et les créneaux des autres tests ne bougent pas.
        await adminClient().from("orders").update({ status: "confirmee" }).eq("reference", reference);

        await signIn(page);
        const orders = `/admin?statut=toutes&du=${date}&au=${date}`;
        await page.goto(orders);
        const card = page.getByRole("article", { name: `Commande ${reference}` });
        const ask = card.getByRole("button", { name: `Demander un avis : commande ${reference}` });
        await expect(ask).toHaveCount(0);
        await card.getByRole("button", { name: `Retirée : commande ${reference}`, exact: true }).click();
        await ask.click();
        await expect(card).toContainText("Demande d'avis envoyée");
        const link = (await card.getByRole("link", { name: "ouvrir le lien d'avis" }).getAttribute("href"))!;
        await page.goto(orders);
        await expect(card).toContainText("Demande d'avis envoyée");
        await expect(ask).toHaveCount(0);

        // Le client : une erreur garde sa saisie, puis l'avis part.
        await page.goto(link);
        await expectAccessible(page);
        const acacia = page.getByRole("region", { name: "Miel d'Acacia" });
        await acacia.getByLabel("Votre commentaire (facultatif)").fill(comment);
        await page.getByRole("button", { name: "Envoyer mon avis" }).click();
        await expect(acacia).toContainText("Choisissez une note de 1 à 5 étoiles.");
        await expect(acacia.getByLabel("Votre commentaire (facultatif)")).toHaveValue(comment);
        await acacia.getByRole("radio", { name: "4 sur 5" }).check({ force: true });
        await expect(page.getByLabel("Nom affiché avec votre avis")).toHaveValue("Camille A.");
        await page.getByRole("button", { name: "Envoyer mon avis" }).click();
        await expect(page.getByRole("heading", { name: "Merci pour votre avis !" })).toBeVisible();
        // Le lien rouvert ne propose plus que l'autre miel.
        await page.goto(link);
        await expect(page.getByRole("region", { name: "Miel de Châtaignier" })).toBeVisible();
        await expect(acacia).toHaveCount(0);

        // Rien n'est public avant la validation.
        await page.goto("/nos-miels/miel-acacia");
        await expect(page.getByText(comment)).toHaveCount(0);

        await page.goto("/admin/avis");
        await expectAccessible(page);
        const review = page.getByRole("article", { name: new RegExp(reference) });
        await expect(review).toContainText(comment);
        await review.getByRole("button", { name: /^Publier/ }).click();
        await expect(page.getByRole("status")).toHaveText("Avis publié sur la fiche du miel.");

        await page.goto("/nos-miels/miel-acacia");
        await expect(page.getByText(comment)).toBeVisible();
        await expect(page.getByText("Client vérifié").first()).toBeVisible();
        await expect(page.locator("body")).not.toContainText("avis-e2e@example.fr");
        await expectAccessible(page);

        // Retiré du site, avec un motif.
        await page.goto("/admin/avis?statut=publies");
        await review.getByText("Retirer du site…").click();
        await review.getByLabel("son auteur a demandé son retrait").check();
        await review.getByRole("button", { name: /^Confirmer le refus/ }).click();
        await expect(page.getByRole("status")).toHaveText("Avis refusé et client prévenu du motif par e-mail.");
        await page.goto("/nos-miels/miel-acacia");
        await expect(page.getByText(comment)).toHaveCount(0);
    });
});
