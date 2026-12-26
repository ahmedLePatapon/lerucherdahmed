import { describe, expect, it } from "vitest";
import { canCustomerCancel, cancellationDeadline, formatDeadline } from "@/lib/orderCancellation";
import type { OrderStatus } from "@/lib/orderStore/types";

const order = (status: OrderStatus = "confirmee", date = "2026-12-26", slot = "08:30-09:00") => ({
    status,
    pickup: { point: { id: "marche", name: "Marché", address: "Place" }, date, slot },
});

describe("annulation par le client", () => {
    it("est possible jusqu'à 24 heures avant le début du créneau", () => {
        expect(cancellationDeadline(order()).toISOString()).toBe("2026-12-25T07:30:00.000Z");
        expect(canCustomerCancel(order(), new Date("2026-12-25T07:29:00Z"))).toBe(true);
        expect(canCustomerCancel(order(), new Date("2026-12-25T07:30:00Z"))).toBe(false);
    });

    it("suit l'heure d'été", () => {
        expect(cancellationDeadline(order("confirmee", "2027-07-03")).toISOString()).toBe("2027-07-02T06:30:00.000Z");
    });

    it("ne concerne que les commandes confirmées", () => {
        const early = new Date("2026-12-01T00:00:00Z");
        for (const status of ["en_attente", "retiree", "non_retiree", "annulee", "expiree"] as const) {
            expect(canCustomerCancel(order(status), early)).toBe(false);
        }
    });

    it("affiche la limite à l'heure de Paris", () => {
        expect(formatDeadline(cancellationDeadline(order()))).toBe("vendredi 25 décembre à 8 h 30");
        expect(formatDeadline(new Date("2027-07-02T07:00:00Z"))).toBe("vendredi 2 juillet à 9 h");
    });
});
