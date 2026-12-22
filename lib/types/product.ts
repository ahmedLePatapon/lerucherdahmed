export type ProductBadge = "best-seller" | "nouveau" | "douceur" | "intense";

export interface ProductSpecs {
    origin?: string;
    harvestYear?: string;
    season?: string;
    tasteProfile?: string;
    bestBefore?: string;
}

// Valeurs pour 100 g, sans unité : kcal pour l'énergie, grammes pour le reste
export interface ProductNutrition {
    energy?: string;
    carbs?: string;
    sugars?: string;
    protein?: string;
    fat?: string;
}

export interface Product {
    id: string;
    name: string;
    slug: string;
    price: number;
    description: string;
    shortDescription: string;
    images: string[]; // La première est l'image principale
    badge?: ProductBadge | null;
    rating: number;
    weight: string;
    harvest?: string;
    usage?: string;
    season?: "printemps" | "été" | "automne" | "toutes";
    taste?: "doux" | "moyen" | "intense";
    inStock: boolean;
    featured: boolean;
    quantity?: number;
    specs?: ProductSpecs;
    nutrition?: ProductNutrition;
    beekeeperNote?: string;
}
