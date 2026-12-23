import AxeBuilder from "@axe-core/playwright";
import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import { NO_RESTRICTIONS, pickupCalendar } from "@/lib/availability";
import { formatPickupDate, pickupPoints } from "@/lib/data/pickup";
import { SupabaseOrderStore } from "@/lib/orderStore/supabase";
import { ADMIN_TEST_EMAIL } from "./adminAccount";

const url = process.env.SUPABASE_TEST_URL;
const secretKey = process.env.SUPABASE_TEST_SECRET_KEY;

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

/** Aucune erreur d'accessibilité grave ou critique (WCAG 2.1 AA). */
async function expectAccessible(page: Page) {
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical")).toEqual([]);
}

test.describe("administration", () => {
    test.skip(!url || !secretKey, "nécessite un Supabase local (npm run test:e2e:db)");
    test.describe.configure({ mode: "serial" });

    // Marchés, dates, créneaux et miel que les autres tests n'utilisent pas.
    const [saturday, sunday] = pickupPoints;
    const SLUG = "miel-toutes-fleurs";
    const saturdayDate = pickupCalendar(saturday, NO_RESTRICTIONS).dates[1];
    const sundayDate = pickupCalendar(sunday, NO_RESTRICTIONS).dates[2];
    const lastSlot = (point: typeof saturday) => pickupCalendar(point, NO_RESTRICTIONS).slots.at(-1)!;
    const store = () => SupabaseOrderStore.fromCredentials(url!, secretKey!);
    const created: string[] = [];

    /** Commande confirmée de 2 pots de Toutes Fleurs ; renvoie sa référence. */
    async function confirmedOrder(point: typeof saturday, date: string, customer = "Client Admin") {
        const now = new Date();
        const reference = `RA-${String(Date.now()).slice(-6)}-AD${String(created.length).padStart(2, "0")}`;
        const tokenHash = `admin-e2e-${Date.now()}-${Math.random()}`;
        await store().createPendingOrder({
            order: {
                reference,
                lines: [{ slug: SLUG, name: "Miel Toutes Fleurs", weight: "500g", unitPrice: 13.5, quantity: 2, total: 27 }],
                total: 27,
                pickup: { point, date, slot: lastSlot(point) },
                customer: { name: customer, email: "admin-e2e-client@example.fr", phone: "0612345678", note: "" },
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

    test.beforeAll(async () => {
        // Le compte existe déjà si les tests ont tourné sur cette base.
        const admin = createClient(url!, secretKey!, { auth: { persistSession: false, autoRefreshToken: false } });
        const { error } = await admin.auth.admin.createUser({ email: ADMIN_TEST_EMAIL, email_confirm: true });
        if (error && !/already/i.test(error.message)) throw error;
    });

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

    /** Lien de connexion à usage unique, comme celui de l'e-mail, généré par Supabase. */
    async function loginLink() {
        const admin = createClient(url!, secretKey!, { auth: { persistSession: false, autoRefreshToken: false } });
        const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email: ADMIN_TEST_EMAIL });
        if (error || !data.properties) throw error ?? new Error("lien de connexion non généré");
        return `/admin/connexion/lien?token_hash=${data.properties.hashed_token}&type=magiclink`;
    }

    test.beforeEach(async ({ page }) => {
        await page.goto(await loginLink());
        await page.getByRole("button", { name: "Se connecter à l'administration" }).click();
        await expect(page).toHaveURL(/\/admin$/);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("Commandes");
    });

    test("un lien de connexion ne sert qu'une fois", async ({ page, context }) => {
        const link = await loginLink();
        await page.goto(link);
        await page.getByRole("button", { name: "Se connecter à l'administration" }).click();
        await expect(page).toHaveURL(/\/admin$/);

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

    test("la fiche de préparation totalise les pots par marché", async ({ page }) => {
        const first = await confirmedOrder(saturday, saturdayDate, "Alice Prépa");
        await confirmedOrder(saturday, saturdayDate, "Bruno Prépa");

        await page.goto(`/admin/preparation?date=${saturdayDate}`);
        await expectAccessible(page);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Préparation du ${formatPickupDate(saturdayDate)}`);
        const market = page.getByRole("region", { name: saturday.name });
        await expect(market.getByRole("row", { name: /Miel Toutes Fleurs 500g 4/ })).toBeVisible();
        await expect(market.getByText("Alice Prépa")).toBeVisible();
        await expect(market.getByText(first)).toBeVisible();
        await expect(page.getByRole("button", { name: "Imprimer" })).toBeVisible();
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
});
