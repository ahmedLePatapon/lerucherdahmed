import { describe, expect, it } from "vitest";
import {
    formatPairs,
    productFormValues,
    readProductForm,
    slugify,
    validateProduct,
    type ProductFormValues,
} from "@/lib/admin/productForm";
import { MAX_IMAGE_BYTES, detectImageType, readProductImage } from "@/lib/admin/productImage";
import { seedProducts } from "@/lib/data/products";
import { TINY_PNG } from "../support/fixtures";

const values = (overrides: Partial<ProductFormValues> = {}): ProductFormValues => ({
    ...productFormValues(),
    slug: "miel-de-lavande",
    name: "Miel de Lavande",
    price: "15,90",
    shortDescription: "Un miel parfumé des collines.",
    description: "Un miel parfumé, récolté au cœur de l'été sur les champs de lavande.",
    ...overrides,
});

const IMAGE = "/images/products/miel-acacia.jpg";

describe("slugify", () => {
    it("fait une adresse lisible à partir du nom", () => {
        expect(slugify("Miel de Châtaignier")).toBe("miel-de-chataignier");
        expect(slugify("  Miel d'Acacia — Œuvre n°2 ! ")).toBe("miel-d-acacia-oeuvre-n-2");
        expect(slugify("!!!")).toBe("");
        expect(slugify("a".repeat(80)).length).toBe(60);
    });
});

describe("formulaire d'un miel", () => {
    it("retrouve un miel existant à l'identique", () => {
        for (const product of seedProducts) {
            const result = validateProduct(productFormValues(product), { image: product.image, creating: false });
            expect(result).toEqual({ ok: true, product });
        }
    });

    it("lit le formulaire : cases à cocher et retours à la ligne", () => {
        const form = new FormData();
        form.set("name", "  Miel  ");
        form.set("description", "Ligne 1\r\nLigne 2");
        form.set("visible", "on");
        const read = readProductForm(form);
        expect(read).toMatchObject({ name: "Miel", description: "Ligne 1\nLigne 2", visible: true, featured: false, badge: "" });
    });

    it("accepte un nouveau miel et convertit le prix, les listes et les champs vides", () => {
        const result = validateProduct(
            values({
                badge: "nouveau",
                season: "été",
                harvest: "",
                specs: "Origine : Charente\n\nPoids net: 500g",
                nutrition: "",
                visible: true,
            }),
            { image: IMAGE, creating: true }
        );
        expect(result).toEqual({
            ok: true,
            product: expect.objectContaining({
                slug: "miel-de-lavande",
                price: 15.9,
                badge: "nouveau",
                season: "été",
                harvest: undefined,
                specs: { Origine: "Charente", "Poids net": "500g" },
                nutrition: undefined,
                visible: true,
                image: IMAGE,
            }),
        });
    });

    it.each([
        ["0", "price"],
        ["12,555", "price"],
        ["1001", "price"],
        ["douze", "price"],
    ])("refuse le prix « %s »", (price, field) => {
        const result = validateProduct(values({ price }), { image: IMAGE, creating: true });
        expect(result.ok ? {} : result.errors).toHaveProperty(field);
    });

    it("refuse une adresse mal formée ou réservée, seulement à la création", () => {
        for (const slug of ["Miel Lavande", "-miel", "miel--lavande", "nouveau", ""]) {
            const result = validateProduct(values({ slug }), { image: IMAGE, creating: true });
            expect(result.ok ? {} : result.errors, slug).toHaveProperty("slug");
        }
        // En modification, l'adresse ne change pas : elle n'est pas revérifiée.
        expect(validateProduct(values({ slug: "miel-acacia" }), { image: IMAGE, creating: false }).ok).toBe(true);
    });

    it("signale chaque champ invalide", () => {
        const result = validateProduct(
            values({
                name: "M",
                weight: "",
                shortDescription: "Court",
                description: "Trop court",
                badge: "promo",
                season: "hiver",
                taste: "salé",
                specs: "Sans séparateur",
                nutrition: "Énergie : 1\nÉnergie : 2",
                position: "-1",
            }),
            { image: "", creating: true }
        );
        expect(result.ok ? [] : Object.keys(result.errors).sort()).toEqual(
            [
                "badge",
                "description",
                "image",
                "name",
                "nutrition",
                "position",
                "season",
                "shortDescription",
                "specs",
                "taste",
                "weight",
            ].sort()
        );
    });

    it("limite le nombre de lignes de la fiche technique", () => {
        const specs = Array.from({ length: 13 }, (_, index) => `Ligne ${index} : valeur`).join("\n");
        const result = validateProduct(values({ specs }), { image: IMAGE, creating: true });
        expect(result.ok ? {} : result.errors).toHaveProperty("specs");
    });

    it("écrit une ligne « Libellé : valeur » par information", () => {
        expect(formatPairs({ Origine: "Charente", DLUO: "24 mois" })).toBe("Origine : Charente\nDLUO : 24 mois");
        expect(formatPairs(undefined)).toBe("");
    });

    it("masque un nouveau miel par défaut", () => {
        expect(productFormValues(undefined, 60)).toMatchObject({ visible: false, featured: false, position: "60" });
    });
});

describe("photos envoyées", () => {
    it("reconnaît le format au contenu du fichier", () => {
        expect(detectImageType(TINY_PNG)).toBe("image/png");
        expect(detectImageType(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
        expect(detectImageType(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 "))).toBe("image/webp");
        expect(detectImageType(new TextEncoder().encode("<svg xmlns=…>"))).toBeNull();
    });

    it("refuse un fichier trop lourd ou qui n'est pas une photo, et ignore un champ vide", async () => {
        expect(await readProductImage(null)).toEqual({ kind: "none" });
        expect(await readProductImage(new File([], ""))).toEqual({ kind: "none" });
        expect(await readProductImage(new File(["<svg/>"], "photo.png", { type: "image/png" }))).toMatchObject({
            kind: "error",
        });
        expect(await readProductImage(new File([new Uint8Array(MAX_IMAGE_BYTES + 1)], "grosse.jpg"))).toMatchObject({
            kind: "error",
        });
        expect(await readProductImage(new File([TINY_PNG], "photo.jpg"))).toMatchObject({
            kind: "ok",
            image: { contentType: "image/png" },
        });
    });
});
