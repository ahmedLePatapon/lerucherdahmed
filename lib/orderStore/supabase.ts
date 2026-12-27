import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { REQUEST_LIMITS } from "@/lib/antiSpam";
import { BOOKED_STATUSES, slotKey, type Availability } from "@/lib/availability";
import type { StoredPickupPoint, Weekday } from "@/lib/data/pickup";
import type { CatalogProduct, ProductBadge, ProductSeason, ProductTaste } from "@/lib/data/products";
import { parisToday, subtractYears } from "@/lib/parisTime";
import { REVIEW_RETENTION_YEARS, type RefusalReason, type ReviewInput, type ReviewStatus, type StoredReview } from "@/lib/reviews";
import {
    DISCOUNTABLE_STATUSES,
    PICKUP_TRANSITIONS,
    type CancelResult,
    type Closure,
    type ConfirmResult,
    type DeleteProductResult,
    type OrderFilter,
    type OrderStatus,
    type OrderStore,
    type PickupStatus,
    type PurgeResult,
    type PendingOrderInput,
    type ProductImage,
    type ReviewDecision,
    type ReviewFilter,
    type StoredOrder,
    type Withdrawal,
    type WithdrawalInput,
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
    reminder_sent_at: string | null;
    discount_percent: number;
    review_requested_at: string | null;
    order_items: OrderItemRow[];
}

const ORDER_COLUMNS =
    "id, reference, status, pickup_point_id, pickup_point_name, pickup_address, pickup_date, pickup_slot, " +
    "customer_name, customer_email, customer_phone, customer_note, total, token_expires_at, created_at, confirmed_at, reminder_sent_at, discount_percent, review_requested_at, " +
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
        reminderSentAt: row.reminder_sent_at ? new Date(row.reminder_sent_at) : null,
        discountPercent: row.discount_percent ?? 0,
        reviewRequestedAt: row.review_requested_at ? new Date(row.review_requested_at) : null,
    };
}

interface ReviewRow {
    id: string;
    product_slug: string;
    product_name: string;
    pickup_date: string;
    author: string;
    rating: number;
    comment: string;
    status: ReviewStatus;
    refusal_reason: RefusalReason | null;
    created_at: string;
    published_at: string | null;
    orders: { reference: string; customer_name: string; customer_email: string };
}

const REVIEW_COLUMNS =
    "id, product_slug, product_name, pickup_date, author, rating, comment, status, refusal_reason, created_at, published_at, " +
    "orders!inner (reference, customer_name, customer_email)";

function toStoredReview(row: ReviewRow): StoredReview {
    return {
        id: row.id,
        productSlug: row.product_slug,
        productName: row.product_name,
        pickupDate: row.pickup_date,
        author: row.author,
        rating: row.rating,
        comment: row.comment,
        status: row.status,
        refusalReason: row.refusal_reason,
        createdAt: new Date(row.created_at),
        publishedAt: row.published_at ? new Date(row.published_at) : null,
        order: {
            reference: row.orders.reference,
            customerName: row.orders.customer_name,
            customerEmail: row.orders.customer_email,
        },
    };
}

interface WithdrawalRow {
    id: string;
    customer_name: string;
    customer_email: string;
    order_reference: string;
    created_at: string;
    acknowledged_at: string | null;
    refunded_at: string | null;
    orders: OrderRow | null;
}

function toWithdrawal(row: WithdrawalRow): Withdrawal {
    return {
        id: row.id,
        name: row.customer_name,
        email: row.customer_email,
        reference: row.order_reference,
        order: row.orders ? toStoredOrder(row.orders) : null,
        createdAt: new Date(row.created_at),
        acknowledgedAt: row.acknowledged_at ? new Date(row.acknowledged_at) : null,
        refundedAt: row.refunded_at ? new Date(row.refunded_at) : null,
    };
}

interface ProductRow {
    slug: string;
    name: string;
    price: number | string;
    weight: string;
    short_description: string;
    description: string;
    image: string;
    badge: ProductBadge | null;
    harvest: string | null;
    usage: string | null;
    season: ProductSeason | null;
    taste: ProductTaste | null;
    specs: { label: string; value: string }[];
    nutrition: { label: string; value: string }[];
    beekeeper_note: string | null;
    featured: boolean;
    visible: boolean;
    position: number;
}

const PRODUCT_COLUMNS =
    "slug, name, price, weight, short_description, description, image, badge, harvest, usage, season, taste, " +
    "specs, nutrition, beekeeper_note, featured, visible, position";

