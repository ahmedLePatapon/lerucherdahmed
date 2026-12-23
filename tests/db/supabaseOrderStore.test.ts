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

    it("n'expose pas les commandes avec la clé publique", async () => {
        const orders = await visitor.from("orders").select("*").limit(1);
        expect(orders.error?.message ?? "").toMatch(/permission denied/);
        const items = await visitor.from("order_items").select("*").limit(1);
        expect(items.error?.message ?? "").toMatch(/permission denied/);
    });

    it("ne laisse pas créer de commande avec la clé publique", async () => {
        const { error } = await visitor.rpc("create_pending_order", { p_order: {}, p_items: [] });
        expect(error?.message ?? "").toMatch(/permission denied/);
    });
});
