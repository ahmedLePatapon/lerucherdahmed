/**
 * Données de démonstration pour la base Supabase LOCALE : des miels, des marchés et
 * des commandes de clients variés, pour voir l'admin et le site comme en vrai.
 *
 *   npm run db:demo              ajoute les données de démo
 *   npm run db:demo -- --supprimer   les retire (le reste de la base n'est pas touché)
 *
 * Tout ce qui est créé est reconnaissable : miels « demo-… », marchés « demo-… »,
 * clients en « @demo.exemple.fr ». Les vrais miels, marchés et commandes ne sont
 * jamais modifiés.
 */
import { createHash, randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { NO_RESTRICTIONS, pickupCalendar } from "@/lib/availability";
import { pickupSettings, type StoredPickupPoint } from "@/lib/data/pickup";
import type { CatalogProduct } from "@/lib/data/products";
import type { Order } from "@/lib/orders";
import { SupabaseOrderStore } from "@/lib/orderStore/supabase";
import type { PickupStatus } from "@/lib/orderStore/types";
import { addDays, parisToday } from "@/lib/parisTime";

const url = process.env.SUPABASE_TEST_URL;
const secretKey = process.env.SUPABASE_TEST_SECRET_KEY;
const DEMO_EMAIL_DOMAIN = "demo.exemple.fr";

if (!url || !secretKey) {
    console.error("Supabase local introuvable : lancez `npm run db:start`, puis `npm run db:demo`.");
    process.exit(1);
}
// Garde-fou : jamais sur la base en ligne.
if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/?$/.test(url)) {
    console.error(`Refusé : ${url} n'est pas la base locale.`);
    process.exit(1);
}

const store = SupabaseOrderStore.fromCredentials(url, secretKey);
const db = createClient(url, secretKey, { auth: { persistSession: false } });

const DEMO_PRODUCTS: CatalogProduct[] = [
    {
        slug: "demo-miel-de-tilleul",
        name: "Miel de Tilleul (démo)",
        price: 12.5,
        weight: "500g",
        shortDescription: "Frais et mentholé, récolté en juin.",
        description: "Miel de démonstration : un tilleul clair au parfum frais, idéal dans une tisane.",
        image: "/images/products/miel-printemps.jpg",
        badge: "nouveau",
        season: "été",
        taste: "moyen",
        featured: false,
        visible: true,
        position: 900,
    },
    {
        slug: "demo-miel-de-sarrasin",
        name: "Miel de Sarrasin (démo)",
        price: 13,
        weight: "250g",
        shortDescription: "Très corsé, notes maltées.",
        description: "Miel de démonstration : sombre et puissant, pour les amateurs de goûts francs.",
        image: "/images/products/miel-chataignier.jpg",
        badge: "intense",
        season: "été",
        taste: "intense",
        featured: false,
        visible: true,
        position: 910,
    },
    {
        slug: "demo-miel-de-bruyere",
        name: "Miel de Bruyère (démo, masqué)",
        price: 14,
        weight: "500g",
        shortDescription: "Crémeux et boisé.",
        description: "Miel de démonstration masqué : il n'apparaît que dans l'admin.",
        image: "/images/products/miel-colza.jpg",
        season: "automne",
        taste: "intense",
        featured: false,
        visible: false,
        position: 920,
    },
];

const DEMO_POINTS: StoredPickupPoint[] = [
    {
        id: "demo-marche-de-jarnac",
        name: "Marché de Jarnac (démo)",
        address: "Place du Château, 16200 Jarnac",
        weekday: 3,
        opens: "08:00",
        closes: "12:00",
        slotMinutes: 30,
        details: "Marché de démonstration, près de la halle.",
        visible: true,
        position: 900,
    },
    {
        id: "demo-ferme-retrait-du-soir",
        name: "Retrait à la ferme (démo, masqué)",
        address: "Le Bourg, 16330 Vouharte",
        weekday: 5,
        opens: "17:00",
        closes: "19:00",
        slotMinutes: 20,
        details: "Point de retrait de démonstration masqué.",
        visible: false,
        position: 910,
    },
];

