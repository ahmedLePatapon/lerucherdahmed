import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { Order } from "@/lib/orders";
import type { OrderStore } from "@/lib/orderStore/types";

const NOW = new Date("2026-12-23T09:00:00Z");
const HOUR = 3_600_000;

/** Commande d'exemple, avec une référence, un e-mail et un jeton uniques (la base n'est pas vidée entre les tests). */
export function sampleOrder() {
    const unique = randomUUID().replace(/-/g, "").toUpperCase();
    const order: Order = {
        reference: `RA-261223-${unique.slice(0, 4)}`,
        lines: [
            { slug: "miel-chataignier", name: "Miel de Châtaignier", weight: "500g", unitPrice: 11.1, quantity: 1, total: 11.1 },
            { slug: "miel-acacia", name: "Miel d'Acacia", weight: "500g", unitPrice: 14, quantity: 2, total: 28 },
        ],
        total: 39.1,
        pickup: {
            point: { id: "marche-1", name: "Marché du samedi", address: "Place du marché, 16330 Village" },
            date: "2026-12-26",
            slot: "09:00-09:30",
        },
        customer: {
            name: "Camille Martin",
            email: `Camille.${unique.slice(0, 8)}@Example.fr`,
            phone: "06 12 34 56 78",
            note: "Je passerai vers 9 h.",
        },
    };
    return { order, tokenHash: `hash-${unique}`, ipHash: `ip-${unique}` };
}

async function savePending(store: OrderStore, now = NOW, expiresInMs = 24 * HOUR) {
    const sample = sampleOrder();
    await store.createPendingOrder({
        order: sample.order,
        tokenHash: sample.tokenHash,
        tokenExpiresAt: new Date(now.getTime() + expiresInMs),
        ipHash: sample.ipHash,
        now,
    });
    return sample;
}

/** Comportement attendu de tout stockage de commandes (mémoire ou Supabase). */
export function orderStoreContract(name: string, makeStore: () => OrderStore) {
    describe(`stockage des commandes : ${name}`, () => {
        it("enregistre une commande en attente et la retrouve par son lien", async () => {
            const store = makeStore();
            const { order, tokenHash } = await savePending(store);

            const stored = await store.findByToken(tokenHash);
            expect(stored).toMatchObject({ ...order, status: "en_attente", confirmedAt: null });
            expect(stored?.lines.map((line) => line.slug)).toEqual(["miel-chataignier", "miel-acacia"]);
            expect(stored?.createdAt).toEqual(NOW);
            expect(stored?.tokenExpiresAt).toEqual(new Date(NOW.getTime() + 24 * HOUR));
            expect(await store.findByToken("lien-inconnu")).toBeNull();
        });

        it("refuse deux commandes avec la même référence", async () => {
            const store = makeStore();
            const { order } = await savePending(store);
            await expect(
                store.createPendingOrder({ order, tokenHash: `autre-${randomUUID()}`, tokenExpiresAt: NOW, ipHash: "ip", now: NOW })
            ).rejects.toThrow();
        });

        it("confirme une seule fois, même en cas de clics simultanés", async () => {
            const store = makeStore();
            const { tokenHash, order } = await savePending(store);
            const later = new Date(NOW.getTime() + HOUR);

            const results = await Promise.all(Array.from({ length: 5 }, () => store.confirm(tokenHash, later)));
            expect(results.filter((result) => result.kind === "confirmed")).toHaveLength(1);
            expect(results.filter((result) => result.kind === "already")).toHaveLength(4);

            const confirmed = results.find((result) => result.kind === "confirmed");
            expect(confirmed?.kind === "confirmed" && confirmed.order).toMatchObject({
                reference: order.reference,
                status: "confirmee",
                confirmedAt: later,
                total: 39.1,
            });
            expect((await store.findByToken(tokenHash))?.status).toBe("confirmee");
        });

        it("refuse un lien expiré ou inconnu", async () => {
            const store = makeStore();
            const { tokenHash } = await savePending(store, NOW, HOUR);

            expect(await store.confirm(tokenHash, new Date(NOW.getTime() + 2 * HOUR))).toEqual({ kind: "expired" });
            expect((await store.findByToken(tokenHash))?.status).toBe("en_attente");
            expect(await store.confirm("lien-inconnu", NOW)).toEqual({ kind: "invalid" });
        });

        it("compte les demandes récentes par adresse IP et par e-mail", async () => {
            const store = makeStore();
            const first = sampleOrder();
            const emailKey = first.order.customer.email.toLowerCase();
            const ipHash = first.ipHash;

            // Trois demandes : il y a 30 h, il y a 2 h, il y a 10 minutes.
            for (const [index, ago] of [30 * HOUR, 2 * HOUR, 10 * 60_000].entries()) {
                const { order, tokenHash } = sampleOrder();
                await store.createPendingOrder({
                    order: { ...order, customer: { ...order.customer, email: first.order.customer.email } },
                    tokenHash: `${tokenHash}-${index}`,
                    tokenExpiresAt: NOW,
                    ipHash,
                    now: new Date(NOW.getTime() - ago),
                });
            }

            expect(await store.countRecentRequests({ ipHash, emailKey, now: NOW })).toEqual({ byIp: 1, byEmail: 2 });
            expect(await store.countRecentRequests({ ipHash: "autre-ip", emailKey: "autre@example.fr", now: NOW })).toEqual({
                byIp: 0,
                byEmail: 0,
            });
        });
    });
}
