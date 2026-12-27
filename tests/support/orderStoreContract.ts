import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { seedPickupPoints } from "@/lib/data/pickup";
import { seedProducts, type CatalogProduct } from "@/lib/data/products";
import type { OrderStore } from "@/lib/orderStore/types";
import { TINY_PNG, sampleOrder, samplePickupPoint, sampleProduct } from "./fixtures";

const NOW = new Date("2026-12-23T09:00:00Z");
const HOUR = 3_600_000;

async function savePending(
    store: OrderStore,
    now = NOW,
    expiresInMs = 24 * HOUR,
    shared: Parameters<typeof sampleOrder>[0] = {}
) {
    const sample = sampleOrder(shared);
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
            expect(stored?.lines.map((line) => line.name)).toEqual(["Miel de Châtaignier", "Miel d'Acacia"]);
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

            const results = await Promise.all(Array.from({ length: 5 }, () => store.confirm(tokenHash, later, 10)));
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

            expect(await store.confirm(tokenHash, new Date(NOW.getTime() + 2 * HOUR), 10)).toEqual({ kind: "expired" });
            expect((await store.findByToken(tokenHash))?.status).toBe("en_attente");
            expect(await store.confirm("lien-inconnu", NOW, 10)).toEqual({ kind: "invalid" });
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
        it("refuse une commande quand le créneau est complet", async () => {
            const store = makeStore();
            const first = await savePending(store);
            const pointId = first.order.pickup.point.id;
            const second = await savePending(store, NOW, 24 * HOUR, { pointId });
            const later = new Date(NOW.getTime() + HOUR);

            expect((await store.confirm(first.tokenHash, later, 1)).kind).toBe("confirmed");
            expect(await store.confirm(second.tokenHash, later, 1)).toEqual({ kind: "full" });

            // Une capacité propre au marché remplace la valeur par défaut.
            await store.setSlotCapacity(pointId, 2);
            expect((await store.confirm(second.tokenHash, later, 1)).kind).toBe("confirmed");
        });

        it("refuse une commande quand le marché est fermé ce jour-là", async () => {
            const store = makeStore();
            const { order, tokenHash } = await savePending(store);
            const later = new Date(NOW.getTime() + HOUR);

            await store.addClosure({ pointId: order.pickup.point.id, date: order.pickup.date, reason: "Congés" });
            expect(await store.confirm(tokenHash, later, 10)).toEqual({ kind: "closed" });
            await store.removeClosure(order.pickup.point.id, order.pickup.date);
            expect((await store.confirm(tokenHash, later, 10)).kind).toBe("confirmed");
        });

        it("décompte le stock suivi et refuse quand il manque des pots", async () => {
            const store = makeStore();
            const first = await savePending(store);
            const [chataignier, acacia] = first.order.lines.map((line) => line.slug) as [string, string];
            const later = new Date(NOW.getTime() + HOUR);
            // Châtaignier suivi (3 pots), acacia non suivi.
            await store.setStock(chataignier, 3);

            expect((await store.confirm(first.tokenHash, later, 10)).kind).toBe("confirmed");
            expect((await store.getAvailability({ from: "2026-12-01", to: "2026-12-31" })).stock[chataignier]).toBe(2);
            expect((await store.getAvailability({ from: "2026-12-01", to: "2026-12-31" })).stock[acacia]).toBeUndefined();

            await store.setStock(chataignier, 0);
            const second = await savePending(store, NOW, 24 * HOUR, { slugs: [chataignier, acacia] });
            expect(await store.confirm(second.tokenHash, later, 10)).toEqual({ kind: "sold_out" });
            expect((await store.findByToken(second.tokenHash))?.status).toBe("en_attente");
        });

        it("ne vend pas deux fois le dernier pot, même en cas de confirmations simultanées", async () => {
            const store = makeStore();
            const first = await savePending(store);
            const slugs = first.order.lines.map((line) => line.slug) as [string, string];
            const second = await savePending(store, NOW, 24 * HOUR, { slugs });
            // Juste assez pour une commande (1 châtaignier + 2 acacias).
            await store.setStock(slugs[0], 1);
            await store.setStock(slugs[1], 2);
            const later = new Date(NOW.getTime() + HOUR);

            const results = await Promise.all([
                store.confirm(first.tokenHash, later, 10),
                store.confirm(second.tokenHash, later, 10),
            ]);
            expect(results.map((result) => result.kind).sort()).toEqual(["confirmed", "sold_out"]);
            const { stock } = await store.getAvailability({ from: "2026-12-01", to: "2026-12-31" });
            expect([stock[slugs[0]], stock[slugs[1]]]).toEqual([0, 0]);
        });

        it("donne les dates fermées, les créneaux pris, le stock et les capacités", async () => {
            const store = makeStore();
            const { order, tokenHash } = await savePending(store);
            const pointId = order.pickup.point.id;
            await store.confirm(tokenHash, new Date(NOW.getTime() + HOUR), 10);
            await savePending(store, NOW, 24 * HOUR, { pointId }); // en attente : ne compte pas
            await store.addClosure({ pointId, date: "2027-01-02" });
            await store.addClosure({ pointId, date: "2027-06-05" }); // hors période
            await store.setSlotCapacity(pointId, 6);
            await store.setStock(order.lines[0].slug, 7);

            const availability = await store.getAvailability({ from: "2026-12-20", to: "2027-01-31" });
            expect(availability.booked[`${pointId}|2026-12-26|09:00-09:30`]).toBe(1);
            expect(availability.closures.filter((closure) => closure.pointId === pointId)).toEqual([
                { pointId, date: "2027-01-02" },
            ]);
            expect(availability.capacity[pointId]).toBe(6);
            expect(availability.stock[order.lines[0].slug]).toBe(7);

            await store.setStock(order.lines[0].slug, null);
            await store.setSlotCapacity(pointId, null);
            const after = await store.getAvailability({ from: "2026-12-20", to: "2027-01-31" });
            expect(after.stock[order.lines[0].slug]).toBeUndefined();
            expect(after.capacity[pointId]).toBeUndefined();
        });

        it("liste les commandes filtrées et triées par date puis créneau", async () => {
            const store = makeStore();
            const pointId = `marche-liste-${randomUUID()}`;
            const later = new Date(NOW.getTime() + HOUR);
            const late = await savePending(store, NOW, 24 * HOUR, { pointId, slot: "10:00-10:30" });
            const early = await savePending(store, NOW, 24 * HOUR, { pointId });
            const pending = await savePending(store, new Date(NOW.getTime() + 60_000), 24 * HOUR, { pointId });
            await store.confirm(late.tokenHash, later, 10);
            await store.confirm(early.tokenHash, later, 10);

            const all = await store.listOrders({ pointId });
            expect(all.map((order) => order.reference)).toEqual([
                early.order.reference,
                pending.order.reference,
                late.order.reference,
            ]);
            const confirmed = await store.listOrders({ pointId, statuses: ["confirmee"], from: "2026-12-26", to: "2026-12-26" });
            expect(confirmed.map((order) => order.status)).toEqual(["confirmee", "confirmee"]);
            expect(confirmed[0].lines).toHaveLength(2);
            expect(await store.listOrders({ pointId, from: "2026-12-27" })).toEqual([]);
        });

        it("suit le retrait d'une commande confirmée", async () => {
            const store = makeStore();
            const { tokenHash, order } = await savePending(store);
            const pointId = order.pickup.point.id;
            const [pending] = await store.listOrders({ pointId });
            expect(await store.setPickupStatus(pending.id, "retiree", NOW)).toBe(false);

            await store.confirm(tokenHash, new Date(NOW.getTime() + HOUR), 10);
            expect(await store.setPickupStatus(pending.id, "retiree", NOW)).toBe(true);
            expect((await store.findByToken(tokenHash))?.status).toBe("retiree");
            expect(await store.setPickupStatus(pending.id, "non_retiree", NOW)).toBe(true);
            expect(await store.setPickupStatus(pending.id, "confirmee", NOW)).toBe(true);
            expect((await store.findByToken(tokenHash))?.status).toBe("confirmee");
        });

        it("enregistre une remise sur une commande à retirer ou retirée, pas sur une demande en attente", async () => {
            const store = makeStore();
            const { tokenHash, order } = await savePending(store);
            const [pending] = await store.listOrders({ pointId: order.pickup.point.id });
            expect(pending.discountPercent).toBe(0);
            expect(await store.setDiscount(pending.id, 10)).toBe(false);

            await store.confirm(tokenHash, new Date(NOW.getTime() + HOUR), 10);
            expect(await store.setDiscount(pending.id, 15)).toBe(true);
            expect((await store.findByToken(tokenHash))?.discountPercent).toBe(15);
            await store.setPickupStatus(pending.id, "retiree", NOW);
            expect(await store.setDiscount(pending.id, 0)).toBe(true);
            expect((await store.listOrders({ pointId: order.pickup.point.id }))[0].discountPercent).toBe(0);
            await store.setPickupStatus(pending.id, "non_retiree", NOW);
            expect(await store.setDiscount(pending.id, 5)).toBe(false);
        });

        it("annule une commande confirmée et rend ses pots au stock", async () => {
            const store = makeStore();
            const { tokenHash, order } = await savePending(store);
            const [chataignier, acacia] = order.lines.map((line) => line.slug);
            await store.setStock(chataignier, 5);
            await store.confirm(tokenHash, new Date(NOW.getTime() + HOUR), 10);
            const [confirmed] = await store.listOrders({ pointId: order.pickup.point.id });

            const result = await store.cancelOrder(confirmed.id, NOW);
            expect(result.kind === "cancelled" && result.order).toMatchObject({ reference: order.reference, status: "annulee" });
            const { stock } = await store.getAvailability({ from: "2026-12-01", to: "2026-12-31" });
            expect(stock[chataignier]).toBe(5);
            expect(stock[acacia]).toBeUndefined();
            // Une seconde annulation ne rend rien de plus.
            expect(await store.cancelOrder(confirmed.id, NOW)).toEqual({ kind: "already" });
            expect((await store.getAvailability({ from: "2026-12-01", to: "2026-12-31" })).stock[chataignier]).toBe(5);
            // Le lien de confirmation ne marche plus.
            expect(await store.confirm(tokenHash, new Date(NOW.getTime() + HOUR), 10)).toEqual({ kind: "invalid" });
        });

        it("annule une commande en attente sans toucher au stock, mais pas une commande retirée", async () => {
            const store = makeStore();
            const pending = await savePending(store);
            await store.setStock(pending.order.lines[0].slug, 4);
            const [order] = await store.listOrders({ pointId: pending.order.pickup.point.id });
            expect((await store.cancelOrder(order.id, NOW)).kind).toBe("cancelled");
            expect((await store.getAvailability({ from: "2026-12-01", to: "2026-12-31" })).stock[pending.order.lines[0].slug]).toBe(4);

            const picked = await savePending(store);
            await store.confirm(picked.tokenHash, new Date(NOW.getTime() + HOUR), 10);
            const [pickedOrder] = await store.listOrders({ pointId: picked.order.pickup.point.id });
            await store.setPickupStatus(pickedOrder.id, "retiree", NOW);
            expect(await store.cancelOrder(pickedOrder.id, NOW)).toEqual({ kind: "not_cancellable" });
            expect(await store.cancelOrder(randomUUID(), NOW)).toEqual({ kind: "not_found" });
        });

        it("liste les dates fermées à venir avec leur motif", async () => {
            const store = makeStore();
            const pointId = `marche-fermetures-${randomUUID()}`;
            await store.addClosure({ pointId, date: "2027-02-06", reason: "Congés" });
            await store.addClosure({ pointId, date: "2027-01-09" });
            await store.addClosure({ pointId, date: "2026-11-07" });

            const closures = (await store.listClosures("2027-01-01")).filter((closure) => closure.pointId === pointId);
            expect(closures).toEqual([
                { pointId, date: "2027-01-09", reason: "" },
                { pointId, date: "2027-02-06", reason: "Congés" },
            ]);
        });

        it("retrouve une commande par son lien d'annulation", async () => {
            const store = makeStore();
            const { order } = await savePending(store);
            const [stored] = await store.listOrders({ pointId: order.pickup.point.id });
            const cancelHash = `annulation-${randomUUID()}`;

            expect(await store.findByCancelToken(cancelHash)).toBeNull();
            await store.setCancelToken(stored.id, cancelHash);
            expect((await store.findByCancelToken(cancelHash))?.reference).toBe(order.reference);
        });

        it("n'envoie le rappel qu'une fois, sauf si l'envoi a échoué", async () => {
            const store = makeStore();
            const { order, tokenHash } = await savePending(store);
            const [stored] = await store.listOrders({ pointId: order.pickup.point.id });
            expect(stored.reminderSentAt).toBeNull();

            const results = await Promise.all([store.setReminderSent(stored.id, NOW), store.setReminderSent(stored.id, NOW)]);
            expect(results.sort()).toEqual([false, true]);
            expect((await store.findByToken(tokenHash))?.reminderSentAt).toEqual(NOW);

            // Échec de l'envoi : la note est effacée, le rappel pourra repartir.
            expect(await store.setReminderSent(stored.id, null)).toBe(true);
            expect(await store.setReminderSent(stored.id, NOW)).toBe(true);
        });

        it("purge les demandes non confirmées, les adresses IP et les vieilles coordonnées", async () => {
            const store = makeStore();
            const purgeAt = new Date(NOW.getTime() + 72 * HOUR);
            const pointId = `marche-purge-${randomUUID()}`;
            // Demande jamais confirmée, il y a 72 h : supprimée.
            const stale = await savePending(store, NOW, HOUR, { pointId });
            // Demande d'il y a 30 h : gardée, mais son adresse IP est effacée.
            const recent = await savePending(store, new Date(purgeAt.getTime() - 30 * HOUR), 24 * HOUR, { pointId });
            // Commande retirée il y a plus de 3 ans : coordonnées effacées.
            const old = await savePending(store, NOW, 24 * HOUR, { pointId, date: "2023-12-20" });
            await store.confirm(old.tokenHash, new Date(NOW.getTime() + HOUR), 10);
            // Commande retirée il y a un peu moins de 3 ans : gardée telle quelle.
            const kept = await savePending(store, NOW, 24 * HOUR, { pointId, date: "2023-12-30" });
            await store.confirm(kept.tokenHash, new Date(NOW.getTime() + HOUR), 10);

            const result = await store.purge(purgeAt);
            expect(result.deleted).toBeGreaterThanOrEqual(1);
            expect(result.ipCleared).toBeGreaterThanOrEqual(1);
            expect(result.anonymized).toBeGreaterThanOrEqual(1);

            const remaining = await store.listOrders({ pointId });
            expect(remaining.map((order) => order.reference).sort()).toEqual(
                [recent.order.reference, old.order.reference, kept.order.reference].sort()
            );
            expect(await store.findByToken(stale.tokenHash)).toBeNull();
            const anonymized = remaining.find((order) => order.reference === old.order.reference)!;
            expect(anonymized.customer).toEqual({ name: "Client anonymisé", email: "", phone: "", note: "" });
            expect(anonymized.lines).toHaveLength(2);
            expect(anonymized.total).toBe(39.1);
            expect(remaining.find((order) => order.reference === kept.order.reference)?.customer.email).toBe(
                kept.order.customer.email
            );
            // L'adresse IP effacée ne compte plus dans les limites.
            expect(
                (await store.countRecentRequests({ ipHash: recent.ipHash, emailKey: "x", now: purgeAt })).byIp
            ).toBe(0);
        });

        /** Commande retirée, avec une demande d'avis envoyée à NOW. */
        async function reviewable(store: OrderStore, date?: string) {
            const sample = await savePending(store, NOW, 24 * HOUR, { date });
            await store.confirm(sample.tokenHash, NOW, 10);
            const { id } = (await store.findByToken(sample.tokenHash))!;
            await store.setPickupStatus(id, "retiree", NOW);
            const token = `avis-${randomUUID()}`;
            const order = (await store.requestReview(id, token, NOW))!;
            const slug = order.lines[0].slug;
            const input = { productSlug: slug, productName: order.lines[0].name, rating: 4, comment: "Très bon.", author: "Camille M." };
            return { order, token, slug, input };
        }

        it("ne demande un avis qu'une fois, et seulement pour une commande retirée", async () => {
            const store = makeStore();
            const { tokenHash } = await savePending(store);
            await store.confirm(tokenHash, NOW, 10);
            const { id } = (await store.findByToken(tokenHash))!;
            expect(await store.requestReview(id, `avis-${randomUUID()}`, NOW)).toBeNull();

            await store.setPickupStatus(id, "retiree", NOW);
            const tokens = [1, 2, 3].map(() => `avis-${randomUUID()}`);
            const results = await Promise.all(tokens.map((token) => store.requestReview(id, token, NOW)));
            expect(results.filter(Boolean)).toHaveLength(1);
            expect(results.find(Boolean)?.reviewRequestedAt).toEqual(NOW);

            // Envoi échoué : le lien ne sert plus et la demande peut repartir.
            const sent = tokens[results.findIndex(Boolean)];
            expect((await store.findByReviewToken(sent))?.order.id).toBe(id);
            await store.clearReviewRequest(id);
            expect(await store.findByReviewToken(sent)).toBeNull();
            expect(await store.requestReview(id, `avis-${randomUUID()}`, NOW)).not.toBeNull();
        });

        it("enregistre un avis par miel, tous ou aucun", async () => {
            const store = makeStore();
            const { order, token, slug, input } = await reviewable(store);
            expect(await store.addReviews(order, [input], NOW)).toBe(true);
            expect((await store.findByReviewToken(token))?.reviewedSlugs).toEqual([slug]);

            const other = { ...input, productSlug: order.lines[1].slug, productName: order.lines[1].name };
            expect(await store.addReviews(order, [other, input], NOW)).toBe(false);
            expect((await store.findByReviewToken(token))?.reviewedSlugs).toEqual([slug]);
        });

        it("n'affiche un avis qu'une fois publié, et le retire s'il est refusé", async () => {
            const store = makeStore();
            const { order, slug, input } = await reviewable(store);
            await store.addReviews(order, [input], NOW);
            const published = () => store.listReviews({ status: "publiee", productSlug: slug });
            expect(await published()).toEqual([]);

            const [pending] = await store.listReviews({ status: "en_attente", productSlug: slug });
            expect(pending).toMatchObject({
                ...input,
                pickupDate: order.pickup.date,
                createdAt: NOW,
                publishedAt: null,
                order: { reference: order.reference, customerEmail: order.customer.email },
            });
            const later = new Date(NOW.getTime() + HOUR);
            expect(await store.moderateReview(pending.id, { status: "publiee" }, later)).toMatchObject({ publishedAt: later });
            expect(await store.moderateReview(pending.id, { status: "publiee" }, later)).toBeNull();
            expect((await published()).map((review) => review.id)).toEqual([pending.id]);

            expect(await store.moderateReview(pending.id, { status: "refusee", reason: "hors-sujet" }, later)).toMatchObject({
                refusalReason: "hors-sujet",
                publishedAt: null,
            });
            expect(await published()).toEqual([]);
            expect(await store.moderateReview(randomUUID(), { status: "publiee" }, later)).toBeNull();
        });

        it("supprime les avis 3 ans après le retrait", async () => {
            const store = makeStore();
            const old = await reviewable(store, "2023-12-20");
            const recent = await reviewable(store, "2023-12-30");
            for (const { order, input } of [old, recent]) await store.addReviews(order, [input], NOW);
            await store.purge(new Date(NOW.getTime() + 72 * HOUR));
            expect(await store.listReviews({ status: "en_attente", productSlug: old.slug })).toEqual([]);
            expect(await store.listReviews({ status: "en_attente", productSlug: recent.slug })).toHaveLength(1);
        });

        it("enregistre une rétractation, la relie à sa commande et note la suite", async () => {
            const store = makeStore();
            const { order, tokenHash } = await savePending(store);
            await store.confirm(tokenHash, NOW, 10);
            const ipHash = `ip-${randomUUID()}`;
            const email = `Retour.${randomUUID()}@Example.fr`;
            const declaration = { name: "Camille Martin", email, ipHash };
            const known = await store.createWithdrawal({ ...declaration, reference: order.reference.toLowerCase(), now: NOW });
            const unknown = await store.createWithdrawal({
                ...declaration,
                reference: "commande du marché",
                now: new Date(NOW.getTime() + HOUR / 2),
            });

            const mine = async () => (await store.listWithdrawals()).filter((withdrawal) => withdrawal.email === email);
            expect((await mine()).map((withdrawal) => withdrawal.id)).toEqual([unknown, known]);
            const [last, first] = await mine();
            expect(last).toMatchObject({ order: null, reference: "commande du marché", acknowledgedAt: null, refundedAt: null });
            expect(first).toMatchObject({ name: "Camille Martin", createdAt: NOW });
            expect(first.order?.reference).toBe(order.reference);
            expect(first.order?.lines).toHaveLength(2);

            const emailKey = email.toLowerCase();
            expect(await store.countRecentWithdrawals({ ipHash, emailKey, now: new Date(NOW.getTime() + HOUR / 2) })).toEqual({ byIp: 2, byEmail: 2 });
            expect(await store.countRecentWithdrawals({ ipHash, emailKey, now: new Date(NOW.getTime() + 2 * HOUR) })).toEqual({ byIp: 0, byEmail: 2 });

            await store.setWithdrawalAcknowledged(known, NOW);
            expect(await store.setWithdrawalRefunded(known, NOW)).toBe(true);
            expect((await mine())[1]).toMatchObject({ acknowledgedAt: NOW, refundedAt: NOW });
            expect(await store.setWithdrawalRefunded(known, null)).toBe(true);
            expect((await mine())[1].refundedAt).toBeNull();
            expect(await store.setWithdrawalRefunded(randomUUID(), NOW)).toBe(false);
        });

        it("supprime les rétractations de plus de 3 ans et leurs adresses IP après 24 heures", async () => {
            const store = makeStore();
            const email = `purge.${randomUUID()}@example.fr`;
            const ipHash = `ip-${randomUUID()}`;
            const declare = (now: Date) => store.createWithdrawal({ name: "Camille Martin", email, reference: "RA-1", ipHash, now });
            await declare(new Date("2023-12-22T12:00:00Z"));
            const kept = await declare(new Date("2023-12-23T12:00:00Z"));

            const result = await store.purge(NOW);
            expect(result.withdrawals).toBeGreaterThanOrEqual(1);
            const left = (await store.listWithdrawals()).filter((withdrawal) => withdrawal.email === email);
            expect(left.map((withdrawal) => withdrawal.id)).toEqual([kept]);
            const byIp = (await store.countRecentWithdrawals({ ipHash, emailKey: email, now: new Date("2023-12-23T12:30:00Z") })).byIp;
            expect(byIp).toBe(0);
        });

        it("contient le catalogue de départ, dans l'ordre d'affichage", async () => {
            const products = await makeStore().listProducts();
            for (const seed of seedProducts) {
                expect(products.find((product) => product.slug === seed.slug)).toEqual(seed);
            }
            const positions = products.map((product) => product.position);
            expect(positions).toEqual([...positions].sort((a, b) => a - b));
        });

        it("ajoute et modifie un miel, sans changer son adresse ni la réutiliser", async () => {
            const store = makeStore();
            const product = sampleProduct();
            expect(await store.createProduct(product)).toBe(true);
            expect(await store.createProduct({ ...product, name: "Doublon" })).toBe(false);
            expect((await store.listProducts()).find((p) => p.slug === product.slug)).toEqual(product);

            const changed: CatalogProduct = {
                ...product,
                name: "Miel de test modifié",
                price: 12.3,
                badge: "nouveau",
                harvest: undefined,
                specs: { "Poids net": "250g", Origine: "Charente", DLUO: "24 mois" },
                nutrition: { Énergie: "320 kcal / 100g" },
                apiculteurNote: "Une note\nsur deux lignes.",
            };
            expect(await store.updateProduct(changed)).toBe(true);
            const stored = (await store.listProducts()).find((p) => p.slug === product.slug);
            expect(stored).toEqual(changed);
            // L'ordre des lignes de la fiche technique est gardé.
            expect(Object.keys(stored?.specs ?? {})).toEqual(["Poids net", "Origine", "DLUO"]);
            expect(await store.updateProduct(sampleProduct())).toBe(false);
            await store.deleteProduct(product.slug);
        });

        it("supprime un miel jamais commandé avec son stock, mais pas un miel commandé", async () => {
            const store = makeStore();
            const unused = sampleProduct();
            await store.createProduct(unused);
            await store.setStock(unused.slug, 5);
            expect(await store.deleteProduct(unused.slug)).toBe("deleted");
            expect((await store.listProducts()).some((p) => p.slug === unused.slug)).toBe(false);
            expect((await store.getAvailability({ from: "2026-12-01", to: "2026-12-31" })).stock[unused.slug]).toBeUndefined();
            expect(await store.deleteProduct(unused.slug)).toBe("not_found");

            const ordered = sampleProduct();
            await store.createProduct(ordered);
            await savePending(store, NOW, 24 * HOUR, { slugs: [ordered.slug, `autre-${randomUUID()}`] });
            expect(await store.deleteProduct(ordered.slug)).toBe("ordered");
            expect((await store.listProducts()).some((p) => p.slug === ordered.slug)).toBe(true);
        });

        it("contient les marchés de départ, dans l'ordre d'affichage", async () => {
            const points = await makeStore().listPickupPoints();
            for (const seed of seedPickupPoints) {
                expect(points.find((point) => point.id === seed.id)).toEqual(seed);
            }
            const positions = points.map((point) => point.position);
            expect(positions).toEqual([...positions].sort((a, b) => a - b));
        });

        it("ajoute et modifie un marché, sans changer son identifiant ni le réutiliser", async () => {
            const store = makeStore();
            const point = samplePickupPoint();
            expect(await store.createPickupPoint(point)).toBe(true);
            expect(await store.createPickupPoint({ ...point, name: "Doublon" })).toBe(false);
            expect((await store.listPickupPoints()).find((p) => p.id === point.id)).toEqual(point);

            const changed = { ...point, name: "Marché modifié", weekday: 5 as const, closes: "20:00", details: undefined };
            expect(await store.updatePickupPoint(changed)).toBe(true);
            expect((await store.listPickupPoints()).find((p) => p.id === point.id)).toEqual(changed);
            expect(await store.updatePickupPoint(samplePickupPoint())).toBe(false);
            expect(await store.deletePickupPoint(point.id)).toBe("deleted");
        });

        it("supprime un marché sans commande avec ses dates fermées, mais pas un marché commandé", async () => {
            const store = makeStore();
            const unused = samplePickupPoint();
            await store.createPickupPoint(unused);
            await store.addClosure({ pointId: unused.id, date: "2027-03-03", reason: "Test" });
            await store.setSlotCapacity(unused.id, 2);
            expect(await store.deletePickupPoint(unused.id)).toBe("deleted");
            expect((await store.listPickupPoints()).some((p) => p.id === unused.id)).toBe(false);
            expect((await store.listClosures("2027-01-01")).some((c) => c.pointId === unused.id)).toBe(false);
            expect((await store.getAvailability({ from: "2027-03-01", to: "2027-03-31" })).capacity[unused.id]).toBeUndefined();
            expect(await store.deletePickupPoint(unused.id)).toBe("not_found");

            const ordered = samplePickupPoint();
            await store.createPickupPoint(ordered);
            await savePending(store, NOW, 24 * HOUR, { pointId: ordered.id });
            expect(await store.deletePickupPoint(ordered.id)).toBe("ordered");
            expect((await store.listPickupPoints()).some((p) => p.id === ordered.id)).toBe(true);
        });

        it("enregistre la photo d'un miel et ignore la suppression d'une image du site", async () => {
            const store = makeStore();
            const url = await store.uploadProductImage("test-photo", { bytes: TINY_PNG, contentType: "image/png" });
            expect(url).toMatch(/^(https?:|data:image\/png)/);
            await store.deleteProductImage(url);
            await expect(store.deleteProductImage("/images/products/miel-acacia.jpg")).resolves.toBeUndefined();
        });
    });
}
