import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { seedProducts as products } from "@/lib/data/products";
import { getAllRencontres } from "@/lib/data/rencontres";
import { formatAddress, salesTerms } from "@/lib/data/sales";

const publicDir = join(__dirname, "..", "..", "public");

describe("catalogue", () => {
    it("a des slugs uniques et des prix positifs", () => {
        const slugs = products.map((p) => p.slug);
        expect(new Set(slugs).size).toBe(slugs.length);
        for (const product of products) {
            expect(product.slug, product.name).toMatch(/^[a-z0-9-]+$/);
            expect(product.price, product.name).toBeGreaterThan(0);
        }
    });

    it("n'utilise que des images présentes dans public/", () => {
        for (const product of products) {
            expect(product.image, product.name).toMatch(/^\//);
            expect(existsSync(join(publicDir, product.image)), product.image).toBe(true);
        }
    });

    it("affiche au moins un miel sur le site", () => {
        expect(products.some((p) => p.visible)).toBe(true);
    });
});

describe("rencontres", () => {
    it("ont des slugs uniques", () => {
        const slugs = getAllRencontres().map((r) => r.slug);
        expect(new Set(slugs).size).toBe(slugs.length);
    });
});

describe("formatAddress", () => {
    it("assemble l'adresse sur une ligne en ignorant les champs vides", () => {
        expect(formatAddress({ street: "14 rue grande", postalCode: "16370", city: "Val-de-Cognac", country: "France" })).toBe(
            "14 rue grande, 16370 Val-de-Cognac, France"
        );
        expect(formatAddress({ street: "  ", postalCode: "16370", city: "Val-de-Cognac", country: "" })).toBe(
            "16370 Val-de-Cognac"
        );
    });
});

describe("conditions de vente", () => {
    it("indiquent au moins un moyen de paiement au retrait", () => {
        expect(salesTerms.paymentMethods.length).toBeGreaterThan(0);
    });
});
