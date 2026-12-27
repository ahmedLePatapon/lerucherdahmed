import { HONEYPOT_FIELD, containsLink } from "@/lib/antiSpam";
import type { Product } from "@/lib/data/products";
import { pickupSettings, pickupSlots, upcomingPickupDates, type PickupPoint } from "@/lib/data/pickup";
import {
    NO_RESTRICTIONS,
    isClosed,
    isSlotFull,
    pickupCalendar,
    stockFor,
    withStock,
    type Availability,
} from "@/lib/availability";

/**
 * Libellé du bouton qui valide la commande, sur la page de confirmation. La loi
 * exige qu'il indique sans ambiguïté que la commande oblige à payer
 * (art. L221-14 du Code de la consommation).
 */
export const ORDER_SUBMIT_LABEL = "Commander et payer au retrait";

/** Libellé du bouton du formulaire : il demande l'e-mail de confirmation, sans engager le client. */
export const ORDER_REQUEST_LABEL = "Recevoir le lien de confirmation";

/** Noms des champs du formulaire de commande. */
export const ORDER_FIELDS = {
    quantityPrefix: "qty-",
    pickupPoint: "pickupPoint",
    pickupDate: "pickupDate",
    pickupSlot: "pickupSlot",
    name: "name",
    email: "email",
    phone: "phone",
    note: "note",
    acceptTerms: "acceptTerms",
    /** Champ piège invisible : rempli uniquement par les robots. */
    honeypot: HONEYPOT_FIELD,
} as const;

type OrderField =
    | "items"
    | "pickupPoint"
    | "pickupDate"
    | "pickupSlot"
    | "name"
    | "email"
    | "phone"
    | "note"
    | "acceptTerms";

export type OrderErrors = Partial<Record<OrderField, string>>;

interface OrderLine {
    slug: string;
    name: string;
    weight: string;
    unitPrice: number;
    quantity: number;
    total: number;
}

export interface Order {
    reference: string;
    lines: OrderLine[];
    total: number;
    /** Le marché est copié avec la commande : seuls son identifiant, son nom et son adresse comptent. */
    pickup: { point: Pick<PickupPoint, "id" | "name" | "address">; date: string; slot: string };
    customer: { name: string; email: string; phone: string; note: string };
}

export type OrderValidation =
    | { ok: true; order: Omit<Order, "reference"> }
    | { ok: false; errors: OrderErrors; spam?: boolean };

interface FormValues {
    get(name: string): FormDataEntryValue | null;
}

export interface ValidationContext {
    now?: Date;
    /** Les miels affichés sur le site (voir visibleCatalog). */
    products: Product[];
    /** Les marchés proposés aux clients (voir visiblePickupPoints). */
    points: PickupPoint[];
    settings?: typeof pickupSettings;
    /** Dates fermées, créneaux pris et stock réel (par défaut : aucune restriction). */
    availability?: Availability;
}

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function text(form: FormValues, name: string): string {
    const value = form.get(name);
    return typeof value === "string" ? value.trim() : "";
}

/** Arrondi au centime, pour éviter les erreurs de virgule flottante. */
function roundCents(amount: number): number {
    return Math.round(amount * 100) / 100;
}

/** Produits que l'on peut commander, avec leur stock réel. */
export function orderableProducts(
    products: Product[],
    availability: Availability = NO_RESTRICTIONS
): Product[] {
    return products.map((product) => withStock(product, availability)).filter((product) => product.inStock);
}

/**
 * Valide une commande envoyée par le formulaire. Les prix et les disponibilités
 * viennent toujours du catalogue, jamais du navigateur.
 */
