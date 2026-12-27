import { describe, expect, it } from "vitest";
import { isAdminEmail, isPublicAdminPath, readAuthenticatorCode, safeAdminPath } from "@/lib/admin/config";
import { closureReason, isUuid, optionalInteger, withNotice } from "@/lib/admin/forms";
import { groupByDate, isIsoDate, orderContents, parseOrderQuery, preparationSheet } from "@/lib/admin/orders";
import { parisToday } from "@/lib/parisTime";
import { seedPickupPoints } from "@/lib/data/pickup";
import type { OrderStatus, StoredOrder } from "@/lib/orderStore/types";

const POINT_IDS = seedPickupPoints.map((point) => point.id);

describe("accès à l'administration", () => {
    const env = { ADMIN_EMAILS: " Rucher@Example.fr , autre@example.fr" };

    it("n'accepte que les adresses listées, sans tenir compte de la casse", () => {
        expect(isAdminEmail("rucher@example.fr", env)).toBe(true);
        expect(isAdminEmail(" AUTRE@example.fr ", env)).toBe(true);
        expect(isAdminEmail("intrus@example.fr", env)).toBe(false);
        expect(isAdminEmail(null, env)).toBe(false);
    });

    it("refuse tout le monde sans ADMIN_EMAILS", () => {
        expect(isAdminEmail("rucher@example.fr", {})).toBe(false);
        expect(isAdminEmail("", { ADMIN_EMAILS: "" })).toBe(false);
    });

    it("n'ouvre sans session que les pages de connexion", () => {
        expect(isPublicAdminPath("/admin/connexion")).toBe(true);
        expect(isPublicAdminPath("/admin/connexion/lien")).toBe(true);
        expect(isPublicAdminPath("/admin/connexion/code")).toBe(true);
        expect(isPublicAdminPath("/admin")).toBe(false);
        expect(isPublicAdminPath("/admin/connexionx")).toBe(false);
    });

    it("lit le code à 6 chiffres de l'application d'authentification", () => {
        expect(readAuthenticatorCode("123456")).toBe("123456");
        expect(readAuthenticatorCode(" 123 456 ")).toBe("123456");
        for (const invalid of ["12345", "1234567", "12345a", "", null]) {
            expect(readAuthenticatorCode(invalid)).toBeNull();
        }
    });

    it("ne renvoie qu'à une page de l'administration après une action", () => {
        expect(safeAdminPath("/admin?statut=toutes")).toBe("/admin?statut=toutes");
        expect(safeAdminPath("/admin/stock")).toBe("/admin/stock");
        for (const unsafe of ["https://evil.example", "//evil.example", "/administrateur", "/admin/..//evil", "/admin\\evil", null]) {
            expect(safeAdminPath(unsafe)).toBe("/admin");
        }
    });
});

describe("formulaires", () => {
    it("lit un entier optionnel dans ses bornes", () => {
        expect(optionalInteger("", 0, 10)).toBeNull();
        expect(optionalInteger("0", 0, 10)).toBe(0);
        expect(optionalInteger("10", 0, 10)).toBe(10);
        for (const invalid of ["11", "-1", "2.5", "1e3", "abc", " 3"]) expect(optionalInteger(invalid, 0, 10)).toBeUndefined();
    });

    it("vérifie les identifiants et les dates", () => {
        expect(isUuid("0b6f3c0e-6f1d-4f7c-9f0e-2a1b3c4d5e6f")).toBe(true);
        expect(isUuid("pas-un-uuid")).toBe(false);
        expect(isIsoDate("2026-12-26")).toBe(true);
        expect(isIsoDate("2026-02-30")).toBe(false);
        expect(isIsoDate("26/12/2026")).toBe(false);
    });

    it("nettoie le motif d'une fermeture", () => {
        expect(closureReason("  Congés\n d'hiver ")).toBe("Congés  d'hiver");
        expect(closureReason("x".repeat(300))).toHaveLength(200);
    });

    it("ajoute le message à afficher en gardant les filtres", () => {
        expect(withNotice("/admin?statut=toutes&notice=ancien", "statut")).toBe("/admin?statut=toutes&notice=statut");
        expect(withNotice("/admin/stock", "stock")).toBe("/admin/stock?notice=stock");
    });

    it("donne la date du jour à Paris", () => {
        expect(parisToday(new Date("2026-12-26T23:30:00Z"))).toBe("2026-12-27");
        expect(parisToday(new Date("2026-07-01T21:59:00Z"))).toBe("2026-07-01");
    });
});

