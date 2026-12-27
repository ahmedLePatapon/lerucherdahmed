import { REQUEST_LIMITS } from "@/lib/antiSpam";
import { BOOKED_STATUSES, slotKey, type Availability } from "@/lib/availability";
import { seedPickupPoints, type StoredPickupPoint } from "@/lib/data/pickup";
import { seedProducts, type CatalogProduct } from "@/lib/data/products";
import { parisToday, subtractYears } from "@/lib/parisTime";
import { REVIEW_RETENTION_YEARS, type ReviewInput, type StoredReview } from "@/lib/reviews";
import {
    DISCOUNTABLE_STATUSES,
    PICKUP_TRANSITIONS,
    tokenState,
    type CancelResult,
    type Closure,
    type ConfirmResult,
    type DeleteProductResult,
    type OrderFilter,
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
import { sortCatalog } from "./catalogOrder";

interface Entry {
    order: StoredOrder;
    tokenHash: string | null;
    ipHash: string;
    cancelTokenHash?: string;
    reviewTokenHash?: string;
}

/**
 * Commandes gardées en mémoire, pour le développement et les tests
 * automatisés : tout est perdu au redémarrage du serveur.
 */
export class MemoryOrderStore implements OrderStore {
    private entries: Entry[] = [];
    private reviews: (StoredReview & { orderId: string })[] = [];
    private withdrawals: (Omit<Withdrawal, "order"> & { orderId: string | null; ipHash: string })[] = [];
    private stock = new Map<string, number>();
    private closures = new Map<string, { pointId: string; date: string; reason: string }>();
    private capacity = new Map<string, number>();
    private products = new Map(seedProducts.map((product) => [product.slug, structuredClone(product)]));
    private points = new Map(seedPickupPoints.map((point) => [point.id, structuredClone(point)]));

    async createPendingOrder({ order, tokenHash, tokenExpiresAt, ipHash, now }: PendingOrderInput): Promise<void> {
        if (this.entries.some((entry) => entry.order.reference === order.reference)) {
            throw new Error(`Référence ${order.reference} déjà utilisée.`);
        }
        this.entries.push({
            tokenHash,
            ipHash,
            order: {
                ...structuredClone(order),
                // Comme en base : seuls l'identifiant, le nom et l'adresse du marché sont gardés.
                pickup: {
                    point: { id: order.pickup.point.id, name: order.pickup.point.name, address: order.pickup.point.address },
                    date: order.pickup.date,
                    slot: order.pickup.slot,
                },
                id: crypto.randomUUID(),
                status: "en_attente",
                createdAt: now,
                confirmedAt: null,
                tokenExpiresAt,
                reminderSentAt: null,
                discountPercent: 0,
                reviewRequestedAt: null,
            },
        });
    }

    async countRecentRequests({ ipHash, emailKey, now }: { ipHash: string; emailKey: string; now: Date }) {
        const since = (windowMs: number) => now.getTime() - windowMs;
        return {
            byIp: this.entries.filter(
                (entry) => entry.ipHash === ipHash && entry.order.createdAt.getTime() >= since(REQUEST_LIMITS.ipWindowMs)
            ).length,
            byEmail: this.entries.filter(
                (entry) =>
                    entry.order.customer.email.toLowerCase() === emailKey &&
                    entry.order.createdAt.getTime() >= since(REQUEST_LIMITS.emailWindowMs)
            ).length,
        };
    }

    async findByToken(tokenHash: string): Promise<StoredOrder | null> {
        const entry = this.entries.find((candidate) => candidate.tokenHash === tokenHash);
        return entry ? structuredClone(entry.order) : null;
    }

    // JavaScript n'exécute qu'une fonction à la fois : sans « await » au milieu,
    // la confirmation est atomique, comme la transaction côté Supabase.
    async confirm(tokenHash: string, now: Date, defaultCapacity: number): Promise<ConfirmResult> {
        const order = this.entries.find((candidate) => candidate.tokenHash === tokenHash)?.order ?? null;
        const state = tokenState(order, now);
        if (!order || state === "invalid") return { kind: "invalid" };
        if (state === "already") return { kind: "already", order: structuredClone(order) };
        if (state === "expired") return { kind: "expired" };

        const { point, date, slot } = order.pickup;
        if (this.closures.has(slotKey(point.id, date, ""))) return { kind: "closed" };

        const booked = this.entries.filter(
            ({ order: other }) =>
                (BOOKED_STATUSES as readonly string[]).includes(other.status) &&
                slotKey(other.pickup.point.id, other.pickup.date, other.pickup.slot) === slotKey(point.id, date, slot)
        ).length;
        if (booked >= (this.capacity.get(point.id) ?? defaultCapacity)) return { kind: "full" };

        const short = order.lines.some((line) => {
            const remaining = this.stock.get(line.slug);
            return remaining !== undefined && remaining < line.quantity;
        });
        if (short) return { kind: "sold_out" };

        for (const line of order.lines) {
            const remaining = this.stock.get(line.slug);
            if (remaining !== undefined) this.stock.set(line.slug, remaining - line.quantity);
        }
        order.status = "confirmee";
        order.confirmedAt = now;
        return { kind: "confirmed", order: structuredClone(order) };
    }

    async getAvailability({ from, to }: { from: string; to: string }): Promise<Availability> {
        const inWindow = (date: string) => date >= from && date <= to;
        const booked: Record<string, number> = {};
        for (const { order } of this.entries) {
            if (!(BOOKED_STATUSES as readonly string[]).includes(order.status) || !inWindow(order.pickup.date)) continue;
            const key = slotKey(order.pickup.point.id, order.pickup.date, order.pickup.slot);
            booked[key] = (booked[key] ?? 0) + 1;
        }
        return {
            closures: [...this.closures.values()]
                .filter((closure) => inWindow(closure.date))
                .map(({ pointId, date }) => ({ pointId, date })),
            booked,
            capacity: Object.fromEntries(this.capacity),
            stock: Object.fromEntries(this.stock),
        };
    }

    async setStock(productSlug: string, quantity: number | null): Promise<void> {
        if (quantity === null) this.stock.delete(productSlug);
        else this.stock.set(productSlug, quantity);
    }

    async addClosure({ pointId, date, reason = "" }: { pointId: string; date: string; reason?: string }): Promise<void> {
        this.closures.set(slotKey(pointId, date, ""), { pointId, date, reason });
    }

    async removeClosure(pointId: string, date: string): Promise<void> {
        this.closures.delete(slotKey(pointId, date, ""));
    }

    async setSlotCapacity(pointId: string, maxOrdersPerSlot: number | null): Promise<void> {
        if (maxOrdersPerSlot === null) this.capacity.delete(pointId);
        else this.capacity.set(pointId, maxOrdersPerSlot);
    }

    async listOrders({ from, to, statuses, pointId }: OrderFilter): Promise<StoredOrder[]> {
        return this.entries
            .map((entry) => entry.order)
            .filter(
                (order) =>
                    (!from || order.pickup.date >= from) &&
                    (!to || order.pickup.date <= to) &&
                    (!statuses || statuses.includes(order.status)) &&
                    (!pointId || order.pickup.point.id === pointId)
            )
            .sort(
                (a, b) =>
                    a.pickup.date.localeCompare(b.pickup.date) ||
                    a.pickup.slot.localeCompare(b.pickup.slot) ||
                    a.createdAt.getTime() - b.createdAt.getTime()
            )
            .map((order) => structuredClone(order));
    }

    async setPickupStatus(orderId: string, status: PickupStatus): Promise<boolean> {
        const order = this.entries.find((entry) => entry.order.id === orderId)?.order;
        if (!order || !PICKUP_TRANSITIONS[status].includes(order.status)) return false;
        order.status = status;
        return true;
    }

    async setDiscount(orderId: string, percent: number): Promise<boolean> {
        const order = this.entries.find((entry) => entry.order.id === orderId)?.order;
        if (!order || !(DISCOUNTABLE_STATUSES as readonly string[]).includes(order.status)) return false;
        order.discountPercent = percent;
        return true;
    }

    async cancelOrder(orderId: string): Promise<CancelResult> {
        const order = this.entries.find((entry) => entry.order.id === orderId)?.order;
        if (!order) return { kind: "not_found" };
        if (order.status === "annulee" || order.status === "expiree") return { kind: "already" };
        if (order.status !== "en_attente" && order.status !== "confirmee") return { kind: "not_cancellable" };

        if (order.status === "confirmee") {
            for (const line of order.lines) {
                const remaining = this.stock.get(line.slug);
                if (remaining !== undefined) this.stock.set(line.slug, remaining + line.quantity);
            }
        }
        order.status = "annulee";
        return { kind: "cancelled", order: structuredClone(order) };
    }

    async listClosures(from: string): Promise<Closure[]> {
        return [...this.closures.values()]
            .filter((closure) => closure.date >= from)
            .sort((a, b) => a.date.localeCompare(b.date) || a.pointId.localeCompare(b.pointId))
            .map((closure) => ({ ...closure }));
    }

    async setCancelToken(orderId: string, tokenHash: string): Promise<void> {
        const entry = this.entries.find((candidate) => candidate.order.id === orderId);
        if (entry) entry.cancelTokenHash = tokenHash;
    }

    async findByCancelToken(tokenHash: string): Promise<StoredOrder | null> {
        const entry = this.entries.find((candidate) => candidate.cancelTokenHash === tokenHash);
        return entry ? structuredClone(entry.order) : null;
    }

    async setReminderSent(orderId: string, at: Date | null): Promise<boolean> {
        const order = this.entries.find((entry) => entry.order.id === orderId)?.order;
        if (!order || (at && order.reminderSentAt)) return false;
        order.reminderSentAt = at;
        return true;
    }

    async requestReview(orderId: string, tokenHash: string, now: Date): Promise<StoredOrder | null> {
        const entry = this.entries.find((candidate) => candidate.order.id === orderId);
        if (!entry || entry.order.status !== "retiree" || entry.order.reviewRequestedAt || !entry.order.customer.email) return null;
        entry.reviewTokenHash = tokenHash;
        entry.order.reviewRequestedAt = now;
        return structuredClone(entry.order);
    }

    async clearReviewRequest(orderId: string): Promise<void> {
        const entry = this.entries.find((candidate) => candidate.order.id === orderId);
        if (!entry) return;
        entry.reviewTokenHash = undefined;
        entry.order.reviewRequestedAt = null;
    }

    async findByReviewToken(tokenHash: string): Promise<{ order: StoredOrder; reviewedSlugs: string[] } | null> {
        const entry = this.entries.find((candidate) => candidate.reviewTokenHash === tokenHash);
        if (!entry) return null;
        const reviewedSlugs = this.reviews
            .filter((review) => review.orderId === entry.order.id)
            .map((review) => review.productSlug);
        return { order: structuredClone(entry.order), reviewedSlugs };
    }

    async addReviews(order: StoredOrder, reviews: ReviewInput[], now: Date): Promise<boolean> {
        const taken = reviews.some(({ productSlug }) =>
            this.reviews.some((review) => review.orderId === order.id && review.productSlug === productSlug)
        );
        if (taken) return false;
        for (const review of reviews) {
            this.reviews.push({
                ...review,
                id: crypto.randomUUID(),
                orderId: order.id,
                status: "en_attente",
                refusalReason: null,
                pickupDate: order.pickup.date,
                createdAt: now,
                publishedAt: null,
                order: { reference: order.reference, customerName: order.customer.name, customerEmail: order.customer.email },
            });
        }
        return true;
    }

    async listReviews({ status, productSlug }: ReviewFilter): Promise<StoredReview[]> {
        const time = (review: StoredReview) => (review.publishedAt ?? review.createdAt).getTime();
        return this.reviews
            .filter((review) => review.status === status && (!productSlug || review.productSlug === productSlug))
            .sort((a, b) => time(b) - time(a))
            .map((review) => structuredClone(review));
    }

    async moderateReview(reviewId: string, decision: ReviewDecision, now: Date): Promise<StoredReview | null> {
        const review = this.reviews.find((candidate) => candidate.id === reviewId);
        if (!review || review.status === decision.status) return null;
        review.status = decision.status;
        review.refusalReason = decision.status === "refusee" ? decision.reason : null;
        review.publishedAt = decision.status === "publiee" ? now : null;
        return structuredClone(review);
    }

    async createWithdrawal({ name, email, reference, ipHash, now }: WithdrawalInput): Promise<string> {
        const id = crypto.randomUUID();
        const order = this.entries.find((entry) => entry.order.reference === reference.toUpperCase())?.order;
        this.withdrawals.push({
            id, name, email, reference, ipHash, orderId: order?.id ?? null, createdAt: now, acknowledgedAt: null, refundedAt: null,
        });
        return id;
    }

    async countRecentWithdrawals({ ipHash, emailKey, now }: { ipHash: string; emailKey: string; now: Date }) {
        const recent = (windowMs: number) =>
            this.withdrawals.filter(({ createdAt }) => createdAt.getTime() >= now.getTime() - windowMs);
        return {
            byIp: recent(REQUEST_LIMITS.ipWindowMs).filter((withdrawal) => withdrawal.ipHash === ipHash).length,
            byEmail: recent(REQUEST_LIMITS.emailWindowMs).filter(({ email }) => email.toLowerCase() === emailKey).length,
        };
    }

    async setWithdrawalAcknowledged(id: string, at: Date): Promise<void> {
        const withdrawal = this.withdrawals.find((candidate) => candidate.id === id);
        if (withdrawal) withdrawal.acknowledgedAt = at;
    }

    async setWithdrawalRefunded(id: string, at: Date | null): Promise<boolean> {
        const withdrawal = this.withdrawals.find((candidate) => candidate.id === id);
        if (!withdrawal) return false;
        withdrawal.refundedAt = at;
        return true;
    }

    async listWithdrawals(): Promise<Withdrawal[]> {
        return this.withdrawals
            .map(({ id, name, email, reference, orderId, createdAt, acknowledgedAt, refundedAt }) => ({
                id, name, email, reference, createdAt, acknowledgedAt, refundedAt,
                order: structuredClone(this.entries.find((entry) => entry.order.id === orderId)?.order ?? null),
            }))
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    }

    async purge(now: Date): Promise<PurgeResult> {
        const reviewLimit = subtractYears(parisToday(now), REVIEW_RETENTION_YEARS);
        this.reviews = this.reviews.filter((review) => review.pickupDate >= reviewLimit);
        const hours = (count: number) => now.getTime() - count * 3_600_000;
        const before = this.entries.length;
        this.entries = this.entries.filter(
            ({ order }) =>
                !(["en_attente", "expiree"].includes(order.status) && order.createdAt.getTime() < hours(48))
        );

        let ipCleared = 0;
        let anonymized = 0;
        const limit = subtractYears(parisToday(now), 3);
        for (const entry of this.entries) {
            if (entry.ipHash && entry.order.createdAt.getTime() < hours(24)) {
                entry.ipHash = "";
                ipCleared += 1;
            }
            if (entry.order.pickup.date < limit && entry.order.customer.email !== "") {
                entry.order.customer = { name: "Client anonymisé", email: "", phone: "", note: "" };
                entry.tokenHash = null;
                entry.cancelTokenHash = undefined;
                anonymized += 1;
            }
        }
        const withdrawalsBefore = this.withdrawals.length;
        this.withdrawals = this.withdrawals.filter(({ createdAt }) => parisToday(createdAt) >= limit);
        for (const withdrawal of this.withdrawals) {
            if (withdrawal.ipHash && withdrawal.createdAt.getTime() < hours(24)) {
                withdrawal.ipHash = "";
                ipCleared += 1;
            }
        }
        return {
            deleted: before - this.entries.length,
            ipCleared,
            anonymized,
            withdrawals: withdrawalsBefore - this.withdrawals.length,
        };
    }

    async listProducts(): Promise<CatalogProduct[]> {
        return sortCatalog([...this.products.values()].map((product) => structuredClone(product)));
    }

    async createProduct(product: CatalogProduct): Promise<boolean> {
        if (this.products.has(product.slug)) return false;
        this.products.set(product.slug, structuredClone(product));
        return true;
    }

    async updateProduct(product: CatalogProduct): Promise<boolean> {
        if (!this.products.has(product.slug)) return false;
        this.products.set(product.slug, structuredClone(product));
        return true;
    }

    async deleteProduct(slug: string): Promise<DeleteProductResult> {
        if (!this.products.has(slug)) return "not_found";
        if (this.entries.some(({ order }) => order.lines.some((line) => line.slug === slug))) return "ordered";
        this.products.delete(slug);
        this.stock.delete(slug);
        return "deleted";
    }

    /** Sans stockage de fichiers, la photo est gardée dans son adresse (data URL). */
    async uploadProductImage(_slug: string, { bytes, contentType }: ProductImage): Promise<string> {
        return `data:${contentType};base64,${Buffer.from(bytes).toString("base64")}`;
    }

    async deleteProductImage(): Promise<void> {}

    async listPickupPoints(): Promise<StoredPickupPoint[]> {
        return sortCatalog([...this.points.values()].map((point) => structuredClone(point)));
    }

    async createPickupPoint(point: StoredPickupPoint): Promise<boolean> {
        if (this.points.has(point.id)) return false;
        this.points.set(point.id, structuredClone(point));
        return true;
    }

    async updatePickupPoint(point: StoredPickupPoint): Promise<boolean> {
        if (!this.points.has(point.id)) return false;
        this.points.set(point.id, structuredClone(point));
        return true;
    }

    async deletePickupPoint(id: string): Promise<DeleteProductResult> {
        if (!this.points.has(id)) return "not_found";
        if (this.entries.some(({ order }) => order.pickup.point.id === id)) return "ordered";
        this.points.delete(id);
        for (const key of this.closures.keys()) if (this.closures.get(key)?.pointId === id) this.closures.delete(key);
        this.capacity.delete(id);
        return "deleted";
    }
}