const FIRST_NAMES = [
    "Lucas", "Chloé", "Hugo", "Léa", "Nathan", "Manon", "Louis", "Inès", "Gabriel", "Jade", "Arthur", "Zoé",
    "Jules", "Sarah", "Mathis", "Emma", "Yanis", "Lina", "Paul", "Nicole", "Bernard", "Fatima", "Jean-Pierre",
    "Monique", "Karim", "Sylvie", "Thierry", "Aïcha", "Michel", "Océane",
];
const LAST_NAMES = [
    "Bernard", "Dubois", "Thomas", "Robert", "Richard", "Petit", "Durand", "Leroy", "Moreau", "Simon", "Laurent",
    "Lefèvre", "Michel", "Garcia", "David", "Bertrand", "Roux", "Vincent", "Fournier", "Girard", "Bonnet", "Benali",
    "Lambert", "Faure", "Rousseau", "Blanc", "Guérin", "Chevalier", "Mercier", "Boyer",
];
const NOTES = [
    "",
    "",
    "",
    "Je passerai en fin de matinée.",
    "C'est pour offrir, merci !",
    "Ma fille viendra récupérer la commande.",
    "Je paierai par chèque.",
    "Possible de garder les pots au frais ?",
];

const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]+/g, "-");
const round = (amount: number) => Math.round(amount * 100) / 100;
const hash = (text: string) => createHash("sha256").update(text).digest("hex");

function reference(date: string): string {
    const code = randomBytes(4).toString("hex").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 3);
    return `RA-${date.slice(2).replace(/-/g, "")}-D${code}`;
}

/** Les deux dernières dates passées d'un marché (pour l'historique : retirées, pas venus). */
function pastDates(point: StoredPickupPoint, today: string): string[] {
    const dates: string[] = [];
    for (let date = addDays(today, -1); dates.length < 2; date = addDays(date, -1)) {
        if (new Date(`${date}T12:00:00Z`).getUTCDay() === point.weekday) dates.push(date);
    }
    return dates;
}

function randomLines(products: CatalogProduct[]): Order["lines"] {
    const count = 1 + Math.floor(Math.random() * 3);
    const chosen = [...products].sort(() => Math.random() - 0.5).slice(0, count);
    return chosen.map((product) => {
        const quantity = 1 + Math.floor(Math.random() * 3);
        return {
            slug: product.slug,
            name: product.name,
            weight: product.weight,
            unitPrice: product.price,
            quantity,
            total: round(product.price * quantity),
        };
    });
}

async function createOrder(point: StoredPickupPoint, date: string, slots: string[], products: CatalogProduct[], status: PickupStatus | "en_attente" | "annulee") {
    const first = pick(FIRST_NAMES);
    const last = pick(LAST_NAMES);
    const lines = randomLines(products);
    const now = new Date();
    const tokenHash = hash(`demo-${randomBytes(16).toString("hex")}`);
    // Un créneau au hasard ; s'il est complet, le suivant.
    const start = Math.floor(Math.random() * slots.length);
    for (let attempt = 0; attempt < slots.length; attempt++) {
        const slot = slots[(start + attempt) % slots.length];
        const order = {
            reference: reference(date),
            lines,
            total: round(lines.reduce((sum, line) => sum + line.total, 0)),
            pickup: { point: { id: point.id, name: point.name, address: point.address }, date, slot },
            customer: {
                name: `${first} ${last}`,
                email: `${plain(first)}.${plain(last)}.${randomBytes(2).toString("hex")}@${DEMO_EMAIL_DOMAIN}`,
                phone: `06 ${Array.from({ length: 4 }, () => String(Math.floor(Math.random() * 100)).padStart(2, "0")).join(" ")}`,
                note: pick(NOTES),
            },
        };
        await store.createPendingOrder({ order, tokenHash: `${tokenHash}-${attempt}`, tokenExpiresAt: new Date(now.getTime() + 3_600_000), ipHash: "demo", now });
        if (status === "en_attente") return 1;
        const result = await store.confirm(`${tokenHash}-${attempt}`, now, pickupSettings.maxOrdersPerSlot);
        if (result.kind !== "confirmed") {
            // Créneau complet, date fermée ou stock épuisé : on retire la demande et on essaie ailleurs.
            await db.from("orders").delete().eq("reference", order.reference);
            if (result.kind === "full") continue;
            skipped[result.kind] = (skipped[result.kind] ?? 0) + 1;
            return 0;
        }
        const [stored] = (await store.listOrders({ from: date, to: date, pointId: point.id })).filter((o) => o.reference === order.reference);
        if (status === "annulee") await store.cancelOrder(stored.id, now);
        else if (status !== "confirmee") await store.setPickupStatus(stored.id, status, now);
        return 1;
    }
    skipped.full = (skipped.full ?? 0) + 1;
    return 0;
}

