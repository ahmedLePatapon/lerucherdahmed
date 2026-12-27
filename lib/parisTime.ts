/** Dates et heures à Paris, quel que soit le fuseau du serveur. */

const TIME_ZONE = "Europe/Paris";

/** Date du jour à Paris, « AAAA-MM-JJ ». */
export function parisToday(now: Date = new Date()): string {
    return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(now);
}

/** Heure à Paris, « HH:MM ». */
export function parisClock(now: Date = new Date()): string {
    return new Intl.DateTimeFormat("fr-FR", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now);
}

/** « 2026-12-31 » + 1 → « 2027-01-01 ». */
export function addDays(isoDate: string, days: number): string {
    const [year, month, day] = isoDate.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

/** « 2026-12-26 » - 3 ans → « 2023-12-26 » (le 29 février devient le 28, comme dans Postgres). */
export function subtractYears(isoDate: string, years: number): string {
    const [year, month, day] = isoDate.split("-").map(Number);
    const target = new Date(Date.UTC(year - years, month - 1, day));
    if (target.getUTCMonth() !== month - 1) target.setUTCDate(0);
    return target.toISOString().slice(0, 10);
}

/** Décalage de Paris par rapport à UTC à cet instant, en minutes (60 l'hiver, 120 l'été). */
function parisOffsetMinutes(instant: Date): number {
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
            .formatToParts(instant)
            .map((part) => [part.type, part.value])
    );
    const wall = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute);
    return Math.round((wall - instant.getTime()) / 60_000);
}

/** Instant correspondant à une heure de Paris : (« 2026-12-26 », « 08:30 ») → 07:30 UTC. */
export function parisTimeToDate(isoDate: string, time: string): Date {
    const [year, month, day] = isoDate.split("-").map(Number);
    const [hours, minutes] = time.split(":").map(Number);
    const wall = Date.UTC(year, month - 1, day, hours, minutes);
    // Deux passes : le décalage dépend de l'instant cherché (heure d'été).
    let instant = wall - parisOffsetMinutes(new Date(wall)) * 60_000;
    instant = wall - parisOffsetMinutes(new Date(instant)) * 60_000;
    return new Date(instant);
}
