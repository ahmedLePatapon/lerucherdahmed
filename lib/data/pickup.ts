/**
 * Points de retrait des commandes : les marchés où le Rucher est présent.
 * Ils se gèrent dans l'administration (Marchés) ; le formulaire de commande
 * propose automatiquement les prochaines dates et découpe les horaires en créneaux.
 */

/** 0 = dimanche, 1 = lundi … 6 = samedi (comme Date.getDay). */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface PickupPoint {
    /** Identifiant stable (utilisé dans le formulaire et les e-mails). */
    id: string;
    /** Ex. « Marché de Cognac » */
    name: string;
    /** Ex. « Place d'Armes, 16100 Cognac » */
    address: string;
    /** Jour du marché. */
    weekday: Weekday;
    /** Heure de début, au format « HH:MM ». */
    opens: string;
    /** Heure de fin, au format « HH:MM ». */
    closes: string;
    /** Durée d'un créneau de retrait, en minutes. */
    slotMinutes: number;
    /** Précision affichée au client (emplacement du stand…). */
    details?: string;
}

/** Un marché tel qu'il est enregistré. */
export interface StoredPickupPoint extends PickupPoint {
    /** Un marché masqué n'est plus proposé aux clients ; ses commandes restent. */
    visible: boolean;
    /** Ordre d'affichage : le plus petit d'abord. */
    position: number;
}

/**
 * Marchés de départ : utilisés sans base de données (développement, tests)
 * et recopiés dans Supabase par la migration « marchés ».
 */
export const seedPickupPoints: StoredPickupPoint[] = [
    {
        id: "marche-1",
        name: `Marché de Saint-Amant-de-Boixe`,
        address: 'Place de la Mairie, 16330 Saint-Amant-de-Boixe',
        weekday: 6,
        opens: "08:00",
        closes: "12:30",
        slotMinutes: 30,
        visible: true,
        position: 10,
    },
    {
        id: "marche-2",
        name: `Marché Sainte-Sévère`,
        address: 'Rue de la Mairie, 16200 Sainte-Sévère',
        weekday: 0,
        opens: "08:30",
        closes: "12:30",
        slotMinutes: 30,
        visible: true,
        position: 20,
    },
];

export const pickupSettings = {
    /** Délai minimum entre la commande et le début du marché, en heures. */
    minNoticeHours: 24,
    /** Nombre de semaines proposées à l'avance. */
    weeksAhead: 4,
    /** Dates sans retrait (congés, marché annulé…), au format « AAAA-MM-JJ ». */
    closedDates: [] as string[],
    /** Nombre maximum de pots par miel et par commande. */
    maxQuantityPerProduct: 12,
    /** Nombre maximum de commandes par créneau, sauf réglage différent pour un marché. */
    maxOrdersPerSlot: 4,
};

const TIME_ZONE = "Europe/Paris";

const WEEKDAY_LABELS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];

/** « samedi, de 8 h à 12 h 30 » */
export function formatSchedule(point: PickupPoint): string {
    return `${WEEKDAY_LABELS[point.weekday]}, de ${formatTime(point.opens)} à ${formatTime(point.closes)}`;
}

/** « 08:30 » → « 8 h 30 », « 12:00 » → « 12 h » */
export function formatTime(time: string): string {
    const [hours, minutes] = time.split(":").map(Number);
    return minutes ? `${hours} h ${String(minutes).padStart(2, "0")}` : `${hours} h`;
}

/** « 2026-12-26 » → « samedi 26 décembre 2026 » */
export function formatPickupDate(isoDate: string): string {
    const [year, month, day] = isoDate.split("-").map(Number);
    return new Intl.DateTimeFormat("fr-FR", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
    }).format(new Date(Date.UTC(year, month - 1, day)));
}

function toMinutes(time: string): number {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
}

function fromMinutes(total: number): string {
    return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/** Créneaux d'un marché : ["08:00-08:30", "08:30-09:00", …]. */
export function pickupSlots(point: PickupPoint): string[] {
    const slots: string[] = [];
    const end = toMinutes(point.closes);
    for (let start = toMinutes(point.opens); start + point.slotMinutes <= end; start += point.slotMinutes) {
        slots.push(`${fromMinutes(start)}-${fromMinutes(start + point.slotMinutes)}`);
    }
    return slots;
}

/** « 08:00-08:30 » → « 8 h – 8 h 30 » */
export function formatSlot(slot: string): string {
    const [start, end] = slot.split("-");
    return `${formatTime(start)} – ${formatTime(end)}`;
}

/**
 * Heure murale de Paris, représentée comme une date UTC : permet de comparer
 * des horaires de marché sans dépendre du fuseau du serveur.
 */
function parisWallClock(now: Date): Date {
    const parts = Object.fromEntries(
        new Intl.DateTimeFormat("en-GB", {
            timeZone: TIME_ZONE,
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
        })
            .formatToParts(now)
            .map((part) => [part.type, part.value])
    );
    return new Date(Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute));
}

/**
 * Prochaines dates de retrait d'un marché (« AAAA-MM-JJ »), en respectant le
 * délai de prévenance et les dates fermées.
 */
export function upcomingPickupDates(
    point: PickupPoint,
    now: Date = new Date(),
    settings: Pick<typeof pickupSettings, "minNoticeHours" | "weeksAhead" | "closedDates"> = pickupSettings
): string[] {
    const wallNow = parisWallClock(now);
    const earliest = wallNow.getTime() + settings.minNoticeHours * 3_600_000;
    const opensMinutes = toMinutes(point.opens);
    const dates: string[] = [];

    for (let offset = 0; offset < settings.weeksAhead * 7 + 7 && dates.length < settings.weeksAhead; offset++) {
        const day = new Date(
            Date.UTC(wallNow.getUTCFullYear(), wallNow.getUTCMonth(), wallNow.getUTCDate() + offset)
        );
        if (day.getUTCDay() !== point.weekday) continue;

        const isoDate = day.toISOString().slice(0, 10);
        if (settings.closedDates.includes(isoDate)) continue;
        if (day.getTime() + opensMinutes * 60_000 < earliest) continue;

        dates.push(isoDate);
    }

    return dates;
}
