import { describe, expect, it } from "vitest";
import {
    formatPickupDate,
    formatSchedule,
    formatSlot,
    formatTime,
    seedPickupPoints,
    pickupSlots,
    upcomingPickupDates,
    type PickupPoint,
} from "@/lib/data/pickup";

const saturdayMarket: PickupPoint = {
    id: "samedi",
    name: "Marché du samedi",
    address: "Place du marché",
    weekday: 6,
    opens: "08:00",
    closes: "12:30",
    slotMinutes: 30,
};

const settings = { minNoticeHours: 24, weeksAhead: 4, closedDates: [] as string[] };

// Mercredi 23 décembre 2026, 10 h à Paris (UTC+1).
const wednesdayMorning = new Date("2026-12-23T09:00:00Z");

describe("pickupSlots", () => {
    it("découpe les horaires du marché en créneaux", () => {
        const slots = pickupSlots(saturdayMarket);
        expect(slots).toHaveLength(9);
        expect(slots[0]).toBe("08:00-08:30");
        expect(slots.at(-1)).toBe("12:00-12:30");
    });

    it("ignore un dernier créneau incomplet", () => {
        expect(pickupSlots({ ...saturdayMarket, opens: "08:00", closes: "10:00", slotMinutes: 45 })).toEqual([
            "08:00-08:45",
            "08:45-09:30",
        ]);
    });
});

describe("upcomingPickupDates", () => {
    it("propose les prochains jours de marché", () => {
        expect(upcomingPickupDates(saturdayMarket, wednesdayMorning, settings)).toEqual([
            "2026-12-26",
            "2027-01-02",
            "2027-01-09",
            "2027-01-16",
        ]);
    });

    it("respecte le délai de prévenance", () => {
        // Vendredi 25 à 9 h : le marché du samedi 8 h est dans 23 h, trop tard.
        expect(upcomingPickupDates(saturdayMarket, new Date("2026-12-25T08:00:00Z"), settings)[0]).toBe(
            "2027-01-02"
        );
        // Vendredi 25 à 7 h : 25 h avant, c'est encore possible.
        expect(upcomingPickupDates(saturdayMarket, new Date("2026-12-25T06:00:00Z"), settings)[0]).toBe(
            "2026-12-26"
        );
    });

    it("saute les dates fermées sans réduire le nombre de dates proposées", () => {
        const dates = upcomingPickupDates(saturdayMarket, wednesdayMorning, {
            ...settings,
            closedDates: ["2026-12-26"],
        });
        expect(dates).toEqual(["2027-01-02", "2027-01-09", "2027-01-16", "2027-01-23"]);
    });

    it("raisonne en heure de Paris, quel que soit le fuseau du serveur", () => {
        // 25 décembre 23 h 30 UTC = samedi 26 décembre 0 h 30 à Paris.
        const lateFriday = new Date("2026-12-25T23:30:00Z");
        expect(upcomingPickupDates(saturdayMarket, lateFriday, { ...settings, minNoticeHours: 0 })[0]).toBe(
            "2026-12-26"
        );
    });

    it("tient compte du passage à l'heure d'été", () => {
        // Samedi 27 mars 2027, 7 h 30 à Paris (UTC+1) ; l'heure d'été commence le lendemain.
        const sundayMarket = { ...saturdayMarket, weekday: 0 as const, opens: "08:00" };
        expect(
            upcomingPickupDates(sundayMarket, new Date("2027-03-27T06:30:00Z"), { ...settings, minNoticeHours: 24 })[0]
        ).toBe("2027-03-28");
    });
});

describe("formatage", () => {
    it("formate les heures, créneaux, jours et dates en français", () => {
        expect(formatTime("08:00")).toBe("8 h");
        expect(formatTime("12:30")).toBe("12 h 30");
        expect(formatSlot("08:30-09:00")).toBe("8 h 30 – 9 h");
        expect(formatSchedule(saturdayMarket)).toBe("samedi, de 8 h à 12 h 30");
        expect(formatPickupDate("2026-12-26")).toBe("samedi 26 décembre 2026");
    });
});

describe("points de retrait configurés", () => {
    it("ont des identifiants uniques et au moins un créneau", () => {
        const ids = seedPickupPoints.map((point) => point.id);
        expect(new Set(ids).size).toBe(ids.length);
        for (const point of seedPickupPoints) {
            expect(point.opens, point.id).toMatch(/^\d{2}:\d{2}$/);
            expect(point.closes, point.id).toMatch(/^\d{2}:\d{2}$/);
            expect(pickupSlots(point).length, point.id).toBeGreaterThan(0);
        }
    });
});
