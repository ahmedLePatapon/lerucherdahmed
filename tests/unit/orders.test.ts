import { describe, expect, it } from "vitest";
import type { Product } from "@/lib/data/products";
import type { PickupPoint } from "@/lib/data/pickup";
import {
    createOrderReference,
    isStillAvailable,
    orderableProducts,
    validateOrder,
    type ValidationContext,
} from "@/lib/orders";
import { NO_RESTRICTIONS } from "@/lib/availability";

const product = (overrides: Partial<Product>): Product => ({
    name: "Miel",
    slug: "miel",
    price: 10,
    description: "",
    shortDescription: "",
    image: "/images/products/miel.jpg",
    weight: "500g",
    inStock: true,
    featured: false,
    visible: true,
    position: 0,
    ...overrides,
});

const products = [
    product({ slug: "acacia", name: "Miel d'Acacia", price: 14 }),
    product({ slug: "chataignier", name: "Miel de Châtaignier", price: 11.1 }),
    product({ slug: "epuise", name: "Miel épuisé", price: 9, inStock: false }),
];

const market: PickupPoint = {
    id: "marche",
    name: "Marché du samedi",
    address: "Place du marché",
    weekday: 6,
    opens: "08:00",
    closes: "12:00",
    slotMinutes: 30,
};

const context: ValidationContext = {
    now: new Date("2026-12-23T09:00:00Z"),
    products,
    points: [market],
    settings: { minNoticeHours: 24, weeksAhead: 4, closedDates: [], maxQuantityPerProduct: 12, maxOrdersPerSlot: 4 },
};

function form(overrides: Record<string, string | null> = {}): FormData {
    const values: Record<string, string | null> = {
        "qty-acacia": "2",
        "qty-chataignier": "1",
        pickupPoint: "marche",
        pickupDate: "2026-12-26",
        pickupSlot: "09:00-09:30",
        name: "Camille Martin",
        email: "camille@example.fr",
        phone: "06 12 34 56 78",
        note: "",
        acceptTerms: "on",
        website: "",
        ...overrides,
    };
    const data = new FormData();
    for (const [key, value] of Object.entries(values)) {
        if (value !== null) data.set(key, value);
    }
    return data;
}

describe("validateOrder", () => {
    it("accepte une commande complète et recalcule les prix depuis le catalogue", () => {
        const result = validateOrder(form(), context);
        expect(result.ok).toBe(true);
        if (!result.ok) return;

        expect(result.order.lines).toEqual([
            { slug: "acacia", name: "Miel d'Acacia", weight: "500g", unitPrice: 14, quantity: 2, total: 28 },
            { slug: "chataignier", name: "Miel de Châtaignier", weight: "500g", unitPrice: 11.1, quantity: 1, total: 11.1 },
        ]);
        expect(result.order.total).toBe(39.1);
        expect(result.order.pickup).toEqual({ point: market, date: "2026-12-26", slot: "09:00-09:30" });
        expect(result.order.customer.name).toBe("Camille Martin");
    });

    it("ignore les produits en rupture et les quantités envoyées pour eux", () => {
        const result = validateOrder(form({ "qty-epuise": "3" }), context);
        expect(result.ok && result.order.lines.map((line) => line.slug)).toEqual(["acacia", "chataignier"]);
    });

    it("refuse une commande sans aucun pot", () => {
        const result = validateOrder(form({ "qty-acacia": "0", "qty-chataignier": null }), context);
        expect(result).toEqual({ ok: false, errors: { items: "Choisissez au moins un pot de miel." } });
    });

    it.each(["-1", "1.5", "13", "abc"])("refuse la quantité « %s »", (quantity) => {
        const result = validateOrder(form({ "qty-acacia": quantity }), context);
        expect(result.ok).toBe(false);
        expect(!result.ok && result.errors.items).toMatch(/entre 0 et 12/);
    });

    it("refuse un point de retrait inconnu", () => {
        const result = validateOrder(form({ pickupPoint: "ailleurs" }), context);
        expect(!result.ok && result.errors.pickupPoint).toBeTruthy();
    });

    it("refuse une date qui n'est pas proposée et un créneau hors horaires", () => {
        const result = validateOrder(form({ pickupDate: "2026-12-24", pickupSlot: "13:00-13:30" }), context);
        expect(result.ok).toBe(false);
        if (result.ok) return;
        expect(result.errors.pickupDate).toBeTruthy();
        expect(result.errors.pickupSlot).toBeTruthy();
    });

    it("vérifie les coordonnées et l'acceptation des CGV", () => {
        const result = validateOrder(
            form({ name: "A", email: "pas-un-email", phone: "123", note: "x".repeat(1001), acceptTerms: null }),
            context
        );
        expect(result.ok).toBe(false);
        if (result.ok) return;
        expect(Object.keys(result.errors).sort()).toEqual(["acceptTerms", "email", "name", "note", "phone"]);
    });

    it("met le nom et le téléphone sur une seule ligne", () => {
        const result = validateOrder(form({ name: "Camille\r\nBcc: x@y.z", phone: "06 12\n34 56 78" }), context);
        expect(result.ok && result.order.customer.name).toBe("Camille Bcc: x@y.z");
        expect(result.ok && result.order.customer.phone).toBe("06 12 34 56 78");
    });

    it("refuse les liens dans le nom et le message", () => {
        const result = validateOrder(form({ name: "Promo www.spam.fr", note: "https://spam.example" }), context);
        expect(!result.ok && result.errors).toEqual({
            name: "Votre nom ne doit pas contenir de lien.",
            note: "Votre message ne doit pas contenir de lien.",
        });
    });

    it("signale les robots qui remplissent le champ piège", () => {
        expect(validateOrder(form({ website: "https://spam.example" }), context)).toEqual({
            ok: false,
            errors: {},
            spam: true,
        });
    });
});

