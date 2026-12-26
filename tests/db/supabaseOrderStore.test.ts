import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { SupabaseOrderStore } from "@/lib/orderStore/supabase";
import { orderStoreContract } from "../support/orderStoreContract";

/**
 * Tests contre une vraie base Supabase locale (npm run db:start).
 * Les clés viennent de `supabase status -o env` (voir la CI).
 */
const url = process.env.SUPABASE_TEST_URL;
const secretKey = process.env.SUPABASE_TEST_SECRET_KEY;
const anonKey = process.env.SUPABASE_TEST_ANON_KEY;

if (!url || !secretKey || !anonKey) {
    throw new Error("Définissez SUPABASE_TEST_URL, SUPABASE_TEST_SECRET_KEY et SUPABASE_TEST_ANON_KEY (Supabase local).");
}

orderStoreContract("Supabase", () => SupabaseOrderStore.fromCredentials(url, secretKey));

describe("sécurité de la base", () => {
    const visitor = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });

    it.each(["orders", "order_items", "stock", "closures", "pickup_capacity"])(
        "n'expose pas la table %s avec la clé publique",
        async (table) => {
            const read = await visitor.from(table).select("*").limit(1);
            expect(read.error?.message ?? "").toMatch(/permission denied/);
            const write = await visitor.from(table).insert({});
            expect(write.error?.message ?? "").toMatch(/permission denied/);
        }
    );

    it("ne laisse ni créer, ni confirmer, ni annuler, ni purger de commande avec la clé publique", async () => {
        const created = await visitor.rpc("create_pending_order", { p_order: {}, p_items: [] });
        expect(created.error?.message ?? "").toMatch(/permission denied/);
        const confirmed = await visitor.rpc("confirm_order", {
            p_token_hash: "x",
            p_now: new Date().toISOString(),
            p_default_capacity: 1,
        });
        expect(confirmed.error?.message ?? "").toMatch(/permission denied/);
        const cancelled = await visitor.rpc("cancel_order", {
            p_order_id: "00000000-0000-0000-0000-000000000000",
            p_now: new Date().toISOString(),
        });
        expect(cancelled.error?.message ?? "").toMatch(/permission denied/);
        const purged = await visitor.rpc("purge_personal_data", { p_now: new Date().toISOString() });
        expect(purged.error?.message ?? "").toMatch(/permission denied/);
    });
});
