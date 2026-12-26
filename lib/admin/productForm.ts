import {
    BADGE_LABELS,
    type CatalogProduct,
    type ProductBadge,
    type ProductSeason,
    type ProductTaste,
} from "@/lib/data/products";

/** Lecture et vérification du formulaire d'un miel, dans l'administration. */

export const PRODUCT_LIMITS = {
    name: { min: 2, max: 80 },
    slug: 60,
    weight: 20,
    shortDescription: { min: 10, max: 200 },
    description: { min: 20, max: 2000 },
    harvest: 60,
    usage: 60,
    apiculteurNote: 1000,
    maxPrice: 1000,
    maxPosition: 999,
    /** Lignes de la fiche technique ou des valeurs nutritionnelles. */
    pairs: 12,
    pairLabel: 40,
    pairValue: 80,
} as const;

export const BADGE_OPTIONS = Object.entries(BADGE_LABELS) as [ProductBadge, string][];

export const SEASON_OPTIONS: [ProductSeason, string][] = [
    ["printemps", "Printemps"],
    ["été", "Été"],
    ["automne", "Automne"],
    ["toutes", "Toutes saisons"],
];

export const TASTE_OPTIONS: [ProductTaste, string][] = [
    ["doux", "Doux"],
    ["moyen", "Moyen"],
    ["intense", "Intense"],
];

/** Adresses déjà prises par l'administration (/admin/produits/nouveau). */
const RESERVED_SLUGS = new Set(["nouveau"]);

const TEXT_FIELDS = [
    "slug",
    "name",
    "price",
    "weight",
    "shortDescription",
    "description",
    "badge",
    "harvest",
    "usage",
    "season",
    "taste",
    "specs",
    "nutrition",
    "apiculteurNote",
    "position",
] as const;

type TextField = (typeof TEXT_FIELDS)[number];

/** Ce que contient le formulaire, tel que saisi. */
export type ProductFormValues = Record<TextField, string> & { featured: boolean; visible: boolean };

export type ProductErrors = Partial<Record<TextField | "image", string>>;

/** Valeurs du formulaire pour un miel existant, ou pour un nouveau miel. */
export function productFormValues(product?: CatalogProduct, position = 0): ProductFormValues {
    return {
        slug: product?.slug ?? "",
        name: product?.name ?? "",
        price: product ? formatPriceInput(product.price) : "",
        weight: product?.weight ?? "500g",
        shortDescription: product?.shortDescription ?? "",
        description: product?.description ?? "",
        badge: product?.badge ?? "",
        harvest: product?.harvest ?? "",
        usage: product?.usage ?? "",
        season: product?.season ?? "",
        taste: product?.taste ?? "",
        specs: formatPairs(product?.specs),
        nutrition: formatPairs(product?.nutrition),
        apiculteurNote: product?.apiculteurNote ?? "",
        position: String(product?.position ?? position),
        featured: product?.featured ?? false,
        // Un nouveau miel reste masqué tant qu'on ne choisit pas de l'afficher.
        visible: product?.visible ?? false,
    };
}

export function readProductForm(form: FormData): ProductFormValues {
    const text = (name: string) => {
        const value = form.get(name);
        return typeof value === "string" ? value.replace(/\r\n?/g, "\n").trim() : "";
    };
    const values = Object.fromEntries(TEXT_FIELDS.map((name) => [name, text(name)])) as Record<TextField, string>;
    return { ...values, featured: form.get("featured") === "on", visible: form.get("visible") === "on" };
}

/** « Miel de Châtaignier » → « miel-de-chataignier ». */
export function slugify(name: string): string {
    return name
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/œ/g, "oe")
        .replace(/æ/g, "ae")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, PRODUCT_LIMITS.slug)
        .replace(/-+$/, "");
}

function formatPriceInput(price: number): string {
    return price.toFixed(2).replace(".", ",");
}

/** Une ligne « Libellé : valeur » par information. */
export function formatPairs(record: Record<string, string> | undefined): string {
    return Object.entries(record ?? {})
        .map(([label, value]) => `${label} : ${value}`)
        .join("\n");
}

function parsePairs(text: string): { pairs?: Record<string, string>; error?: string } {
    const lines = text
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
    if (lines.length > PRODUCT_LIMITS.pairs) {
        return { error: `${PRODUCT_LIMITS.pairs} lignes au plus.` };
    }
    const pairs: Record<string, string> = {};
    for (const line of lines) {
        const separator = line.indexOf(":");
        const label = line.slice(0, separator).trim();
        const value = line.slice(separator + 1).trim();
        if (separator < 0 || !label || !value) {
            return { error: `Écrivez chaque ligne sous la forme « Libellé : valeur » (ligne « ${line.slice(0, 40)} »).` };
        }
        if (label.length > PRODUCT_LIMITS.pairLabel || value.length > PRODUCT_LIMITS.pairValue) {
            return {
                error: `Libellé de ${PRODUCT_LIMITS.pairLabel} caractères et valeur de ${PRODUCT_LIMITS.pairValue} caractères au plus (ligne « ${label.slice(0, 40)} »).`,
            };
        }
        if (label in pairs) return { error: `Le libellé « ${label} » apparaît deux fois.` };
        pairs[label] = value;
    }
    return { pairs: lines.length > 0 ? pairs : undefined };
}

