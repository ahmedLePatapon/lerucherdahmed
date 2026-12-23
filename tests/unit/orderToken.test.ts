import { describe, expect, it } from "vitest";
import type { Product } from "@/lib/data/products";
import type { PickupPoint } from "@/lib/data/pickup";
import type { Order, ValidationContext } from "@/lib/orders";
import { CONFIRMATION_TTL_MS, createOrderToken, openPendingOrder, readOrderToken } from "@/lib/orderToken";

const SECRET = "secret-de-test";
const NOW = new Date("2026-12-23T09:00:00Z");

const product = (overrides: Partial<Product>): Product => ({
    id: "1",
    name: "Miel",
    slug: "miel",
    price: 10,
    description: "",
    shortDescription: "",
    image: "/images/products/miel.jpg",
    rating: 5,
    weight: "500g",
    inStock: true,
    featured: false,
    ...overrides,
});

const market: PickupPoint = {
    id: "marche",
    name: "Marché du samedi",
    address: "Place du marché",
    weekday: 6,
    opens: "08:00",
    closes: "12:00",
    slotMinutes: 30,
};

const context = (overrides: Partial<ValidationContext> = {}): ValidationContext => ({
    now: NOW,
    products: [product({ slug: "acacia", name: "Miel d'Acacia", price: 14 })],
    points: [market],
    settings: { minNoticeHours: 24, weeksAhead: 4, closedDates: [], maxQuantityPerProduct: 12 },
    ...overrides,
});

const order: Order = {
    reference: "RA-261223-ABCD",
    lines: [{ slug: "acacia", name: "Miel d'Acacia", weight: "500g", unitPrice: 14, quantity: 2, total: 28 }],
    total: 28,
    pickup: { point: market, date: "2026-12-26", slot: "09:00-09:30" },
    customer: { name: "Camille Martin", email: "camille@example.fr", phone: "06 12 34 56 78", note: "À samedi" },
};

const token = createOrderToken(order, SECRET, NOW.getTime());

describe("lien de confirmation", () => {
    it("retrouve la commande et les choix du client", () => {
        const result = openPendingOrder(token, SECRET, context());
        expect(result).toEqual({ ok: true, order });
    });

    it("ne laisse pas lire les coordonnées du client", () => {
        const decoded = Buffer.from(token, "base64url").toString("latin1");
        expect(decoded).not.toContain("camille@example.fr");
        expect(decoded).not.toContain("Camille");
    });

    it("produit un lien différent à chaque envoi", () => {
        expect(createOrderToken(order, SECRET, NOW.getTime())).not.toBe(token);
    });

    it("refuse un lien modifié, tronqué ou chiffré avec une autre clé", () => {
        const altered = token.slice(0, -2) + (token.endsWith("AA") ? "BB" : "AA");
        expect(readOrderToken(altered, SECRET, NOW.getTime())).toEqual({ ok: false, reason: "invalid" });
        expect(readOrderToken(token.slice(0, 20), SECRET, NOW.getTime())).toEqual({ ok: false, reason: "invalid" });
        expect(readOrderToken("", SECRET, NOW.getTime())).toEqual({ ok: false, reason: "invalid" });
        expect(readOrderToken(token, "autre-secret", NOW.getTime())).toEqual({ ok: false, reason: "invalid" });
    });

    it("expire au bout de 24 heures", () => {
        expect(readOrderToken(token, SECRET, NOW.getTime() + CONFIRMATION_TTL_MS).ok).toBe(true);
        expect(readOrderToken(token, SECRET, NOW.getTime() + CONFIRMATION_TTL_MS + 1)).toEqual({
            ok: false,
            reason: "expired",
        });
    });

    it("refuse une commande dont la date de retrait n'est plus possible", () => {
        // Lien envoyé jeudi 24 à 10 h, ouvert vendredi 25 à 9 h : il reste moins de 24 h avant le marché.
        const sentThursday = createOrderToken(order, SECRET, Date.parse("2026-12-24T09:00:00Z"));
        const late = context({ now: new Date("2026-12-25T08:00:00Z") });
        expect(openPendingOrder(sentThursday, SECRET, late)).toEqual({ ok: false, reason: "unavailable" });
    });

    it("refuse une commande dont un miel est épuisé entre-temps", () => {
        const soldOut = context({ products: [product({ slug: "acacia", inStock: false })] });
        expect(openPendingOrder(token, SECRET, soldOut)).toEqual({ ok: false, reason: "unavailable" });
    });

    it("applique le prix du catalogue au moment de la confirmation", () => {
        const newPrice = context({ products: [product({ slug: "acacia", name: "Miel d'Acacia", price: 15 })] });
        const result = openPendingOrder(token, SECRET, newPrice);
        expect(result.ok && result.order.total).toBe(30);
    });
});
