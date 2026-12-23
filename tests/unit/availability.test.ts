import { describe, expect, it } from "vitest";
import type { PickupPoint } from "@/lib/data/pickup";
import type { Product } from "@/lib/data/products";
import { NO_RESTRICTIONS, isSlotFull, pickupCalendar, slotKey, withStock, type Availability } from "@/lib/availability";

const market: PickupPoint = {
    id: "marche",
    name: "Marché du samedi",
    address: "Place du marché",
    weekday: 6,
    opens: "08:00",
    closes: "09:00",
    slotMinutes: 30,
};
const settings = { minNoticeHours: 24, weeksAhead: 3, closedDates: [], maxQuantityPerProduct: 12, maxOrdersPerSlot: 2 };
const now = new Date("2026-12-23T09:00:00Z");

const availability = (overrides: Partial<Availability>): Availability => ({ ...NO_RESTRICTIONS, ...overrides });

describe("pickupCalendar", () => {
    it("propose les prochains samedis et leurs créneaux", () => {
        expect(pickupCalendar(market, NO_RESTRICTIONS, now, settings)).toEqual({
            dates: ["2026-12-26", "2027-01-02", "2027-01-09"],
            slots: ["08:00-08:30", "08:30-09:00"],
            fullSlots: {},
        });
    });

    it("retire les dates fermées et les jours complets, signale les créneaux complets", () => {
        const calendar = pickupCalendar(
            market,
            availability({
                closures: [{ pointId: "marche", date: "2026-12-26" }, { pointId: "autre", date: "2027-01-02" }],
                booked: {
                    [slotKey("marche", "2027-01-02", "08:00-08:30")]: 2,
                    [slotKey("marche", "2027-01-09", "08:00-08:30")]: 2,
                    [slotKey("marche", "2027-01-09", "08:30-09:00")]: 2,
                },
            }),
            now,
            settings
        );
        expect(calendar.dates).toEqual(["2027-01-02"]);
        expect(calendar.fullSlots).toEqual({ "2027-01-02": ["08:00-08:30"] });
    });
});

describe("isSlotFull", () => {
    const key = slotKey("marche", "2026-12-26", "08:00-08:30");

    it("compare les commandes confirmées à la capacité du marché ou à la valeur par défaut", () => {
        expect(isSlotFull(availability({ booked: { [key]: 1 } }), "marche", "2026-12-26", "08:00-08:30", settings)).toBe(false);
        expect(isSlotFull(availability({ booked: { [key]: 2 } }), "marche", "2026-12-26", "08:00-08:30", settings)).toBe(true);
        expect(
            isSlotFull(availability({ booked: { [key]: 2 }, capacity: { marche: 3 } }), "marche", "2026-12-26", "08:00-08:30", settings)
        ).toBe(false);
    });
});

describe("withStock", () => {
    const honey = { slug: "acacia", inStock: true } as Product;

    it("laisse tel quel un miel dont le stock n'est pas suivi", () => {
        expect(withStock(honey, NO_RESTRICTIONS)).toBe(honey);
    });

    it("donne le stock restant et marque épuisé un miel à zéro", () => {
        expect(withStock(honey, availability({ stock: { acacia: 3 } }))).toMatchObject({ inStock: true, quantity: 3 });
        expect(withStock(honey, availability({ stock: { acacia: 0 } }))).toMatchObject({ inStock: false, quantity: 0 });
        expect(withStock({ ...honey, inStock: false }, availability({ stock: { acacia: 5 } })).inStock).toBe(false);
    });
});