/** Commandes non créées, par motif (créneaux complets, date fermée…). */
const skipped: Record<string, number> = {};

async function remove() {
    const { count, error } = await db.from("orders").delete({ count: "exact" }).like("customer_email", `%@${DEMO_EMAIL_DOMAIN}`);
    if (error) throw error;
    for (const point of DEMO_POINTS) await store.deletePickupPoint(point.id);
    for (const product of DEMO_PRODUCTS) await store.deleteProduct(product.slug);
    console.log(`Données de démo retirées : ${count ?? 0} commandes, ${DEMO_POINTS.length} marchés, ${DEMO_PRODUCTS.length} miels.`);
}

async function seed() {
    const existingProducts = await store.listProducts();
    for (const product of DEMO_PRODUCTS) {
        if (!existingProducts.some((p) => p.slug === product.slug)) await store.createProduct(product);
    }
    // Stock bas sur un miel de démo, pour voir « Plus que … pots ».
    await store.setStock("demo-miel-de-sarrasin", 6);

    const existingPoints = await store.listPickupPoints();
    for (const point of DEMO_POINTS) {
        if (!existingPoints.some((p) => p.id === point.id)) await store.createPickupPoint(point);
    }

    const today = parisToday();
    // Les miels dont le stock est suivi sont laissés de côté : la démo ne touche pas aux stocks.
    const { stock } = await store.getAvailability({ from: today, to: today });
    const products = (await store.listProducts()).filter(
        (product) => product.visible && stock[product.slug] === undefined
    );
    const points = (await store.listPickupPoints()).filter((point) => point.visible);
    let created = 0;

    for (const point of points) {
        const { dates, slots } = pickupCalendar(point, NO_RESTRICTIONS);
        // À venir : beaucoup de commandes à préparer, une demande non confirmée, une annulation.
        for (const [index, date] of dates.slice(0, 2).entries()) {
            const count = index === 0 ? 8 : 4;
            for (let i = 0; i < count; i++) created += await createOrder(point, date, slots, products, "confirmee");
            created += await createOrder(point, date, slots, products, index === 0 ? "en_attente" : "annulee");
        }
        // Passées : surtout retirées, quelques clients pas venus.
        for (const date of pastDates(point, today)) {
            for (let i = 0; i < 5; i++) created += await createOrder(point, date, slots, products, i === 4 ? "non_retiree" : "retiree");
        }
    }
    console.log(`Données de démo ajoutées : ${created} commandes sur ${points.length} marchés, ${DEMO_PRODUCTS.length} miels de démo.`);
    if (Object.keys(skipped).length > 0) console.log("Commandes non créées :", skipped);
    console.log("Pour les retirer : npm run db:demo -- --supprimer");
}

(process.argv.includes("--supprimer") ? remove() : seed()).catch((error: unknown) => {
    console.error(error);
    process.exit(1);
});
