import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { ORDER_FIELDS, validateOrder, type Order, type ValidationContext } from "@/lib/orders";

/** Durée de validité du lien de confirmation envoyé au client. */
export const CONFIRMATION_TTL_MS = 24 * 60 * 60 * 1000;

/** Chemin de la page de confirmation, où mène le lien de l'e-mail. */
export const CONFIRMATION_PATH = "/commander/confirmer";

/**
 * Commande en attente, rangée dans le lien de confirmation lui-même : pas besoin
 * de base de données. Seuls les choix du client y figurent ; les prix sont relus
 * dans le catalogue au moment de la confirmation.
 */
interface PendingOrder {
    reference: string;
    expiresAt: number;
    items: [slug: string, quantity: number][];
    pickup: { pointId: string; date: string; slot: string };
    customer: { name: string; email: string; phone: string; note: string };
}

export type OrderTokenResult =
    | {
          ok: true;
          reference: string;
          /** Les champs du formulaire d'origine, à revalider avec validateOrder. */
          form: URLSearchParams;
      }
    | { ok: false; reason: "invalid" | "expired" };

const IV_BYTES = 12;
const TAG_BYTES = 16;

function keyFrom(secret: string): Buffer {
    return createHash("sha256").update(secret).digest();
}

/**
 * Chiffre la commande (AES-256-GCM) : le lien ne révèle pas les coordonnées du
 * client, et toute modification le rend invalide.
 */
export function createOrderToken(order: Order, secret: string, now: number = Date.now()): string {
    const pending: PendingOrder = {
        reference: order.reference,
        expiresAt: now + CONFIRMATION_TTL_MS,
        items: order.lines.map((line) => [line.slug, line.quantity]),
        pickup: { pointId: order.pickup.point.id, date: order.pickup.date, slot: order.pickup.slot },
        customer: order.customer,
    };

    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv("aes-256-gcm", keyFrom(secret), iv);
    const encrypted = Buffer.concat([cipher.update(JSON.stringify(pending), "utf8"), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url");
}

function decrypt(token: string, secret: string): PendingOrder | null {
    try {
        const raw = Buffer.from(token, "base64url");
        if (raw.length <= IV_BYTES + TAG_BYTES) return null;
        const decipher = createDecipheriv("aes-256-gcm", keyFrom(secret), raw.subarray(0, IV_BYTES));
        decipher.setAuthTag(raw.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
        const json = Buffer.concat([decipher.update(raw.subarray(IV_BYTES + TAG_BYTES)), decipher.final()]);
        return JSON.parse(json.toString("utf8")) as PendingOrder;
    } catch {
        return null;
    }
}

/** Déchiffre le lien et rend les champs du formulaire, ou la raison du refus. */
export function readOrderToken(token: string, secret: string, now: number = Date.now()): OrderTokenResult {
    const pending = decrypt(token, secret);
    if (!pending) return { ok: false, reason: "invalid" };
    if (now > pending.expiresAt) return { ok: false, reason: "expired" };

    const form = new URLSearchParams();
    for (const [slug, quantity] of pending.items) {
        form.set(`${ORDER_FIELDS.quantityPrefix}${slug}`, String(quantity));
    }
    form.set(ORDER_FIELDS.pickupPoint, pending.pickup.pointId);
    form.set(ORDER_FIELDS.pickupDate, pending.pickup.date);
    form.set(ORDER_FIELDS.pickupSlot, pending.pickup.slot);
    form.set(ORDER_FIELDS.name, pending.customer.name);
    form.set(ORDER_FIELDS.email, pending.customer.email);
    form.set(ORDER_FIELDS.phone, pending.customer.phone);
    form.set(ORDER_FIELDS.note, pending.customer.note);
    form.set(ORDER_FIELDS.acceptTerms, "on");

    return { ok: true, reference: pending.reference, form };
}

export type PendingOrderResult =
    | { ok: true; order: Order }
    | {
          ok: false;
          /** invalid : lien abîmé ou falsifié ; expired : plus de 24 h ; unavailable : date passée, miel épuisé… */
          reason: "invalid" | "expired" | "unavailable";
      };

/**
 * Relit une commande en attente et la revalide comme au premier envoi : la date
 * de retrait doit être encore possible et les miels encore en stock ; les prix
 * sont ceux du catalogue au moment de la confirmation.
 */
export function openPendingOrder(
    token: string,
    secret: string,
    context: ValidationContext = {}
): PendingOrderResult {
    const now = context.now ?? new Date();
    const read = readOrderToken(token, secret, now.getTime());
    if (!read.ok) return read;

    const result = validateOrder(read.form, { ...context, now });
    if (!result.ok) return { ok: false, reason: "unavailable" };
    return { ok: true, order: { ...result.order, reference: read.reference } };
}
