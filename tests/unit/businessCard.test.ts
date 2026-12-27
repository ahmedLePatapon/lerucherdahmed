import { describe, expect, it } from "vitest";
import { businessVCard, ownerName, upcomingMarkets } from "@/lib/businessCard";
import { contactInfo } from "@/lib/data/contact";
import { seedPickupPoints } from "@/lib/data/pickup";

describe("carte de visite", () => {
    it("sépare le prénom et le nom de l'exploitant", () => {
        expect(ownerName("Ahmed BENLEBNA")).toEqual({ first: "Ahmed", last: "Benlebna" });
        expect(ownerName("Marie DUPONT-MOREAU")).toEqual({ first: "Marie", last: "Dupont-Moreau" });
    });

    it("produit une fiche contact que le téléphone sait enregistrer", () => {
        const card = businessVCard();
        expect(card.startsWith("BEGIN:VCARD\r\nVERSION:3.0\r\n")).toBe(true);
        expect(card.endsWith("END:VCARD\r\n")).toBe(true);
        expect(card).toContain(`TEL;TYPE=CELL,VOICE:${contactInfo.phone.replace(/\s/g, "")}`);
        expect(card).toContain(`EMAIL;TYPE=INTERNET:${contactInfo.email}`);
        expect(card).toContain("ORG:Le Rucher d'Ahmed");
        // Les virgules et points-virgules d'une valeur sont échappés.
        expect(card).toMatch(/NOTE:Miel artisanal de Charente\\, à retirer/);
    });
});

describe("prochains marchés", () => {
    // Samedi 08:00–12:30 et dimanche 08:30–12:30.
    const [saturday, sunday] = seedPickupPoints;

    it("donne les 5 prochains jours de marché, dans l'ordre, tous marchés confondus", () => {
        const markets = upcomingMarkets(seedPickupPoints, [], { date: "2027-01-01", time: "10:00" });
        expect(markets.map(({ date, point }) => `${date} ${point.id}`)).toEqual([
            `2027-01-02 ${saturday.id}`,
            `2027-01-03 ${sunday.id}`,
            `2027-01-09 ${saturday.id}`,
            `2027-01-10 ${sunday.id}`,
            `2027-01-16 ${saturday.id}`,
        ]);
    });

    it("garde le marché du jour jusqu'à sa fin et saute les dates fermées", () => {
        const during = upcomingMarkets(seedPickupPoints, [], { date: "2027-01-02", time: "12:00" }, 1);
        expect(during[0].date).toBe("2027-01-02");
        const after = upcomingMarkets(seedPickupPoints, [], { date: "2027-01-02", time: "12:30" }, 1);
        expect(after[0].date).toBe("2027-01-03");
        const closed = upcomingMarkets(seedPickupPoints, [{ pointId: sunday.id, date: "2027-01-03" }], { date: "2027-01-02", time: "13:00" }, 2);
        expect(closed.map(({ date }) => date)).toEqual(["2027-01-09", "2027-01-10"]);
    });

    it("ne propose rien sans marché", () => {
        expect(upcomingMarkets([], [], { date: "2027-01-01", time: "10:00" })).toEqual([]);
    });
});
