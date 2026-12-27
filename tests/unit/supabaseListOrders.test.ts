import { createClient } from "@supabase/supabase-js";
import { expect, it } from "vitest";
import { SupabaseOrderStore } from "@/lib/orderStore/supabase";

it("lit toutes les commandes, même au-delà de 1 000 lignes par réponse", async () => {
    const rows = Array.from({ length: 2_300 }, (_, index) => ({ id: String(index), order_items: [], created_at: "2026-12-27T10:00:00Z" }));
    const fakeFetch = async (input: RequestInfo | URL) => {
        const params = new URL(input instanceof Request ? input.url : input).searchParams;
        const offset = Number(params.get("offset") ?? 0);
        const limit = Math.min(Number(params.get("limit") ?? 1_000), 1_000);
        return Response.json(rows.slice(offset, offset + limit));
    };
    const store = new SupabaseOrderStore(createClient("http://supabase.test", "cle", { global: { fetch: fakeFetch } }));

    const orders = await store.listOrders({});
    expect(orders.map((order) => order.id)).toEqual(rows.map((row) => row.id));
});
