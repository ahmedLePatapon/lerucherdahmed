import { expect, test } from "@playwright/test";
import { NO_RESTRICTIONS, pickupCalendar, slotKey } from "@/lib/availability";
import { formatPickupDate, formatSlot, seedPickupPoints } from "@/lib/data/pickup";
import { SupabaseOrderStore } from "@/lib/orderStore/supabase";

/**
 * Stock, dates fermées et créneaux complets, avec un vrai Supabase local
 * (npm run test:e2e:db) : le test prépare la base, puis vérifie le formulaire.
 */
const url = process.env.SUPABASE_TEST_URL;
const secretKey = process.env.SUPABASE_TEST_SECRET_KEY;

test.describe("disponibilités lues dans la base", () => {
    test.skip(!url || !secretKey, "nécessite un Supabase local (npm run test:e2e:db)");
    test.describe.configure({ mode: "serial" });

    const store = () => SupabaseOrderStore.fromCredentials(url!, secretKey!);
    const [saturday, sunday] = seedPickupPoints;
    const firstDate = (point: typeof saturday) => pickupCalendar(point, NO_RESTRICTIONS).dates[0];

    let fullSlotReference = "";

    test.afterAll(async () => {
        const db = store();
        // La commande qui remplissait le créneau est annulée : la base locale reste propre d'un passage à l'autre.
        const [seeded] = (await db.listOrders({ pointId: sunday.id })).filter((order) => order.reference === fullSlotReference);
        if (seeded) await db.cancelOrder(seeded.id, new Date());
        await db.setStock("miel-printemps", null);
        await db.setStock("miel-colza", null);
        await db.removeClosure(saturday.id, firstDate(saturday));
        await db.setSlotCapacity(sunday.id, null);
    });

    test("le stock limite les quantités et masque les miels épuisés", async ({ page }) => {
        await store().setStock("miel-printemps", 2);
        await store().setStock("miel-colza", 0);
        await page.goto("/commander");

        await expect(page.getByRole("spinbutton", { name: "Miel de Colza" })).toHaveCount(0);
        await expect(page.getByText("Plus que 2 pots")).toBeVisible();
        const add = page.getByRole("button", { name: "Ajouter un pot de Miel de Printemps" });
        await add.click();
        await add.click();
        await expect(page.getByRole("spinbutton", { name: "Miel de Printemps" })).toHaveValue("2");
        await expect(add).toBeDisabled();
    });

    test("une date fermée n'est plus proposée", async ({ page }) => {
        const closed = firstDate(saturday);
        await store().addClosure({ pointId: saturday.id, date: closed, reason: "Congés" });
        await page.goto("/commander");

        await page.getByRole("radio", { name: new RegExp(saturday.name) }).check();
        const options = await page.getByLabel("Date de retrait").locator("option").allTextContents();
        expect(options).not.toContain(formatPickupDate(closed));
        expect(options.length).toBeGreaterThan(1);
    });

    test("un créneau complet est signalé et ne peut pas être choisi", async ({ page }) => {
        const date = firstDate(sunday);
        const slot = pickupCalendar(sunday, NO_RESTRICTIONS).slots[0];
        const db = store();
        // Le créneau peut déjà avoir des commandes (base locale, données de démo) : il reste une seule place.
        const booked = (await db.getAvailability({ from: date, to: date })).booked[slotKey(sunday.id, date, slot)] ?? 0;
        await db.setSlotCapacity(sunday.id, booked + 1);

        // Une commande confirmée occupe la dernière place du premier créneau.
        const reference = `RA-${String(Date.now()).slice(-6)}-E2E${Math.floor(Math.random() * 10)}`;
        fullSlotReference = reference;
        const tokenHash = `e2e-${Date.now()}-${Math.random()}`;
        const now = new Date();
        await db.createPendingOrder({
            order: {
                reference,
                lines: [{ slug: "miel-acacia", name: "Miel d'Acacia", weight: "500g", unitPrice: 14, quantity: 1, total: 14 }],
                total: 14,
                pickup: { point: sunday, date, slot },
                customer: { name: "Test E2E", email: "e2e@example.fr", phone: "0612345678", note: "" },
            },
            tokenHash,
            tokenExpiresAt: new Date(now.getTime() + 3_600_000),
            ipHash: "e2e",
            now,
        });
        expect((await db.confirm(tokenHash, now, booked + 1)).kind).toBe("confirmed");

        await page.goto("/commander");
        await page.getByRole("radio", { name: new RegExp(sunday.name) }).check();
        await page.getByLabel("Date de retrait").selectOption(date);
        const full = page.getByLabel("Créneau").locator("option", { hasText: formatSlot(slot) });
        await expect(full).toHaveText(`${formatSlot(slot)} (complet)`);
        await expect(full).toBeDisabled();
    });
});