describe("orderableProducts", () => {
    it("ne garde que les produits en stock", () => {
        expect(orderableProducts(products).map((p) => p.slug)).toEqual(["acacia", "chataignier"]);
    });
});

describe("createOrderReference", () => {
    it("produit une référence datée et lisible", () => {
        const reference = createOrderReference(new Date("2026-12-23T09:00:00Z"), () => 0);
        expect(reference).toBe("RA-261223-AAAA");
        expect(createOrderReference()).toMatch(/^RA-\d{6}-[A-Z2-9]{4}$/);
    });
});

describe("validateOrder avec le stock et les créneaux", () => {
    const slot = "2026-12-26|09:00-09:30";

    it("refuse plus de pots qu'il n'en reste, ou un miel épuisé", () => {
        const few = validateOrder(form(), { ...context, availability: { ...NO_RESTRICTIONS, stock: { acacia: 1 } } });
        expect(few.ok || few.errors.items).toBe("Il ne reste que 1 pot de Miel d'Acacia.");
        const none = validateOrder(form(), { ...context, availability: { ...NO_RESTRICTIONS, stock: { acacia: 0 } } });
        expect(none.ok || none.errors.items).toBe("Le Miel d'Acacia est épuisé : retirez-le de votre commande.");
        const enough = validateOrder(form(), { ...context, availability: { ...NO_RESTRICTIONS, stock: { acacia: 2 } } });
        expect(enough.ok).toBe(true);
    });

    it("refuse un créneau complet ou une date fermée", () => {
        const full = validateOrder(form(), {
            ...context,
            availability: { ...NO_RESTRICTIONS, booked: { [`marche|${slot}`]: 4 } },
        });
        expect(full.ok || full.errors.pickupSlot).toBe("Ce créneau est complet : choisissez-en un autre.");
        const closed = validateOrder(form(), {
            ...context,
            availability: { ...NO_RESTRICTIONS, closures: [{ pointId: "marche", date: "2026-12-26" }] },
        });
        expect(closed.ok || closed.errors.pickupDate).toBe("Choisissez une date de retrait parmi celles proposées.");
    });

    it("ne propose pas un miel épuisé", () => {
        const availability = { ...NO_RESTRICTIONS, stock: { acacia: 0, chataignier: 4 } };
        expect(orderableProducts(products, availability).map((p) => [p.slug, p.quantity])).toEqual([["chataignier", 4]]);
    });
});

describe("isStillAvailable", () => {
    const result = validateOrder(form(), context);
    if (!result.ok) throw new Error("commande d'exemple invalide");
    const order = result.order;

    it("accepte une commande dont le retrait et les miels sont toujours possibles", () => {
        expect(isStillAvailable(order, context)).toBe(true);
    });

    it("refuse quand le délai avant le marché n'est plus respecté", () => {
        // Vendredi 25 à 10 h, heure de Paris : moins de 24 h avant le marché du samedi.
        expect(isStillAvailable(order, { ...context, now: new Date("2026-12-25T09:00:00Z") })).toBe(false);
    });

    it("refuse quand le marché a été fermé ce jour-là", () => {
        const closures = [{ pointId: "marche", date: "2026-12-26" }];
        expect(isStillAvailable(order, { ...context, availability: { ...NO_RESTRICTIONS, closures } })).toBe(false);
    });

    it("refuse quand un miel est épuisé ou le marché retiré", () => {
        const soldOut = products.map((p) => (p.slug === "acacia" ? { ...p, inStock: false } : p));
        expect(isStillAvailable(order, { ...context, products: soldOut })).toBe(false);
        expect(isStillAvailable(order, { ...context, points: [] })).toBe(false);
    });
});