export function validateOrder(
    form: FormValues,
    {
        now = new Date(),
        products,
        points,
        settings = pickupSettings,
        availability = NO_RESTRICTIONS,
    }: ValidationContext
): OrderValidation {
    if (text(form, ORDER_FIELDS.honeypot)) {
        return { ok: false, errors: {}, spam: true };
    }

    const errors: OrderErrors = {};

    const lines: OrderLine[] = [];
    for (const product of products.filter((candidate) => candidate.inStock)) {
        const raw = text(form, `${ORDER_FIELDS.quantityPrefix}${product.slug}`);
        if (!raw) continue;
        const quantity = Number(raw);
        if (!Number.isInteger(quantity) || quantity < 0 || quantity > settings.maxQuantityPerProduct) {
            errors.items = `Indiquez une quantité entre 0 et ${settings.maxQuantityPerProduct} pots par miel.`;
            continue;
        }
        if (quantity === 0) continue;
        const remaining = stockFor(availability, product.slug);
        if (remaining !== undefined && quantity > remaining) {
            errors.items =
                remaining === 0
                    ? `Le ${product.name} est épuisé : retirez-le de votre commande.`
                    : `Il ne reste que ${remaining} pot${remaining > 1 ? "s" : ""} de ${product.name}.`;
            continue;
        }
        lines.push({
            slug: product.slug,
            name: product.name,
            weight: product.weight,
            unitPrice: product.price,
            quantity,
            total: roundCents(product.price * quantity),
        });
    }
    if (!errors.items && lines.length === 0) {
        errors.items = "Choisissez au moins un pot de miel.";
    }

    const pointId = text(form, ORDER_FIELDS.pickupPoint);
    const point = points.find((candidate) => candidate.id === pointId);
    const date = text(form, ORDER_FIELDS.pickupDate);
    const slot = text(form, ORDER_FIELDS.pickupSlot);
    if (!point) {
        errors.pickupPoint = "Choisissez un point de retrait.";
    } else {
        if (!pickupCalendar(point, availability, now, settings).dates.includes(date)) {
            errors.pickupDate = "Choisissez une date de retrait parmi celles proposées.";
        }
        if (!pickupSlots(point).includes(slot)) {
            errors.pickupSlot = "Choisissez un créneau de retrait.";
        } else if (!errors.pickupDate && isSlotFull(availability, point.id, date, slot, settings)) {
            errors.pickupSlot = "Ce créneau est complet : choisissez-en un autre.";
        }
    }

    // Nom, e-mail et téléphone sur une seule ligne : ils apparaissent dans l'objet des e-mails.
    const name = text(form, ORDER_FIELDS.name).replace(/\s+/g, " ");
    const email = text(form, ORDER_FIELDS.email);
    const phone = text(form, ORDER_FIELDS.phone).replace(/\s+/g, " ");
    const note = text(form, ORDER_FIELDS.note);

    if (name.length < 2 || name.length > 100) {
        errors.name = "Indiquez vos nom et prénom.";
    } else if (containsLink(name)) {
        errors.name = "Votre nom ne doit pas contenir de lien.";
    }
    if (!EMAIL_PATTERN.test(email) || email.length > 200) {
        errors.email = "Indiquez une adresse e-mail valide.";
    }
    if (phone.replace(/\D/g, "").length < 10 || phone.length > 30) {
        errors.phone = "Indiquez un numéro de téléphone valide.";
    }
    if (note.length > 1000) {
        errors.note = "Votre message ne doit pas dépasser 1 000 caractères.";
    } else if (containsLink(note)) {
        errors.note = "Votre message ne doit pas contenir de lien.";
    }
    if (!form.get(ORDER_FIELDS.acceptTerms)) {
        errors.acceptTerms = "Vous devez accepter les conditions générales de vente.";
    }

    if (Object.keys(errors).length > 0 || !point) {
        return { ok: false, errors };
    }

    return {
        ok: true,
        order: {
            lines,
            total: roundCents(lines.reduce((sum, line) => sum + line.total, 0)),
            pickup: { point, date, slot },
            customer: { name, email, phone, note },
        },
    };
}

/**
 * Vrai si la commande peut encore être confirmée : la date de retrait respecte
 * toujours le délai minimum et n'est pas fermée, le marché existe encore et
 * chaque miel est au catalogue. La place dans le créneau et le stock réel sont
 * vérifiés au moment même de la confirmation, dans la base.
 */
export function isStillAvailable(
    order: Pick<Order, "lines" | "pickup">,
    {
        now = new Date(),
        products,
        points,
        settings = pickupSettings,
        availability = NO_RESTRICTIONS,
    }: ValidationContext
): boolean {
    const point = points.find((candidate) => candidate.id === order.pickup.point.id);
    if (!point || !upcomingPickupDates(point, now, settings).includes(order.pickup.date)) return false;
    if (isClosed(availability, point.id, order.pickup.date)) return false;
    if (!pickupSlots(point).includes(order.pickup.slot)) return false;
    const available = new Set(products.filter((product) => product.inStock).map((product) => product.slug));
    return order.lines.every((line) => available.has(line.slug));
}

/** Référence lisible : « RA-261223-7K4Q ». */
export function createOrderReference(now: Date = new Date(), random: () => number = Math.random): string {
    const stamp = now.toISOString().slice(2, 10).replace(/-/g, "");
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const suffix = Array.from({ length: 4 }, () => alphabet[Math.floor(random() * alphabet.length)]).join("");
    return `RA-${stamp}-${suffix}`;
}

/** Montant à encaisser au retrait, une fois la remise (en %) déduite, arrondi au centime. */
export function amountDue(order: { total: number; discountPercent?: number }): number {
    const percent = order.discountPercent ?? 0;
    return Math.round(order.total * (100 - percent)) / 100;
}

export function formatPrice(amount: number): string {
    return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(amount);
}
