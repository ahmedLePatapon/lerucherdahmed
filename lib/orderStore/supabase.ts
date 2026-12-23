import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { REQUEST_LIMITS } from "@/lib/antiSpam";
import {
    unconfirmedResult,
    type ConfirmResult,
    type OrderStatus,
    type OrderStore,
    type PendingOrderInput,
    type StoredOrder,
} from "./types";

interface OrderItemRow {
    product_slug: string;
    product_name: string;
    weight: string;
    unit_price: number | string;
    quantity: number;
    line_total: number | string;
    position: number;
}

interface OrderRow {
    id: string;
    reference: string;
    status: OrderStatus;
    pickup_point_id: string;
    pickup_point_name: string;
    pickup_address: string;
    pickup_date: string;
    pickup_slot: string;
    customer_name: string;
    customer_email: string;
    customer_phone: string;
    customer_note: string;
    total: number | string;
    token_expires_at: string | null;
    created_at: string;
    confirmed_at: string | null;
    order_items: OrderItemRow[];
}

const ORDER_COLUMNS =
    "id, reference, status, pickup_point_id, pickup_point_name, pickup_address, pickup_date, pickup_slot, " +
    "customer_name, customer_email, customer_phone, customer_note, total, token_expires_at, created_at, confirmed_at, " +
    "order_items (product_slug, product_name, weight, unit_price, quantity, line_total, position)";

function toStoredOrder(row: OrderRow): StoredOrder {
    return {
        id: row.id,
        reference: row.reference,
        status: row.status,
        lines: [...row.order_items]
            .sort((a, b) => a.position - b.position)
            .map((item) => ({
                slug: item.product_slug,
                name: item.product_name,
                weight: item.weight,
                unitPrice: Number(item.unit_price),
                quantity: item.quantity,
                total: Number(item.line_total),
            })),
        total: Number(row.total),
        pickup: {
            point: { id: row.pickup_point_id, name: row.pickup_point_name, address: row.pickup_address },
            date: row.pickup_date,
            slot: row.pickup_slot,
        },
        customer: {
            name: row.customer_name,
            email: row.customer_email,
            phone: row.customer_phone,
            note: row.customer_note,
        },
        createdAt: new Date(row.created_at),
        confirmedAt: row.confirmed_at ? new Date(row.confirmed_at) : null,
        tokenExpiresAt: row.token_expires_at ? new Date(row.token_expires_at) : null,
    };
}

function fail(action: string, error: { message: string }): never {
    throw new Error(`Supabase (${action}) : ${error.message}`);
}

/** Commandes enregistrées dans Supabase (Postgres). À n'utiliser que côté serveur. */
export class SupabaseOrderStore implements OrderStore {
    constructor(private readonly db: SupabaseClient) {}

    static fromCredentials(url: string, secretKey: string): SupabaseOrderStore {
        return new SupabaseOrderStore(
            createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } })
        );
    }

    async createPendingOrder({ order, tokenHash, tokenExpiresAt, ipHash, now }: PendingOrderInput): Promise<void> {
        const { error } = await this.db.rpc("create_pending_order", {
            p_order: {
                reference: order.reference,
                pickup_point_id: order.pickup.point.id,
                pickup_point_name: order.pickup.point.name,
                pickup_address: order.pickup.point.address,
                pickup_date: order.pickup.date,
                pickup_slot: order.pickup.slot,
                customer_name: order.customer.name,
                customer_email: order.customer.email,
                customer_phone: order.customer.phone,
                customer_note: order.customer.note,
                total: order.total,
                confirmation_token_hash: tokenHash,
                token_expires_at: tokenExpiresAt.toISOString(),
                request_ip_hash: ipHash,
                created_at: now.toISOString(),
            },
            p_items: order.lines.map((line) => ({
                product_slug: line.slug,
                product_name: line.name,
                weight: line.weight,
                unit_price: line.unitPrice,
                quantity: line.quantity,
                line_total: line.total,
            })),
        });
        if (error) fail("enregistrement de la commande", error);
    }

    async countRecentRequests({ ipHash, emailKey, now }: { ipHash: string; emailKey: string; now: Date }) {
        const since = (windowMs: number) => new Date(now.getTime() - windowMs).toISOString();
        const [byIp, byEmail] = await Promise.all([
            this.db
                .from("orders")
                .select("id", { count: "exact", head: true })
                .eq("request_ip_hash", ipHash)
                .gte("created_at", since(REQUEST_LIMITS.ipWindowMs)),
            this.db
                .from("orders")
                .select("id", { count: "exact", head: true })
                .eq("customer_email_key", emailKey)
                .gte("created_at", since(REQUEST_LIMITS.emailWindowMs)),
        ]);
        if (byIp.error) fail("comptage par IP", byIp.error);
        if (byEmail.error) fail("comptage par e-mail", byEmail.error);
        return { byIp: byIp.count ?? 0, byEmail: byEmail.count ?? 0 };
    }

    async findByToken(tokenHash: string): Promise<StoredOrder | null> {
        const { data, error } = await this.db
            .from("orders")
            .select(ORDER_COLUMNS)
            .eq("confirmation_token_hash", tokenHash)
            .maybeSingle<OrderRow>();
        if (error) fail("lecture de la commande", error);
        return data ? toStoredOrder(data) : null;
    }

    async confirm(tokenHash: string, now: Date): Promise<ConfirmResult> {
        // Une seule requête UPDATE … WHERE status = 'en_attente' : Postgres garantit
        // qu'un seul des clics simultanés passe.
        const { data, error } = await this.db
            .from("orders")
            .update({ status: "confirmee", confirmed_at: now.toISOString() })
            .eq("confirmation_token_hash", tokenHash)
            .eq("status", "en_attente")
            .gt("token_expires_at", now.toISOString())
            .select(ORDER_COLUMNS)
            .returns<OrderRow[]>();
        if (error) fail("confirmation de la commande", error);
        if (data && data.length === 1) return { kind: "confirmed", order: toStoredOrder(data[0]) };
        return unconfirmedResult(await this.findByToken(tokenHash), now);
    }
}
