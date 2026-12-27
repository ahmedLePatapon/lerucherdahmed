import { describe, expect, it } from "vitest";
import { preparationSheet } from "@/lib/admin/orders";
import { dayLabel, matchesSearch, toPreparationView } from "@/lib/admin/preparation";
import type { StoredOrder } from "@/lib/orderStore/types";
import { sampleOrder } from "../support/fixtures";

const order = { name: "Hélène Lefèvre", reference: "RA-261226-7K4Q", phone: "06 12 34 56 78" };

describe("recherche d'un client", () => {
    it("trouve par nom sans tenir compte des accents ni des majuscules", () => {
        expect(matchesSearch(order, "helene")).toBe(true);
        expect(matchesSearch(order, "  LEFÈVRE ")).toBe(true);
        expect(matchesSearch(order, "martin")).toBe(false);
    });

    it("trouve par référence ou par téléphone, espaces compris", () => {
        expect(matchesSearch(order, "7k4q")).toBe(true);
        expect(matchesSearch(order, "0612")).toBe(true);
        expect(matchesSearch(order, "56 78")).toBe(true);
        expect(matchesSearch(order, "99")).toBe(false);
    });

    it("affiche tout sans recherche", () => {
        expect(matchesSearch(order, "")).toBe(true);
        expect(matchesSearch(order, "   ")).toBe(true);
    });
});

describe("jours de la fiche", () => {
    it("nomme aujourd'hui et demain, sinon la date sans l'année", () => {
        expect(dayLabel("2026-12-26", "2026-12-26")).toBe("Aujourd'hui");
        expect(dayLabel("2026-12-27", "2026-12-26")).toBe("Demain");
        expect(dayLabel("2027-01-02", "2026-12-26")).toBe("samedi 2 janvier");
    });
});

describe("données de la fiche pour le navigateur", () => {
    it("garde ce qu'il faut pour préparer et encaisser, sans l'e-mail du client", () => {
        const { order: base } = sampleOrder({ pointId: "marche", slot: "09:00-09:30" });
        const stored: StoredOrder = {
            ...base,
            id: "11111111-1111-1111-1111-111111111111",
            status: "confirmee",
            createdAt: new Date(),
            confirmedAt: new Date(),
            tokenExpiresAt: null,
            reminderSentAt: null,
            reviewRequestedAt: null,
            discountPercent: 0,
        };
        const [market] = toPreparationView(preparationSheet([stored]));
        expect(market).toMatchObject({ id: "marche", jars: 3, amount: 39.1 });
        expect(market.slots[0].label).toBe("9 h – 9 h 30");
        expect(market.slots[0].orders[0]).toEqual({
            id: stored.id,
            reference: stored.reference,
            status: "confirmee",
            name: stored.customer.name,
            phone: "06 12 34 56 78",
            note: "Je passerai vers 9 h.",
            lines: stored.lines.map(({ slug, name, weight, quantity }) => ({ slug, name, weight, quantity })),
            total: 39.1,
            discountPercent: 0,
            amountDue: 39.1,
            previousPickups: 0,
            reviewRequested: false,
        });
        expect(JSON.stringify(market)).not.toContain("@");
    });
});
