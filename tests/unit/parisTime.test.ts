import { describe, expect, it } from "vitest";
import { addDays, parisTimeToDate, parisToday, subtractYears } from "@/lib/parisTime";

describe("heure de Paris", () => {
    it("donne la date du jour à Paris", () => {
        expect(parisToday(new Date("2026-12-26T23:30:00Z"))).toBe("2026-12-27");
        expect(parisToday(new Date("2026-07-01T21:59:00Z"))).toBe("2026-07-01");
    });

    it("ajoute des jours, y compris au changement d'année", () => {
        expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
        expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
    });

    it("retire des années comme Postgres, le 29 février devenant le 28", () => {
        expect(subtractYears("2026-12-26", 3)).toBe("2023-12-26");
        expect(subtractYears("2028-02-29", 3)).toBe("2025-02-28");
    });

    it("convertit une heure de Paris en instant, en hiver comme en été", () => {
        expect(parisTimeToDate("2026-12-26", "08:30").toISOString()).toBe("2026-12-26T07:30:00.000Z");
        expect(parisTimeToDate("2027-07-03", "08:30").toISOString()).toBe("2027-07-03T06:30:00.000Z");
        // Lendemain du passage à l'heure d'été (28 mars 2027).
        expect(parisTimeToDate("2027-03-28", "09:00").toISOString()).toBe("2027-03-28T07:00:00.000Z");
        expect(parisTimeToDate("2027-03-27", "09:00").toISOString()).toBe("2027-03-27T08:00:00.000Z");
    });
});
