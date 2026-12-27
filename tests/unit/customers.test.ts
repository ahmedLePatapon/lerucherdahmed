import { describe, expect, it } from "vitest";
import { customerId, previousPickupsCounter, summarizeCustomers } from "@/lib/admin/customers";
import type { OrderStatus, StoredOrder } from "@/lib/orderStore/types";
import { amountDue } from "@/lib/orders";
import { sampleOrder } from "../support/fixtures";

let next = 0;
function order(email: string, date: string, status: OrderStatus, overrides: Partial<StoredOrder> & { name?: string } = {}): StoredOrder {
    const { name, ...rest } = overrides;
    const base = sampleOrder({ date }).order;
    return {
        ...base,
        customer: { ...base.customer, email, name: name ?? base.customer.name },
        id: `id-${next++}`,
        status,
        createdAt: new Date(),
        confirmedAt: new Date(),
        tokenExpiresAt: null,
        reminderSentAt: null,
        reviewRequestedAt: null,
        discountPercent: 0,
        ...rest,
    };
}

describe("remise", () => {
    it("déduit le pourcentage du total, au centime près", () => {
        expect(amountDue({ total: 39.1, discountPercent: 0 })).toBe(39.1);
        expect(amountDue({ total: 39.1, discountPercent: 10 })).toBe(35.19);
        expect(amountDue({ total: 27, discountPercent: 15 })).toBe(22.95);
        expect(amountDue({ total: 27, discountPercent: 100 })).toBe(0);
        expect(amountDue({ total: 27 })).toBe(27);
    });
});

describe("fidélité des clients", () => {
    it("compte les commandes retirées avant la date de retrait, quelle que soit la casse de l'e-mail", () => {
        const history = [
            order("lea@example.fr", "2026-10-03", "retiree"),
            order("Lea@Example.fr", "2026-11-07", "retiree"),
            order("lea@example.fr", "2026-12-05", "retiree"),
            order("autre@example.fr", "2026-11-07", "retiree"),
        ];
        const previous = previousPickupsCounter(history);
        expect(previous(order("LEA@example.fr", "2026-12-05", "confirmee"))).toBe(2);
        expect(previous(order("lea@example.fr", "2027-01-02", "confirmee"))).toBe(3);
        expect(previous(history[2])).toBe(2);
        expect(previous(order("nouveau@example.fr", "2027-01-02", "confirmee"))).toBe(0);
        // Commande anonymisée (plus d'e-mail) : pas de fidélité.
        expect(previous(order("", "2027-01-02", "confirmee"))).toBe(0);
    });

    it("classe les clients par commandes retirées, avec pots, montant encaissé et absences", () => {
        const customers = summarizeCustomers([
            order("lea@example.fr", "2026-10-03", "retiree", { name: "Léa R." }),
            order("lea@example.fr", "2026-11-07", "retiree", { discountPercent: 10, name: "Léa Robert" }),
            order("hugo@example.fr", "2026-11-07", "retiree"),
            order("hugo@example.fr", "2026-12-05", "non_retiree"),
            order("hugo@example.fr", "2026-12-12", "annulee"),
            order("", "2020-01-04", "retiree"),
        ]);
        expect(customers.map((customer) => customer.email)).toEqual(["lea@example.fr", "hugo@example.fr"]);
        expect(customers[0]).toMatchObject({
            id: customerId("LEA@example.fr"),
            name: "Léa Robert",
            pickups: 2,
            jars: 6,
            spent: 74.29,
            noShows: 0,
            lastPickup: "2026-11-07",
        });
        expect(customers[1]).toMatchObject({ pickups: 1, noShows: 1, lastPickup: "2026-11-07" });
    });
});