describe("liste des commandes", () => {
    it("montre par défaut les commandes à retirer à partir d'aujourd'hui", () => {
        expect(parseOrderQuery({}, "2026-12-23", POINT_IDS)).toMatchObject({
            statusKey: "a-retirer",
            from: "2026-12-23",
            to: "",
            filter: { statuses: ["confirmee"], from: "2026-12-23", to: undefined, pointId: undefined },
        });
    });

    it("lit les filtres de l'URL et ignore les valeurs inconnues", () => {
        const pointId = seedPickupPoints[0].id;
        expect(
            parseOrderQuery({ statut: "toutes", marche: pointId, du: "", au: "2027-01-31" }, "2026-12-23", POINT_IDS).filter
        ).toEqual({ statuses: undefined, pointId, from: undefined, to: "2027-01-31" });
        expect(parseOrderQuery({ statut: "inconnu", marche: "ailleurs", du: "hier" }, "2026-12-23", POINT_IDS)).toMatchObject({
            statusKey: "a-retirer",
            pointId: "",
            from: "",
        });
    });
});

let counter = 0;
function stored(overrides: { pointId?: string; date?: string; slot?: string; status?: OrderStatus; lines?: [string, number][] }): StoredOrder {
    counter += 1;
    const point = seedPickupPoints.find((candidate) => candidate.id === overrides.pointId) ?? seedPickupPoints[0];
    const lines = (overrides.lines ?? [["Miel d'Acacia", 1]]).map(([name, quantity]) => ({
        slug: name.toLowerCase().replace(/\W+/g, "-"),
        name,
        weight: "500g",
        unitPrice: 10,
        quantity,
        total: 10 * quantity,
    }));
    return {
        id: `id-${counter}`,
        reference: `RA-000000-${String(counter).padStart(4, "0")}`,
        status: overrides.status ?? "confirmee",
        lines,
        total: lines.reduce((sum, line) => sum + line.total, 0),
        pickup: {
            point: { id: point.id, name: point.name, address: point.address },
            date: overrides.date ?? "2026-12-26",
            slot: overrides.slot ?? "09:00-09:30",
        },
        customer: { name: `Client ${counter}`, email: "client@example.fr", phone: "0600000000", note: "" },
        createdAt: new Date(),
        confirmedAt: new Date(),
        tokenExpiresAt: null,
        reminderSentAt: null,
        reviewRequestedAt: null,
        discountPercent: 0,
    };
}

describe("fiche de préparation", () => {
    const [saturday, sunday] = seedPickupPoints;

    it("totalise les pots par miel et range les commandes par créneau", () => {
        const sheet = preparationSheet([
            stored({ pointId: sunday.id, lines: [["Miel de Colza", 1]] }),
            stored({ slot: "10:00-10:30", lines: [["Miel d'Acacia", 2], ["Miel de Châtaignier", 1]] }),
            stored({ slot: "09:00-09:30", lines: [["Miel d'Acacia", 1]] }),
            stored({ status: "retiree", lines: [["Miel de Châtaignier", 3]] }),
            stored({ status: "annulee", lines: [["Miel d'Acacia", 9]] }),
            stored({ status: "en_attente", lines: [["Miel d'Acacia", 9]] }),
        ], POINT_IDS);

        // Les marchés suivent leur ordre d'affichage.
        expect(sheet.map((market) => market.point.id)).toEqual([saturday.id, sunday.id]);
        expect(
            preparationSheet([stored({ pointId: sunday.id }), stored({})], [sunday.id, saturday.id]).map((market) => market.point.id)
        ).toEqual([sunday.id, saturday.id]);
        const [first] = sheet;
        expect(first.totals.map(({ name, quantity }) => [name, quantity])).toEqual([
            ["Miel d'Acacia", 3],
            ["Miel de Châtaignier", 4],
        ]);
        expect(first.jars).toBe(7);
        expect(first.amount).toBe(70);
        expect(first.slots.map(({ slot, orders }) => [slot, orders.length])).toEqual([
            ["09:00-09:30", 2],
            ["10:00-10:30", 1],
        ]);
    });

    it("est vide sans commande confirmée", () => {
        expect(preparationSheet([stored({ status: "annulee" })])).toEqual([]);
    });

    it("résume le contenu d'une commande", () => {
        expect(orderContents(stored({ lines: [["Miel d'Acacia", 2], ["Miel de Colza", 1]] }))).toBe(
            "2 × Miel d'Acacia (500g), 1 × Miel de Colza (500g)"
        );
    });

    it("groupe les commandes par date", () => {
        const orders = [stored({ date: "2026-12-26" }), stored({ date: "2026-12-26" }), stored({ date: "2026-12-27" })];
        expect(groupByDate(orders).map(({ date, orders: list }) => [date, list.length])).toEqual([
            ["2026-12-26", 2],
            ["2026-12-27", 1],
        ]);
    });
});