/** Dossier (bucket) des photos des produits. */
const IMAGE_BUCKET = "produits";

const IMAGE_EXTENSIONS: Record<ProductImage["contentType"], string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
};

/** Les listes ordonnées de la base deviennent des tableaux « libellé → valeur ». */
function toRecord(pairs: { label: string; value: string }[]): Record<string, string> | undefined {
    return pairs.length > 0 ? Object.fromEntries(pairs.map(({ label, value }) => [label, value])) : undefined;
}

function toPairs(record: Record<string, string> | undefined): { label: string; value: string }[] {
    return Object.entries(record ?? {}).map(([label, value]) => ({ label, value }));
}

function toCatalogProduct(row: ProductRow): CatalogProduct {
    return {
        slug: row.slug,
        name: row.name,
        price: Number(row.price),
        weight: row.weight,
        shortDescription: row.short_description,
        description: row.description,
        image: row.image,
        badge: row.badge ?? undefined,
        harvest: row.harvest ?? undefined,
        usage: row.usage ?? undefined,
        season: row.season ?? undefined,
        taste: row.taste ?? undefined,
        specs: toRecord(row.specs),
        nutrition: toRecord(row.nutrition),
        apiculteurNote: row.beekeeper_note ?? undefined,
        featured: row.featured,
        visible: row.visible,
        position: row.position,
    };
}

function toProductRow(product: CatalogProduct): ProductRow {
    return {
        slug: product.slug,
        name: product.name,
        price: product.price,
        weight: product.weight,
        short_description: product.shortDescription,
        description: product.description,
        image: product.image,
        badge: product.badge ?? null,
        harvest: product.harvest ?? null,
        usage: product.usage ?? null,
        season: product.season ?? null,
        taste: product.taste ?? null,
        specs: toPairs(product.specs),
        nutrition: toPairs(product.nutrition),
        beekeeper_note: product.apiculteurNote ?? null,
        featured: product.featured,
        visible: product.visible,
        position: product.position,
    };
}

interface PickupPointRow {
    id: string;
    name: string;
    address: string;
    weekday: number;
    opens: string;
    closes: string;
    slot_minutes: number;
    details: string | null;
    visible: boolean;
    position: number;
}

const PICKUP_POINT_COLUMNS = "id, name, address, weekday, opens, closes, slot_minutes, details, visible, position";

function toPickupPoint(row: PickupPointRow): StoredPickupPoint {
    return {
        id: row.id,
        name: row.name,
        address: row.address,
        weekday: row.weekday as Weekday,
        opens: row.opens,
        closes: row.closes,
        slotMinutes: row.slot_minutes,
        details: row.details ?? undefined,
        visible: row.visible,
        position: row.position,
    };
}

function toPickupPointRow(point: StoredPickupPoint): PickupPointRow {
    return {
        id: point.id,
        name: point.name,
        address: point.address,
        weekday: point.weekday,
        opens: point.opens,
        closes: point.closes,
        slot_minutes: point.slotMinutes,
        details: point.details ?? null,
        visible: point.visible,
        position: point.position,
    };
}

/** Supabase renvoie au plus 1 000 lignes par requête (réglage « max_rows »). */
const PAGE_SIZE = 1000;

