import { REQUEST_LIMITS } from "@/lib/antiSpam";
import {
    unconfirmedResult,
    type ConfirmResult,
    type OrderStore,
    type PendingOrderInput,
    type StoredOrder,
} from "./types";

interface Entry {
    order: StoredOrder;
    tokenHash: string;
    ipHash: string;
}

/**
 * Commandes gardées en mémoire, pour le développement et les tests
 * automatisés : tout est perdu au redémarrage du serveur.
 */
export class MemoryOrderStore implements OrderStore {
    private entries: Entry[] = [];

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

    async confirm(tokenHash: string, now: Date): Promise<ConfirmResult> {
        const entry = this.entries.find((candidate) => candidate.tokenHash === tokenHash);
        const order = entry?.order;
        if (order && order.status === "en_attente" && order.tokenExpiresAt && order.tokenExpiresAt > now) {
            order.status = "confirmee";
            order.confirmedAt = now;
            return { kind: "confirmed", order: structuredClone(order) };
        }
        return unconfirmedResult(order ? structuredClone(order) : null, now);
    }
}
