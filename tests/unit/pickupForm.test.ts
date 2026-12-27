import { describe, expect, it } from "vitest";
import {
    pickupFormValues,
    pickupIdFromName,
    readPickupForm,
    validatePickupPoint,
    type PickupFormValues,
} from "@/lib/admin/pickupForm";
import { pickupSlots, seedPickupPoints } from "@/lib/data/pickup";

const values = (overrides: Partial<PickupFormValues> = {}): PickupFormValues => ({
    ...pickupFormValues(),
    id: "marche-de-cognac",
    name: "Marché de Cognac",
    address: "Place d'Armes, 16100 Cognac",
    ...overrides,
});

const errorsOf = (overrides: Partial<PickupFormValues>, creating = true) => {
    const result = validatePickupPoint(values(overrides), { creating });
    return result.ok ? {} : result.errors;
};

describe("formulaire d'un marché", () => {
    it("retrouve chaque marché existant à l'identique", () => {
        for (const point of seedPickupPoints) {
            expect(validatePickupPoint(pickupFormValues(point), { creating: false })).toEqual({ ok: true, point });
        }
    });

    it("propose un identifiant à partir du nom", () => {
        expect(pickupIdFromName("Marché de Saint-Amant-de-Boixe")).toBe("marche-de-saint-amant-de-boixe");
        expect(pickupIdFromName("  Marché d'Été ! ")).toBe("marche-d-ete");
    });

    it("lit le formulaire et accepte un nouveau marché, masqué par défaut", () => {
        const form = new FormData();
        for (const [key, value] of Object.entries(values({ weekday: "3", opens: "16:00", closes: "19:00", slotMinutes: "20" }))) {
            if (typeof value === "string") form.set(key, `  ${value} `);
        }
        const read = readPickupForm(form);
        expect(read.visible).toBe(false);
        const result = validatePickupPoint(read, { creating: true });
        expect(result).toEqual({
            ok: true,
            point: expect.objectContaining({ id: "marche-de-cognac", weekday: 3, opens: "16:00", closes: "19:00", slotMinutes: 20, details: undefined }),
        });
        if (result.ok) expect(pickupSlots(result.point)).toHaveLength(9);
    });

    it("refuse des horaires impossibles", () => {
        expect(errorsOf({ opens: "8h" })).toHaveProperty("opens");
        expect(errorsOf({ closes: "24:00" })).toHaveProperty("closes");
        expect(errorsOf({ opens: "12:00", closes: "11:00" })).toHaveProperty("closes");
        // Le marché doit contenir au moins un créneau entier.
        expect(errorsOf({ opens: "12:00", closes: "12:20", slotMinutes: "30" })).toHaveProperty("closes");
        expect(errorsOf({ slotMinutes: "25" })).toHaveProperty("slotMinutes");
        expect(errorsOf({ weekday: "7" })).toHaveProperty("weekday");
    });

    it("refuse un identifiant mal formé ou réservé, seulement à la création", () => {
        for (const id of ["Marché", "-marche", "nouveau", ""]) expect(errorsOf({ id }), id).toHaveProperty("id");
        expect(errorsOf({ id: "Marché" }, false)).not.toHaveProperty("id");
    });

    it("demande un nom et une adresse", () => {
        expect(Object.keys(errorsOf({ name: "M", address: "", position: "1000" })).sort()).toEqual(["address", "name", "position"]);
    });
});
