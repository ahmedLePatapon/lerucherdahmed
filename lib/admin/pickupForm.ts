import { slugify } from "@/lib/admin/productForm";
import type { StoredPickupPoint, Weekday } from "@/lib/data/pickup";

/** Lecture et vérification du formulaire d'un marché, dans l'administration. */

export const PICKUP_LIMITS = {
    id: 60,
    name: { min: 2, max: 80 },
    address: { min: 5, max: 200 },
    details: 200,
    maxPosition: 999,
} as const;

/** Durées de créneau proposées, en minutes. */
export const SLOT_DURATIONS = [10, 15, 20, 30, 45, 60] as const;

/** Jours dans l'ordre de la semaine française (lundi d'abord). */
export const WEEKDAY_OPTIONS: [Weekday, string][] = [
    [1, "Lundi"],
    [2, "Mardi"],
    [3, "Mercredi"],
    [4, "Jeudi"],
    [5, "Vendredi"],
    [6, "Samedi"],
    [0, "Dimanche"],
];

/** Adresses déjà prises par l'administration (/admin/marches/nouveau). */
const RESERVED_IDS = new Set(["nouveau"]);

const TEXT_FIELDS = ["id", "name", "address", "weekday", "opens", "closes", "slotMinutes", "details", "position"] as const;
type TextField = (typeof TEXT_FIELDS)[number];

export type PickupFormValues = Record<TextField, string> & { visible: boolean };
export type PickupErrors = Partial<Record<TextField, string>>;

/** Valeurs du formulaire pour un marché existant, ou pour un nouveau marché. */
export function pickupFormValues(point?: StoredPickupPoint, position = 0): PickupFormValues {
    return {
        id: point?.id ?? "",
        name: point?.name ?? "",
        address: point?.address ?? "",
        weekday: point ? String(point.weekday) : "6",
        opens: point?.opens ?? "08:00",
        closes: point?.closes ?? "12:30",
        slotMinutes: String(point?.slotMinutes ?? 30),
        details: point?.details ?? "",
        position: String(point?.position ?? position),
        // Un nouveau marché reste masqué tant qu'on ne choisit pas de le proposer.
        visible: point?.visible ?? false,
    };
}

export function readPickupForm(form: FormData): PickupFormValues {
    const text = (name: string) => {
        const value = form.get(name);
        return typeof value === "string" ? value.trim() : "";
    };
    const values = Object.fromEntries(TEXT_FIELDS.map((name) => [name, text(name)])) as Record<TextField, string>;
    return { ...values, visible: form.get("visible") === "on" };
}

/** Identifiant proposé pour un nouveau marché : « Marché de Cognac » → « marche-de-cognac ». */
export function pickupIdFromName(name: string): string {
    return slugify(name).slice(0, PICKUP_LIMITS.id).replace(/-+$/, "");
}

function singleLine(value: string): string {
    return value.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

function minutes(time: string): number {
    const [hours, mins] = time.split(":").map(Number);
    return hours * 60 + mins;
}

export type PickupValidation = { ok: true; point: StoredPickupPoint } | { ok: false; errors: PickupErrors };

export function validatePickupPoint(values: PickupFormValues, { creating }: { creating: boolean }): PickupValidation {
    const errors: PickupErrors = {};
    const limits = PICKUP_LIMITS;

    const id = values.id;
    if (creating) {
        if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id) || id.length > limits.id) {
            errors.id = `Lettres minuscules sans accent, chiffres et tirets, ${limits.id} caractères au plus (ex. marche-de-cognac).`;
        } else if (RESERVED_IDS.has(id)) {
            errors.id = "Cet identifiant est réservé : choisissez-en un autre.";
        }
    }

    const name = singleLine(values.name);
    if (name.length < limits.name.min || name.length > limits.name.max) {
        errors.name = `Entre ${limits.name.min} et ${limits.name.max} caractères.`;
    }
    const address = singleLine(values.address);
    if (address.length < limits.address.min || address.length > limits.address.max) {
        errors.address = `Indiquez l'adresse du marché (${limits.address.max} caractères au plus).`;
    }
    const details = singleLine(values.details);
    if (details.length > limits.details) errors.details = `${limits.details} caractères au plus.`;

    const weekday = Number(values.weekday);
    if (!/^[0-6]$/.test(values.weekday)) errors.weekday = "Choisissez le jour du marché.";

    const slotMinutes = Number(values.slotMinutes);
    if (!(SLOT_DURATIONS as readonly number[]).includes(slotMinutes)) errors.slotMinutes = "Choisissez une durée de créneau.";

    if (!TIME.test(values.opens)) errors.opens = "Heure au format HH:MM (ex. 08:00).";
    if (!TIME.test(values.closes)) errors.closes = "Heure au format HH:MM (ex. 12:30).";
    if (!errors.opens && !errors.closes) {
        if (minutes(values.closes) <= minutes(values.opens)) {
            errors.closes = "L'heure de fin doit être après l'heure de début.";
        } else if (!errors.slotMinutes && minutes(values.closes) - minutes(values.opens) < slotMinutes) {
            errors.closes = `Le marché doit durer au moins un créneau (${slotMinutes} min).`;
        }
    }

    const position = Number(values.position);
    if (!/^\d+$/.test(values.position) || position > limits.maxPosition) {
        errors.position = `Un nombre entier entre 0 et ${limits.maxPosition}.`;
    }

    if (Object.keys(errors).length > 0) return { ok: false, errors };

    return {
        ok: true,
        point: {
            id,
            name,
            address,
            weekday: weekday as Weekday,
            opens: values.opens,
            closes: values.closes,
            slotMinutes,
            details: details || undefined,
            visible: values.visible,
            position,
        },
    };
}
