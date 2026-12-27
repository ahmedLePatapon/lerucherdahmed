import { contactInfo } from "@/lib/data/contact";
import type { PickupPoint } from "@/lib/data/pickup";
import { sellerInfo } from "@/lib/data/sales";
import { addDays } from "@/lib/parisTime";
import { SITE_NAME, SITE_URL } from "@/lib/seo";

/** « Ahmed BENLEBNA » → prénom « Ahmed », nom « Benlebna ». */
export function ownerName(owner: string = sellerInfo.owner): { first: string; last: string } {
    const [first = "", ...rest] = owner.trim().split(/\s+/);
    const last = rest.join(" ").toLowerCase().replace(/(^|[\s-])\p{L}/gu, (letter) => letter.toUpperCase());
    return { first, last };
}

/** Échappe une valeur de vCard (RFC 6350 : virgules, points-virgules, retours à la ligne). */
function escape(value: string): string {
    return value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/([,;])/g, "\\$1");
}

/** Fiche contact (vCard 3.0) que le téléphone propose d'enregistrer. */
export function businessVCard(): string {
    const { first, last } = ownerName();
    const { address } = contactInfo;
    const lines = [
        "BEGIN:VCARD",
        "VERSION:3.0",
        `N:${escape(last)};${escape(first)};;;`,
        `FN:${escape(`${first} ${last}`.trim())}`,
        `ORG:${escape(SITE_NAME)}`,
        "TITLE:Apiculteur",
        `TEL;TYPE=CELL,VOICE:${contactInfo.phone.replace(/\s/g, "")}`,
        `EMAIL;TYPE=INTERNET:${contactInfo.email}`,
        `URL:${SITE_URL}`,
        `ADR;TYPE=WORK:;;${escape(address.street ?? "")};${escape(address.city)};;${escape(address.postalCode)};${escape(address.country)}`,
        `NOTE:${escape("Miel artisanal de Charente, à retirer sur nos marchés. Commandes : " + SITE_URL + "/commander")}`,
        "END:VCARD",
    ];
    return `${lines.join("\r\n")}\r\n`;
}

/**
 * Les prochains jours de marché, tous marchés confondus, sans les dates
 * fermées. Le marché du jour compte tant qu'il n'est pas terminé.
 * `now` : date « AAAA-MM-JJ » et heure « HH:MM » à Paris.
 */
export function upcomingMarkets(
    points: PickupPoint[],
    closures: { pointId: string; date: string }[],
    now: { date: string; time: string },
    count = 5
): { date: string; point: PickupPoint }[] {
    if (points.length === 0) return [];
    const upcoming: { date: string; point: PickupPoint }[] = [];
    // Une année suffit à trouver `count` dates, même avec beaucoup de fermetures.
    for (let offset = 0; offset < 366 && upcoming.length < count; offset++) {
        const date = addDays(now.date, offset);
        const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
        const ofDay = points
            .filter((point) => point.weekday === weekday)
            .filter((point) => offset > 0 || point.closes > now.time)
            .filter((point) => !closures.some((closure) => closure.pointId === point.id && closure.date === date))
            .sort((a, b) => a.opens.localeCompare(b.opens));
        for (const point of ofDay) upcoming.push({ date, point });
    }
    return upcoming.slice(0, count);
}
