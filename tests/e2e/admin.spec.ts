import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { NO_RESTRICTIONS, pickupCalendar } from "@/lib/availability";
import { formatPickupDate, seedPickupPoints } from "@/lib/data/pickup";
import { addDays } from "@/lib/parisTime";
import { SupabaseOrderStore } from "@/lib/orderStore/supabase";
import { sampleCustomer, sampleOrder } from "../support/fixtures";
import {
    ensureAdminUser,
    expectAccessible,
    loginLink,
    signIn,
    supabaseTestSecretKey as secretKey,
    supabaseTestUrl as url,
} from "./adminSession";

test.describe("administration sans session", () => {
    test("renvoie vers la connexion, sans indexation", async ({ page }) => {
        const response = await page.goto("/admin/stock");
        await expect(page).toHaveURL(/\/admin\/connexion$/);
        expect(response?.headers()["x-robots-tag"]).toBe("noindex, nofollow");
        await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("Administration");
    });

    test("robots.txt exclut l'administration", async ({ request }) => {
        expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /admin");
    });
});

test.describe("administration", () => {
    test.skip(!url || !secretKey, "nécessite un Supabase local (npm run test:e2e:db)");
    test.describe.configure({ mode: "serial" });

    // Marchés, dates, créneaux et miel que les autres tests n'utilisent pas.
    const [saturday, sunday] = seedPickupPoints;
    const SLUG = "miel-toutes-fleurs";
    const saturdayDate = pickupCalendar(saturday, NO_RESTRICTIONS).dates[1];
    const sundayDate = pickupCalendar(sunday, NO_RESTRICTIONS).dates[2];
    const lastSlot = (point: typeof saturday) => pickupCalendar(point, NO_RESTRICTIONS).slots.at(-1)!;
    const store = () => SupabaseOrderStore.fromCredentials(url!, secretKey!);
    const created: string[] = [];

    /** Commande confirmée de 2 pots de Toutes Fleurs ; renvoie sa référence. */
    async function confirmedOrder(point: typeof saturday, date: string, customer = sampleCustomer().name, email = "admin-e2e-client@example.fr") {
        const now = new Date();
        const reference = `RA-${String(Date.now()).slice(-6)}-AD${String(created.length).padStart(2, "0")}`;
        const tokenHash = `admin-e2e-${Date.now()}-${Math.random()}`;
        await store().createPendingOrder({
            order: {
                reference,
                lines: [{ slug: SLUG, name: "Miel Toutes Fleurs", weight: "500g", unitPrice: 13.5, quantity: 2, total: 27 }],
                total: 27,
                pickup: { point, date, slot: lastSlot(point) },
                customer: { name: customer, email, phone: "0612345678", note: "" },
            },
            tokenHash,
            tokenExpiresAt: new Date(now.getTime() + 3_600_000),
            ipHash: "admin-e2e",
            now,
        });
        expect((await store().confirm(tokenHash, now, 100)).kind).toBe("confirmed");
        created.push(reference);
        return reference;
    }

    test.beforeAll(ensureAdminUser);

    test.afterAll(async () => {
        const db = store();
        const orders = await db.listOrders({ statuses: ["confirmee", "retiree", "non_retiree"] });
        for (const order of orders.filter((candidate) => created.includes(candidate.reference))) {
            if (order.status !== "confirmee") await db.setPickupStatus(order.id, "confirmee", new Date());
            await db.cancelOrder(order.id, new Date());
        }
        await db.setStock(SLUG, null);
        await db.removeClosure(sunday.id, sundayDate);
        await db.setSlotCapacity(saturday.id, null);
    });

    test.beforeEach(async ({ page }) => signIn(page));

    test("un lien de connexion ne sert qu'une fois", async ({ page, context }) => {
        const link = await loginLink();
        await page.goto(link);
        await page.getByRole("button", { name: "Se connecter à l'administration" }).click();
        await expect(page).toHaveURL(/\/admin\/connexion\/code$/);

        await context.clearCookies();
        await page.goto(link);
        await page.getByRole("button", { name: "Se connecter à l'administration" }).click();
        await expect(page).toHaveURL(/\/admin\/connexion\?erreur=lien$/);
        await expect(page.getByText("Ce lien de connexion n'est plus valable")).toBeVisible();
    });

    test("se déconnecter ferme l'accès", async ({ page }) => {
        await page.getByRole("button", { name: "Se déconnecter" }).click();
        await expect(page).toHaveURL(/\/admin\/connexion$/);
        await page.goto("/admin");
        await expect(page).toHaveURL(/\/admin\/connexion$/);
    });

    test("suit le retrait puis annule une commande, qui rend ses pots au stock", async ({ page }) => {
        await store().setStock(SLUG, 10);
        const reference = await confirmedOrder(saturday, saturdayDate);
        expect((await store().getAvailability({ from: saturdayDate, to: saturdayDate })).stock[SLUG]).toBe(8);

        await page.goto(`/admin?marche=${saturday.id}&du=${saturdayDate}&au=${saturdayDate}`);
        await expectAccessible(page);
        const card = page.getByRole("article", { name: `Commande ${reference}` });
        await expect(card).toContainText("2 × Miel Toutes Fleurs (500g)");
        await expect(card).toContainText("À retirer");

        await card.getByRole("button", { name: `Retirée : commande ${reference}`, exact: true }).click();
        await expect(page.getByRole("status")).toHaveText("Statut mis à jour.");
        // Le filtre « À retirer » est gardé : la commande retirée n'y figure plus.
        await expect(page).toHaveURL(new RegExp(`du=${saturdayDate}`));
        await expect(card).toHaveCount(0);

        await page.goto(`/admin?statut=toutes&marche=${saturday.id}&du=${saturdayDate}&au=${saturdayDate}`);
        await expect(card).toContainText("Retirée");
        await card.getByRole("button", { name: `Remettre « à retirer » : commande ${reference}` }).click();
        await expect(card).toContainText("À retirer");

        await card.getByText("Annuler…").click();
        await card.getByRole("button", { name: `Confirmer l'annulation de la commande ${reference}` }).click();
        await expect(page.getByRole("status")).toContainText("Commande annulée et client prévenu par e-mail");
        await expect(card).toContainText("Annulée");
        expect((await store().getAvailability({ from: saturdayDate, to: saturdayDate })).stock[SLUG]).toBe(10);
    });

    test("la fiche de préparation sert à préparer les sacs puis à noter les retraits", async ({ page }) => {
        // Pots déjà commandés ce jour-là (la base locale peut contenir d'autres commandes).
        const already = (await store().listOrders({ pointId: saturday.id, from: saturdayDate, to: saturdayDate, statuses: ["confirmee", "retiree", "non_retiree"] }))
            .flatMap((order) => order.lines)
            .filter((line) => line.slug === SLUG)
            .reduce((sum, line) => sum + line.quantity, 0);
        const first = await confirmedOrder(saturday, saturdayDate, "Alice Prépa");
        await confirmedOrder(saturday, saturdayDate, "Bruno Prépa");

        await page.goto(`/admin/preparation?date=${saturdayDate}`);
        await expectAccessible(page);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Préparation du ${formatPickupDate(saturdayDate)}`);
        await expect(page.getByRole("link", { name: "Préparation", exact: true })).toHaveAttribute("aria-current", "page");
        const market = page.getByRole("region", { name: saturday.name });

        // 1. Les pots à sortir : 2 commandes de 2 pots en plus ; la case reste cochée après rechargement.
        const jars = market.getByRole("checkbox", { name: `Miel Toutes Fleurs (500g) : ${already + 4} pots` });
        await jars.check();
        const alice = market.getByRole("article", { name: "Commande de Alice Prépa" });
        await expect(alice).toContainText("2 ×");
        await expect(alice).toContainText(first);
        await expect(alice.getByRole("link", { name: "0612345678" })).toHaveAttribute("href", "tel:0612345678");
        await alice.getByRole("checkbox", { name: "Sac prêt" }).check();
        await page.reload();
        await expect(jars).toBeChecked();
        await expect(alice.getByRole("checkbox", { name: "Sac prêt" })).toBeChecked();

        // Au marché : on retrouve le client, puis on note le retrait sans quitter la page.
        await page.getByRole("searchbox", { name: "Chercher un client" }).fill("alice");
        await expect(market.getByRole("article")).toHaveCount(1);
        await alice.getByRole("button", { name: "Marquer retirée : Alice Prépa" }).click();
        await expect(alice).toContainText("Retirée");
        await expect.poll(async () => (await store().listOrders({ pointId: saturday.id, from: saturdayDate, to: saturdayDate })).find((o) => o.reference === first)?.status).toBe("retiree");
        await expect(page.getByRole("searchbox", { name: "Chercher un client" })).toHaveValue("alice");

        await alice.getByRole("button", { name: "Remettre « à retirer » : Alice Prépa" }).click();
        await expect(alice.getByRole("button", { name: "Marquer retirée : Alice Prépa" })).toBeVisible();
        await page.getByRole("searchbox", { name: "Chercher un client" }).fill("");
        await market.getByRole("button", { name: "Pas venu : Bruno Prépa" }).click();
        await expect(market.getByRole("article", { name: "Commande de Bruno Prépa" })).toContainText("Non retirée");
        await expectAccessible(page);
    });

    test("les tickets à glisser dans les sacs reprennent chaque commande à retirer", async ({ page }) => {
        // Après le test précédent : Alice est à retirer, Bruno n'est pas venu.
        await page.goto(`/admin/preparation?date=${saturdayDate}`);
        // « Sac prêt » coché sur la fiche : les cases de son ticket le sont aussi.
        await page.getByRole("article", { name: "Commande de Alice Prépa" }).getByRole("checkbox", { name: "Sac prêt" }).check();
        await page.getByRole("link", { name: "Tickets à mettre dans les sacs" }).click();
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Tickets du ${formatPickupDate(saturdayDate)}`);
        await expectAccessible(page);

        const market = page.getByRole("region", { name: saturday.name });
        const alice = market.getByRole("article", { name: "Ticket de Alice Prépa" });
        await expect(alice).toContainText(/RA-\d{6}-AD\d{2}/);
        await expect(alice).toContainText("2 × Miel Toutes Fleurs (500g)");
        const line = alice.getByRole("checkbox", { name: "2 × Miel Toutes Fleurs (500g)" });
        await expect(line).toBeChecked();
        // On peut toujours décocher (ou cocher) une case à la main avant d'imprimer.
        await line.uncheck();
        await expect(line).not.toBeChecked();
        await expect(alice).toContainText("À régler : 27,00 €");
        await expect(market.getByRole("article", { name: "Ticket de Bruno Prépa" })).toHaveCount(0);
        await expect(page.getByRole("button", { name: "Imprimer les tickets" })).toBeVisible();
    });

    test("la fidélité du client s'affiche et une remise change le montant à encaisser", async ({ page }) => {
        const name = `${sampleCustomer().name} Fidèle`;
        const email = `fidele-${Date.now()}@example.fr`;
        // Deux commandes déjà retirées les samedis précédents, puis celle à préparer.
        for (const weeksBefore of [4, 3]) {
            const reference = await confirmedOrder(saturday, addDays(saturdayDate, -7 * weeksBefore), name, email);
            const [past] = (await store().listOrders({ pointId: saturday.id, statuses: ["confirmee"] })).filter((o) => o.reference === reference);
            expect(await store().setPickupStatus(past.id, "retiree", new Date())).toBe(true);
        }
        const reference = await confirmedOrder(saturday, saturdayDate, name, email);

        await page.goto(`/admin/preparation?date=${saturdayDate}`);
        const card = page.getByRole("article", { name: `Commande de ${name}` });
        await expect(card).toContainText("2 commandes déjà retirées");
        await card.getByText("Faire une remise").click();
        await card.getByRole("spinbutton", { name: `Remise en pourcentage : ${name}` }).fill("10");
        await card.getByRole("button", { name: "Appliquer" }).click();
        await expect(card).toContainText("24,30 €");
        await expect(card).toContainText("Remise de 10 %");
        await expectAccessible(page);
        await expect
            .poll(async () => (await store().listOrders({ pointId: saturday.id, from: saturdayDate, to: saturdayDate })).find((o) => o.reference === reference)?.discountPercent)
            .toBe(10);

        // Le ticket reprend la fidélité et le montant remisé.
        await page.goto(`/admin/preparation/tickets?date=${saturdayDate}`);
        const ticket = page.getByRole("article", { name: `Ticket de ${name}` });
        await expect(ticket).toContainText("2 commandes déjà retirées");
        await expect(ticket).toContainText("À régler : 24,30 €");

        // La page Clients le retrouve, avec ses commandes.
        await page.getByRole("link", { name: "Clients", exact: true }).click();
        await page.getByLabel("Chercher un client").fill(email);
        await page.getByRole("button", { name: "Afficher" }).click();
        const customer = page.getByRole("article", { name: `Client ${name}` });
        await expect(customer).toContainText("2 commandes déjà retirées");
        await expect(customer).toContainText("54,00 €");
        await expectAccessible(page);
        await customer.getByRole("link", { name: `Voir ses commandes : ${name}` }).click();
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
        await expect(page.getByRole("article")).toHaveCount(3);
        await expect(page.getByRole("article", { name: `Commande ${reference}` })).toContainText("remise 10 %");
        await expectAccessible(page);
    });

    test("le stock modifié est appliqué au site", async ({ page }) => {
        await page.goto("/admin/stock");
        await expectAccessible(page);
        await page.getByRole("spinbutton", { name: "Pots disponibles : Miel Toutes Fleurs" }).fill("3");
        await page.getByRole("button", { name: "Enregistrer le stock : Miel Toutes Fleurs" }).click();
        await expect(page.getByRole("status")).toHaveText("Stock enregistré.");
        await expect(page.getByText("3 pots disponibles.")).toBeVisible();

        await page.goto("/commander");
        await expect(page.getByText("Plus que 3 pots")).toBeVisible();

        await page.goto("/admin/stock");
        await page.getByRole("spinbutton", { name: "Pots disponibles : Miel Toutes Fleurs" }).fill("");
        await page.getByRole("button", { name: "Enregistrer le stock : Miel Toutes Fleurs" }).click();
        await expect(page.getByRole("status")).toHaveText("Stock enregistré.");
        await expect(page.getByRole("spinbutton", { name: "Pots disponibles : Miel Toutes Fleurs" })).toHaveValue("");
    });

    test("fermer une date avec des commandes demande confirmation", async ({ page }) => {
        const reference = await confirmedOrder(sunday, sundayDate);
        await page.goto("/admin/marches");
        await expectAccessible(page);
        const market = page.getByRole("region", { name: sunday.name });

        await market.getByRole("combobox", { name: `Date à fermer : ${sunday.name}` }).selectOption(sundayDate);
        await market.getByLabel("Motif (facultatif)").fill("Congés");
        await market.getByRole("button", { name: "Fermer cette date" }).click();
        await expect(market.getByRole("alert")).toContainText(reference);

        await market.getByRole("button", { name: "Fermer cette date" }).click();
        await expect(market.getByRole("status")).toContainText("n'est plus proposée");
        await expect(market.getByRole("listitem").filter({ hasText: "Congés" })).toContainText(formatPickupDate(sundayDate));

        await page.goto("/commander");
        await page.getByRole("radio", { name: new RegExp(sunday.name) }).check();
        expect(await page.getByLabel("Date de retrait").locator("option").allTextContents()).not.toContain(
            formatPickupDate(sundayDate)
        );

        await page.goto("/admin/marches");
        await page.getByRole("button", { name: `Rouvrir le ${formatPickupDate(sundayDate)} : ${sunday.name}` }).click();
        await expect(page.getByRole("status")).toContainText("Date rouverte");
    });

    test("règle le nombre de commandes par créneau", async ({ page }) => {
        await page.goto("/admin/marches");
        const capacity = page.getByRole("spinbutton", { name: `Commandes maximum par créneau : ${saturday.name}` });
        await capacity.fill("2");
        await page.getByRole("button", { name: `Enregistrer la capacité : ${saturday.name}` }).click();
        await expect(page.getByRole("status")).toHaveText("Capacité enregistrée.");
        await expect(capacity).toHaveValue("2");
        expect((await store().getAvailability({ from: saturdayDate, to: saturdayDate })).capacity[saturday.id]).toBe(2);
    });

    test("vérifie une rétractation et la marque remboursée", async ({ page }) => {
        const now = new Date();
        const { order, tokenHash, ipHash } = sampleOrder({ date: now.toISOString().slice(0, 10) });
        await store().createPendingOrder({ order, tokenHash, ipHash, now, tokenExpiresAt: new Date(now.getTime() + 3_600_000) });
        const confirmed = await store().confirm(tokenHash, now, 10);
        if (confirmed.kind !== "confirmed") throw new Error(`commande non confirmée : ${confirmed.kind}`);
        await store().setPickupStatus(confirmed.order.id, "retiree", now);
        const unknown = `INCONNUE-${randomUUID().slice(0, 8)}`;
        await store().createWithdrawal({ name: order.customer.name, email: order.customer.email, reference: order.reference, ipHash, now });
        await store().createWithdrawal({ name: "Client Inconnu", email: "inconnu@example.fr", reference: unknown, ipHash, now });

        await signIn(page);
        await page.getByRole("link", { name: "Rétractations" }).click();
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("Rétractations");
        await expect(page.getByRole("article", { name: unknown })).toContainText("Référence inconnue");

        const card = page.getByRole("article", { name: order.reference });
        await expect(card).toContainText("Dans le délai");
        await expect(card).toContainText("À rembourser avant le");
        await expectAccessible(page);
        await card.getByRole("button", { name: "Remboursée" }).click();
        await expect(page.getByRole("status")).toHaveText("Rétractation marquée comme réglée.");
        await expect(card).toContainText("Remboursée le");
    });

    test("la carte de visite se montre et se partage depuis l'administration", async ({ page, context }) => {
        await context.grantPermissions(["clipboard-read", "clipboard-write"]);
        await page.goto("/admin");
        await page.getByRole("navigation", { name: "Administration" }).getByRole("link", { name: "Carte de visite" }).click();
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("Carte de visite");
        await expect(page.getByRole("img", { name: "QR code de la carte de visite" })).toBeVisible();
        await expect(page.getByRole("button", { name: "Partager" })).toBeVisible();

        await page.getByRole("button", { name: "Copier le lien" }).click();
        await expect(page.getByRole("status")).toContainText("Lien copié");
        expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("https://lerucherdahmed.fr/carte");
        await expectAccessible(page);
    });
});