/** Une seule ligne, sans caractères de contrôle (noms, poids…). */
function singleLine(value: string): string {
    return value.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
}

/** Texte sur plusieurs lignes, sans caractères de contrôle autres que le retour à la ligne. */
function multiLine(value: string): string {
    return value.replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, " ").trim();
}

function oneOf<T extends string>(value: string, options: [T, string][]): T | undefined | null {
    if (value === "") return undefined;
    return options.some(([option]) => option === value) ? (value as T) : null;
}

export type ProductValidation = { ok: true; product: CatalogProduct } | { ok: false; errors: ProductErrors };

/**
 * Vérifie le formulaire. `image` est l'adresse de la photo retenue (déjà
 * envoyée, ou celle du miel existant).
 */
export function validateProduct(values: ProductFormValues, { image, creating }: { image: string; creating: boolean }): ProductValidation {
    const errors: ProductErrors = {};
    const limits = PRODUCT_LIMITS;

    const slug = values.slug;
    if (creating) {
        if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > limits.slug) {
            errors.slug = `Lettres minuscules sans accent, chiffres et tirets, ${limits.slug} caractères au plus (ex. miel-de-lavande).`;
        } else if (RESERVED_SLUGS.has(slug)) {
            errors.slug = "Cette adresse est réservée : choisissez-en une autre.";
        }
    }

    const name = singleLine(values.name);
    if (name.length < limits.name.min || name.length > limits.name.max) {
        errors.name = `Entre ${limits.name.min} et ${limits.name.max} caractères.`;
    }

    const priceText = values.price.replace(/\s|€/g, "").replace(",", ".");
    const price = Number(priceText);
    if (!/^\d+(\.\d{1,2})?$/.test(priceText) || !(price > 0) || price > limits.maxPrice) {
        errors.price = `Un prix en euros entre 0,01 et ${limits.maxPrice}, avec deux décimales au plus (ex. 12,50).`;
    }

    const weight = singleLine(values.weight);
    if (!weight || weight.length > limits.weight) {
        errors.weight = `Indiquez le poids du pot (${limits.weight} caractères au plus, ex. 500g).`;
    }

    const shortDescription = singleLine(values.shortDescription);
    if (shortDescription.length < limits.shortDescription.min || shortDescription.length > limits.shortDescription.max) {
        errors.shortDescription = `Entre ${limits.shortDescription.min} et ${limits.shortDescription.max} caractères.`;
    }

    const description = multiLine(values.description);
    if (description.length < limits.description.min || description.length > limits.description.max) {
        errors.description = `Entre ${limits.description.min} et ${limits.description.max} caractères.`;
    }

    const badge = oneOf(values.badge, BADGE_OPTIONS);
    if (badge === null) errors.badge = "Badge inconnu.";
    const season = oneOf(values.season, SEASON_OPTIONS);
    if (season === null) errors.season = "Saison inconnue.";
    const taste = oneOf(values.taste, TASTE_OPTIONS);
    if (taste === null) errors.taste = "Goût inconnu.";

    const harvest = singleLine(values.harvest);
    if (harvest.length > limits.harvest) errors.harvest = `${limits.harvest} caractères au plus.`;
    const usage = singleLine(values.usage);
    if (usage.length > limits.usage) errors.usage = `${limits.usage} caractères au plus.`;
    const apiculteurNote = multiLine(values.apiculteurNote);
    if (apiculteurNote.length > limits.apiculteurNote) errors.apiculteurNote = `${limits.apiculteurNote} caractères au plus.`;

    const specs = parsePairs(values.specs);
    if (specs.error) errors.specs = specs.error;
    const nutrition = parsePairs(values.nutrition);
    if (nutrition.error) errors.nutrition = nutrition.error;

    const position = Number(values.position);
    if (!/^\d+$/.test(values.position) || position > limits.maxPosition) {
        errors.position = `Un nombre entier entre 0 et ${limits.maxPosition}.`;
    }

    if (!image) errors.image = "Ajoutez une photo du pot.";

    if (Object.keys(errors).length > 0) return { ok: false, errors };

    return {
        ok: true,
        product: {
            slug,
            name,
            price,
            weight,
            shortDescription,
            description,
            image,
            badge: badge ?? undefined,
            harvest: harvest || undefined,
            usage: usage || undefined,
            season: season ?? undefined,
            taste: taste ?? undefined,
            specs: specs.pairs,
            nutrition: nutrition.pairs,
            apiculteurNote: apiculteurNote || undefined,
            featured: values.featured,
            visible: values.visible,
            position,
        },
    };
}