/** Code Postgres d'une valeur unique déjà prise. */
const UNIQUE_VIOLATION = "23505";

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

    async confirm(tokenHash: string, now: Date, defaultCapacity: number): Promise<ConfirmResult> {
        // Toutes les vérifications et le décompte du stock se font dans une
        // seule transaction Postgres (fonction confirm_order).
        const { data: kind, error } = await this.db.rpc("confirm_order", {
            p_token_hash: tokenHash,
            p_now: now.toISOString(),
            p_default_capacity: defaultCapacity,
        });
        if (error) fail("confirmation de la commande", error);

        if (kind === "confirmed" || kind === "already") {
            const order = await this.findByToken(tokenHash);
            if (!order) throw new Error("Supabase : commande confirmée introuvable.");
            return { kind, order };
        }
        if (kind === "expired" || kind === "invalid" || kind === "closed" || kind === "full" || kind === "sold_out") {
            return { kind };
        }
        throw new Error(`Supabase : résultat de confirmation inattendu (${String(kind)}).`);
    }

    async getAvailability({ from, to }: { from: string; to: string }): Promise<Availability> {
        const [closures, booked, stock, capacity] = await Promise.all([
            this.db.from("closures").select("point_id, date").gte("date", from).lte("date", to),
            this.db
                .from("orders")
                .select("pickup_point_id, pickup_date, pickup_slot")
                .in("status", [...BOOKED_STATUSES])
                .gte("pickup_date", from)
                .lte("pickup_date", to),
            this.db.from("stock").select("product_slug, quantity"),
            this.db.from("pickup_capacity").select("point_id, max_orders_per_slot"),
        ]);
        for (const [action, result] of [
            ["dates fermées", closures],
            ["créneaux pris", booked],
            ["stock", stock],
            ["capacités", capacity],
        ] as const) {
            if (result.error) fail(`lecture des ${action}`, result.error);
        }

        const bookedBySlot: Record<string, number> = {};
        for (const row of booked.data ?? []) {
            const key = slotKey(row.pickup_point_id, row.pickup_date, row.pickup_slot);
            bookedBySlot[key] = (bookedBySlot[key] ?? 0) + 1;
        }
        return {
            closures: (closures.data ?? []).map((row) => ({ pointId: row.point_id, date: row.date })),
            booked: bookedBySlot,
            capacity: Object.fromEntries((capacity.data ?? []).map((row) => [row.point_id, row.max_orders_per_slot])),
            stock: Object.fromEntries((stock.data ?? []).map((row) => [row.product_slug, row.quantity])),
        };
    }

    async setStock(productSlug: string, quantity: number | null): Promise<void> {
        const { error } =
            quantity === null
                ? await this.db.from("stock").delete().eq("product_slug", productSlug)
                : await this.db
                      .from("stock")
                      .upsert({ product_slug: productSlug, quantity, updated_at: new Date().toISOString() });
        if (error) fail("mise à jour du stock", error);
    }

    async addClosure({ pointId, date, reason = "" }: { pointId: string; date: string; reason?: string }): Promise<void> {
        const { error } = await this.db.from("closures").upsert({ point_id: pointId, date, reason });
        if (error) fail("fermeture d'une date", error);
    }

    async removeClosure(pointId: string, date: string): Promise<void> {
        const { error } = await this.db.from("closures").delete().eq("point_id", pointId).eq("date", date);
        if (error) fail("réouverture d'une date", error);
    }

    async setSlotCapacity(pointId: string, maxOrdersPerSlot: number | null): Promise<void> {
        const { error } =
            maxOrdersPerSlot === null
                ? await this.db.from("pickup_capacity").delete().eq("point_id", pointId)
                : await this.db
                      .from("pickup_capacity")
                      .upsert({ point_id: pointId, max_orders_per_slot: maxOrdersPerSlot });
        if (error) fail("capacité des créneaux", error);
    }

    async listOrders({ from, to, statuses, pointId }: OrderFilter): Promise<StoredOrder[]> {
        const orders: StoredOrder[] = [];
        for (;;) {
            let query = this.db.from("orders").select(ORDER_COLUMNS);
            if (from) query = query.gte("pickup_date", from);
            if (to) query = query.lte("pickup_date", to);
            if (statuses) query = query.in("status", [...statuses]);
            if (pointId) query = query.eq("pickup_point_id", pointId);
            const { data, error } = await query
                .order("pickup_date")
                .order("pickup_slot")
                .order("created_at")
                // Ordre complet : une commande ne peut ni manquer ni revenir d'une page à l'autre.
                .order("id")
                .range(orders.length, orders.length + PAGE_SIZE - 1)
                .returns<OrderRow[]>();
            if (error) fail("liste des commandes", error);
            const page = data ?? [];
            orders.push(...page.map(toStoredOrder));
            if (page.length < PAGE_SIZE) return orders;
        }
    }

    async setPickupStatus(orderId: string, status: PickupStatus, now: Date): Promise<boolean> {
        // Le filtre sur le statut actuel rend la mise à jour sûre même si deux onglets cliquent en même temps.
        const { data, error } = await this.db
            .from("orders")
            .update({ status, status_changed_at: now.toISOString() })
            .eq("id", orderId)
            .in("status", [...PICKUP_TRANSITIONS[status]])
            .select("id");
        if (error) fail("statut de la commande", error);
        return (data ?? []).length === 1;
    }

    async setDiscount(orderId: string, percent: number): Promise<boolean> {
        const { data, error } = await this.db
            .from("orders")
            .update({ discount_percent: percent })
            .eq("id", orderId)
            .in("status", [...DISCOUNTABLE_STATUSES])
            .select("id");
        if (error) fail("remise de la commande", error);
        return (data ?? []).length === 1;
    }

    async cancelOrder(orderId: string, now: Date): Promise<CancelResult> {
        const { data: kind, error } = await this.db.rpc("cancel_order", {
            p_order_id: orderId,
            p_now: now.toISOString(),
        });
        if (error) fail("annulation de la commande", error);

        if (kind === "cancelled") {
            const { data, error: readError } = await this.db
                .from("orders")
                .select(ORDER_COLUMNS)
                .eq("id", orderId)
                .single<OrderRow>();
            if (readError) fail("lecture de la commande annulée", readError);
            return { kind, order: toStoredOrder(data) };
        }
        if (kind === "already" || kind === "not_cancellable" || kind === "not_found") return { kind };
        throw new Error(`Supabase : résultat d'annulation inattendu (${String(kind)}).`);
    }

    async listClosures(from: string): Promise<Closure[]> {
        const { data, error } = await this.db
            .from("closures")
            .select("point_id, date, reason")
            .gte("date", from)
            .order("date")
            .order("point_id");
        if (error) fail("liste des dates fermées", error);
        return (data ?? []).map((row) => ({ pointId: row.point_id, date: row.date, reason: row.reason }));
    }

    async setCancelToken(orderId: string, tokenHash: string): Promise<void> {
        const { error } = await this.db.from("orders").update({ cancel_token_hash: tokenHash }).eq("id", orderId);
        if (error) fail("lien d'annulation", error);
    }

    async findByCancelToken(tokenHash: string): Promise<StoredOrder | null> {
        const { data, error } = await this.db
            .from("orders")
            .select(ORDER_COLUMNS)
            .eq("cancel_token_hash", tokenHash)
            .maybeSingle<OrderRow>();
        if (error) fail("lecture de la commande à annuler", error);
        return data ? toStoredOrder(data) : null;
    }

    async setReminderSent(orderId: string, at: Date | null): Promise<boolean> {
        let query = this.db
            .from("orders")
            .update({ reminder_sent_at: at?.toISOString() ?? null })
            .eq("id", orderId);
        // Ne note l'envoi que s'il n'est pas déjà noté : un seul rappel, même si la tâche tourne deux fois.
        if (at) query = query.is("reminder_sent_at", null);
        const { data, error } = await query.select("id");
        if (error) fail("rappel de la veille", error);
        return (data ?? []).length === 1;
    }

    async requestReview(orderId: string, tokenHash: string, now: Date): Promise<StoredOrder | null> {
        // Les filtres rendent la mise à jour sûre : deux clics n'envoient qu'une demande.
        const { data, error } = await this.db
            .from("orders")
            .update({ review_token_hash: tokenHash, review_requested_at: now.toISOString() })
            .eq("id", orderId)
            .eq("status", "retiree")
            .neq("customer_email", "")
            .is("review_requested_at", null)
            .select(ORDER_COLUMNS)
            .maybeSingle<OrderRow>();
        if (error) fail("demande d'avis", error);
        return data ? toStoredOrder(data) : null;
    }

    async clearReviewRequest(orderId: string): Promise<void> {
        const { error } = await this.db
            .from("orders")
            .update({ review_token_hash: null, review_requested_at: null })
            .eq("id", orderId);
        if (error) fail("retrait de la demande d'avis", error);
    }

    async findByReviewToken(tokenHash: string): Promise<{ order: StoredOrder; reviewedSlugs: string[] } | null> {
        const { data, error } = await this.db
            .from("orders")
            .select(ORDER_COLUMNS)
            .eq("review_token_hash", tokenHash)
            .maybeSingle<OrderRow>();
        if (error) fail("lecture de la commande à noter", error);
        if (!data) return null;
        const { data: reviews, error: reviewsError } = await this.db
            .from("reviews")
            .select("product_slug")
            .eq("order_id", data.id);
        if (reviewsError) fail("lecture des avis de la commande", reviewsError);
        return { order: toStoredOrder(data), reviewedSlugs: (reviews ?? []).map((review) => review.product_slug) };
    }

    async addReviews(order: StoredOrder, reviews: ReviewInput[], now: Date): Promise<boolean> {
        // Un seul « insert » : si un miel est déjà noté, aucun avis n'est enregistré.
        const { error } = await this.db.from("reviews").insert(
            reviews.map((review) => ({
                order_id: order.id,
                product_slug: review.productSlug,
                product_name: review.productName,
                pickup_date: order.pickup.date,
                author: review.author,
                rating: review.rating,
                comment: review.comment,
                created_at: now.toISOString(),
            }))
        );
        if (error?.code === UNIQUE_VIOLATION) return false;
        if (error) fail("enregistrement des avis", error);
        return true;
    }

    async listReviews({ status, productSlug }: ReviewFilter): Promise<StoredReview[]> {
        let query = this.db.from("reviews").select(REVIEW_COLUMNS).eq("status", status);
        if (productSlug) query = query.eq("product_slug", productSlug);
        const { data, error } = await query
            .order("published_at", { ascending: false })
            .order("created_at", { ascending: false })
            .returns<ReviewRow[]>();
        if (error) fail("lecture des avis", error);
        return (data ?? []).map(toStoredReview);
    }

    async moderateReview(reviewId: string, decision: ReviewDecision, now: Date): Promise<StoredReview | null> {
        const { data, error } = await this.db
            .from("reviews")
            .update({
                status: decision.status,
                refusal_reason: decision.status === "refusee" ? decision.reason : null,
                published_at: decision.status === "publiee" ? now.toISOString() : null,
            })
            .eq("id", reviewId)
            .neq("status", decision.status)
            .select(REVIEW_COLUMNS)
            .maybeSingle<ReviewRow>();
        if (error) fail("validation d'un avis", error);
        return data ? toStoredReview(data) : null;
    }

    async createWithdrawal({ name, email, reference, ipHash, now }: WithdrawalInput): Promise<string> {
        const order = await this.db.from("orders").select("id").eq("reference", reference.toUpperCase()).maybeSingle();
        if (order.error) fail("commande de la rétractation", order.error);
        const { data, error } = await this.db
            .from("withdrawals")
            .insert({
                customer_name: name,
                customer_email: email,
                order_reference: reference,
                order_id: order.data?.id ?? null,
                request_ip_hash: ipHash,
                created_at: now.toISOString(),
            })
            .select("id")
            .single();
        if (error) fail("enregistrement de la rétractation", error);
        return data.id;
    }

    async countRecentWithdrawals({ ipHash, emailKey, now }: { ipHash: string; emailKey: string; now: Date }) {
        const recent = (column: string, value: string, windowMs: number) =>
            this.db
                .from("withdrawals")
                .select("id", { count: "exact", head: true })
                .eq(column, value)
                .gte("created_at", new Date(now.getTime() - windowMs).toISOString());
        const [byIp, byEmail] = await Promise.all([
            recent("request_ip_hash", ipHash, REQUEST_LIMITS.ipWindowMs),
            recent("customer_email_key", emailKey, REQUEST_LIMITS.emailWindowMs),
        ]);
        if (byIp.error) fail("rétractations par IP", byIp.error);
        if (byEmail.error) fail("rétractations par e-mail", byEmail.error);
        return { byIp: byIp.count ?? 0, byEmail: byEmail.count ?? 0 };
    }

    async setWithdrawalAcknowledged(id: string, at: Date): Promise<void> {
        const { error } = await this.db.from("withdrawals").update({ acknowledged_at: at.toISOString() }).eq("id", id);
        if (error) fail("accusé de réception de la rétractation", error);
    }

    async setWithdrawalRefunded(id: string, at: Date | null): Promise<boolean> {
        const { data, error } = await this.db
            .from("withdrawals")
            .update({ refunded_at: at?.toISOString() ?? null })
            .eq("id", id)
            .select("id");
        if (error) fail("remboursement de la rétractation", error);
        return (data ?? []).length > 0;
    }

    async listWithdrawals(): Promise<Withdrawal[]> {
        const withdrawals: Withdrawal[] = [];
        for (;;) {
            const { data, error } = await this.db
                .from("withdrawals")
                .select(`id, customer_name, customer_email, order_reference, created_at, acknowledged_at, refunded_at, orders (${ORDER_COLUMNS})`)
                .order("created_at", { ascending: false })
                .order("id")
                .range(withdrawals.length, withdrawals.length + PAGE_SIZE - 1)
                .returns<WithdrawalRow[]>();
            if (error) fail("liste des rétractations", error);
            const page = data ?? [];
            withdrawals.push(...page.map(toWithdrawal));
            if (page.length < PAGE_SIZE) return withdrawals;
        }
    }

    async purge(now: Date): Promise<PurgeResult> {
        const { error: reviewsError } = await this.db
            .from("reviews")
            .delete()
            .lt("pickup_date", subtractYears(parisToday(now), REVIEW_RETENTION_YEARS));
        if (reviewsError) fail("purge des avis", reviewsError);
        const { data, error } = await this.db.rpc("purge_personal_data", { p_now: now.toISOString() });
        if (error) fail("purge des données personnelles", error);
        const result = data as Partial<PurgeResult> | null;
        return {
            deleted: result?.deleted ?? 0,
            ipCleared: result?.ipCleared ?? 0,
            anonymized: result?.anonymized ?? 0,
            withdrawals: result?.withdrawals ?? 0,
        };
    }

    async listProducts(): Promise<CatalogProduct[]> {
        const { data, error } = await this.db
            .from("products")
            .select(PRODUCT_COLUMNS)
            .order("position")
            .order("name")
            .returns<ProductRow[]>();
        if (error) fail("lecture du catalogue", error);
        return (data ?? []).map(toCatalogProduct);
    }

    async createProduct(product: CatalogProduct): Promise<boolean> {
        const { error } = await this.db.from("products").insert(toProductRow(product));
        if (error?.code === UNIQUE_VIOLATION) return false;
        if (error) fail("ajout d'un miel", error);
        return true;
    }

    async updateProduct(product: CatalogProduct): Promise<boolean> {
        const { slug, ...changes } = toProductRow(product);
        const { data, error } = await this.db
            .from("products")
            .update({ ...changes, updated_at: new Date().toISOString() })
            .eq("slug", slug)
            .select("slug");
        if (error) fail("modification d'un miel", error);
        return (data ?? []).length === 1;
    }

    async deleteProduct(slug: string): Promise<DeleteProductResult> {
        const { data, error } = await this.db.rpc("delete_product", { p_slug: slug });
        if (error) fail("suppression d'un miel", error);
        return data as DeleteProductResult;
    }

    async uploadProductImage(slug: string, { bytes, contentType }: ProductImage): Promise<string> {
        // Un nom nouveau à chaque envoi : les navigateurs et le CDN ne gardent pas l'ancienne photo.
        const path = `${slug}/${crypto.randomUUID()}.${IMAGE_EXTENSIONS[contentType]}`;
        const bucket = this.db.storage.from(IMAGE_BUCKET);
        const { error } = await bucket.upload(path, bytes, { contentType, cacheControl: "31536000", upsert: false });
        if (error) fail("envoi de la photo", error);
        return bucket.getPublicUrl(path).data.publicUrl;
    }

    async deleteProductImage(url: string): Promise<void> {
        const bucket = this.db.storage.from(IMAGE_BUCKET);
        const prefix = bucket.getPublicUrl("").data.publicUrl;
        if (!url.startsWith(prefix)) return;
        const path = decodeURIComponent(url.slice(prefix.length));
        if (!path) return;
        const { error } = await bucket.remove([path]);
        if (error) fail("suppression de la photo", error);
    }

    async listPickupPoints(): Promise<StoredPickupPoint[]> {
        const { data, error } = await this.db
            .from("pickup_points")
            .select(PICKUP_POINT_COLUMNS)
            .order("position")
            .order("name")
            .returns<PickupPointRow[]>();
        if (error) fail("lecture des marchés", error);
        return (data ?? []).map(toPickupPoint);
    }

    async createPickupPoint(point: StoredPickupPoint): Promise<boolean> {
        const { error } = await this.db.from("pickup_points").insert(toPickupPointRow(point));
        if (error?.code === UNIQUE_VIOLATION) return false;
        if (error) fail("ajout d'un marché", error);
        return true;
    }

    async updatePickupPoint(point: StoredPickupPoint): Promise<boolean> {
        const { id, ...changes } = toPickupPointRow(point);
        const { data, error } = await this.db
            .from("pickup_points")
            .update({ ...changes, updated_at: new Date().toISOString() })
            .eq("id", id)
            .select("id");
        if (error) fail("modification d'un marché", error);
        return (data ?? []).length === 1;
    }

    async deletePickupPoint(id: string): Promise<DeleteProductResult> {
        const { data, error } = await this.db.rpc("delete_pickup_point", { p_id: id });
        if (error) fail("suppression d'un marché", error);
        return data as DeleteProductResult;
    }
}
