import { describe, expect, it } from "vitest";
import { getOrderStore } from "@/lib/orderStore";
import { MemoryOrderStore } from "@/lib/orderStore/memory";
import { SupabaseOrderStore } from "@/lib/orderStore/supabase";
import { createConfirmationToken, hashConfirmationToken } from "@/lib/orderStore/token";
import { tokenState, type StoredOrder } from "@/lib/orderStore/types";
import { sampleOrder } from "../support/fixtures";
import { orderStoreContract } from "../support/orderStoreContract";

orderStoreContract("mémoire", () => new MemoryOrderStore());

describe("lien de confirmation", () => {
    it("est aléatoire, et seule son empreinte est stockée", () => {
        const first = createConfirmationToken();
        const second = createConfirmationToken();
        expect(first.token).not.toBe(second.token);
        expect(first.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
        expect(first.hash).toBe(hashConfirmationToken(first.token));
        expect(first.hash).not.toContain(first.token);
    });
});

describe("tokenState", () => {
    const now = new Date("2026-12-23T09:00:00Z");
    const stored = (overrides: Partial<StoredOrder>): StoredOrder => ({
        ...sampleOrder().order,
        id: "1",
        status: "en_attente",
        createdAt: now,
        confirmedAt: null,
        tokenExpiresAt: new Date(now.getTime() + 1000),
        reminderSentAt: null,
        reviewRequestedAt: null,
        discountPercent: 0,
        ...overrides,
    });

    it("distingue un lien en attente, expiré, déjà utilisé ou annulé", () => {
        expect(tokenState(null, now)).toBe("invalid");
        expect(tokenState(stored({}), now)).toBe("pending");
        expect(tokenState(stored({ tokenExpiresAt: now }), now)).toBe("expired");
        expect(tokenState(stored({ status: "expiree" }), now)).toBe("expired");
        expect(tokenState(stored({ status: "confirmee" }), now)).toBe("already");
        expect(tokenState(stored({ status: "retiree" }), now)).toBe("already");
        expect(tokenState(stored({ status: "annulee" }), now)).toBe("invalid");
    });
});

describe("getOrderStore", () => {
    it("utilise Supabase quand l'URL et la clé secrète sont définies", () => {
        const env = { NEXT_PUBLIC_SUPABASE_URL: "https://exemple.supabase.co", SUPABASE_SECRET_KEY: "sb_secret_x" };
        expect(getOrderStore(env)).toBeInstanceOf(SupabaseOrderStore);
    });

    it("garde les commandes en mémoire en développement et dans les tests", () => {
        expect(getOrderStore({ NODE_ENV: "development" })).toBeInstanceOf(MemoryOrderStore);
        expect(getOrderStore({ NODE_ENV: "production", ORDER_EMAIL_DRY_RUN: "1" })).toBeInstanceOf(MemoryOrderStore);
    });

    it("n'enregistre rien en production sans base de données", () => {
        expect(getOrderStore({ NODE_ENV: "production" })).toBeNull();
    });
});
