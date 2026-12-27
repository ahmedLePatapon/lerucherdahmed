import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { SupabaseOrderStore } from "@/lib/orderStore/supabase";
import { TINY_PNG } from "../support/fixtures";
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

    it.each(["orders", "order_items", "stock", "closures", "pickup_capacity", "products", "pickup_points", "reviews", "withdrawals"])(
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

    it("ne laisse ni supprimer un miel ou un marché ni envoyer de photo avec la clé publique", async () => {
        const deleted = await visitor.rpc("delete_product", { p_slug: "miel-acacia" });
        expect(deleted.error?.message ?? "").toMatch(/permission denied/);
        const deletedPoint = await visitor.rpc("delete_pickup_point", { p_id: "marche-1" });
        expect(deletedPoint.error?.message ?? "").toMatch(/permission denied/);
        const upload = await visitor.storage.from("produits").upload("intrus.png", TINY_PNG, { contentType: "image/png" });
        expect(upload.error).not.toBeNull();
    });
});

describe("photos des produits", () => {
    it("sont publiques une fois envoyées, puis supprimées", async () => {
        const store = SupabaseOrderStore.fromCredentials(url, secretKey);
        const photo = await store.uploadProductImage("test-photo", { bytes: TINY_PNG, contentType: "image/png" });
        expect(photo).toMatch(/\/storage\/v1\/object\/public\/produits\/test-photo\/[0-9a-f-]+\.png$/);
        const served = await fetch(photo);
        expect(served.status).toBe(200);
        expect(served.headers.get("content-type")).toBe("image/png");

        await store.deleteProductImage(photo);
        expect((await fetch(photo)).ok).toBe(false);
    });
});
