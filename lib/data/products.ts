export type ProductBadge = "best-seller" | "nouveau" | "douceur" | "intense";

export const BADGE_LABELS: Record<ProductBadge, string> = {
    "best-seller": "Best-seller",
    nouveau: "Nouveau",
    douceur: "Douceur",
    intense: "Intense",
};

export const BADGE_VARIANTS: Record<ProductBadge, "primary" | "accent" | "intense"> = {
    "best-seller": "primary",
    nouveau: "accent",
    douceur: "accent",
    intense: "intense",
};
export type ProductSeason = "printemps" | "été" | "automne" | "toutes";
export type ProductTaste = "doux" | "moyen" | "intense";

/** Un miel tel qu'il est enregistré dans le catalogue. */
export interface CatalogProduct {
    /** Adresse de la fiche (/nos-miels/<slug>) : elle ne change plus après la création. */
    slug: string;
    name: string;
    price: number;
    description: string;
    shortDescription: string;
    /** Chemin d'une image du site (/images/…) ou adresse d'une photo envoyée. */
    image: string;
    badge?: ProductBadge;
    weight: string;
    harvest?: string;
    usage?: string;
    season?: ProductSeason;
    taste?: ProductTaste;
    specs?: Record<string, string>;
    nutrition?: Record<string, string>;
    apiculteurNote?: string;
    /** Mis en avant sur l'accueil. */
    featured: boolean;
    /** Un miel masqué disparaît du site sans être supprimé. */
    visible: boolean;
    /** Ordre d'affichage : le plus petit d'abord. */
    position: number;
}

/** Un miel affiché sur le site, avec sa disponibilité. */
export interface Product extends CatalogProduct {
    inStock: boolean;
    /** Pots restants, si le stock est suivi. */
    quantity?: number;
}

/**
 * Catalogue de départ : utilisé sans base de données (développement, tests)
 * et recopié dans Supabase par la migration « catalogue ». Ensuite, le
 * catalogue se modifie depuis l'administration.
 */
export const seedProducts: CatalogProduct[] = [
    {
        name: "Miel d'Acacia",
        slug: "miel-acacia",
        price: 14.0,
        description:
            "Limpide et liquide, ce miel est apprécié pour sa grande douceur et son index glycémique modéré. Parfait pour sucrer les thés et infusions sans en altérer les saveurs.",
        shortDescription:
            "Limpide et liquide, apprécié pour sa grande douceur et son index glycémique modéré.",
        image: "/images/products/miel-acacia.jpg",
        badge: "douceur",
        weight: "500g",
        harvest: "Mai",
        usage: "Pour sucrer les thés",
        season: "printemps",
        taste: "doux",
        featured: true,
        visible: true,
        position: 10,
    },
    {
        name: "Miel de Châtaignier",
        slug: "miel-chataignier",
        price: 11.0,
        description:
            "Un miel de caractère, corsé et boisé, parfait pour les amateurs de saveurs puissantes. Sa couleur ambrée foncée et son goût persistant en font un allié idéal des fromages et plats rustiques.",
        shortDescription:
            "Un miel de caractère, corsé et boisé, parfait pour les amateurs de saveurs puissantes.",
        image: "/images/products/miel-chataignier.jpg",
        badge: "intense",
        weight: "500g",
        harvest: "Septembre",
        usage: "Accompagne les fromages",
        season: "automne",
        taste: "intense",
        featured: true,
        visible: true,
        position: 20,
    },
    {
        name: "Miel de Printemps",
        slug: "miel-printemps",
        price: 12.5,
        description:
            "Un miel onctueux récolté en début de saison, aux notes florales délicates rappelant les vergers en fleurs. Sa texture crémeuse et son goût subtil en font un favori du petit-déjeuner.",
        shortDescription:
            "Un miel onctueux récolté en début de saison. Notes florales délicates.",
        image: "/images/products/miel-printemps.jpg",
        badge: "nouveau",
        weight: "500g",
        harvest: "Avril",
        usage: "Idéal sur tartines",
        season: "printemps",
        taste: "doux",
        featured: true,
        visible: true,
        position: 30,
        specs: {
            "Origine": "Rucher de Charente",
            "Poids net": "500g",
            "Récolte": "Avril",
            "DLUO": "24 mois",
        },
        nutrition: {
            "Énergie": "320 kcal / 100g",
            "Glucides": "80 g",
            "Protéines": "0.3 g",
            "Lipides": "0 g",
        },
        apiculteurNote:
            "Ce miel de printemps est issu des premières floraisons du verger. Il révèle des arômes fruités et une douceur légère, parfait sur des tartines ou dans un yaourt.",
    },
    {
        name: "Miel de Colza",
        slug: "miel-colza",
        price: 11.0,
        description:
            "Un miel blanc à la texture fine et crémeuse, récolté sur les vastes champs dorés de colza. Son goût délicat et sa consistance en font un excellent ingrédient pour la cuisine et la pâtisserie.",
        shortDescription:
            "Un miel blanc à la texture fine, récolté sur les vastes champs dorés.",
        image: "/images/products/miel-colza.jpg",
        weight: "500g",
        harvest: "Mai",
        usage: "Cuisine et pâtisserie",
        season: "printemps",
        taste: "doux",
        featured: false,
        visible: true,
        position: 40,
    },
    {
        name: "Miel Toutes Fleurs",
        slug: "miel-toutes-fleurs",
        price: 13.5,
        description:
            "Le reflet de la biodiversité locale. Un mélange naturel des nectars de saison, offrant un bouquet de saveurs unique qui varie d'une récolte à l'autre.",
        shortDescription:
            "Le reflet de la biodiversité locale. Un mélange naturel des nectars de saison.",
        image: "/images/products/miel-fleurs.jpg",
        weight: "500g",
        harvest: "Juin",
        usage: "Usage quotidien",
        season: "été",
        taste: "moyen",
        featured: false,
        visible: true,
        position: 50,
    },
];
