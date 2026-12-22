export interface Product {
    id: string;
    name: string;
    slug: string;
    price: number;
    description: string;
    shortDescription: string;
    image: string;
    badge?: "best-seller" | "nouveau" | "douceur" | "intense";
    rating: number;
    weight: string;
    harvest?: string;
    usage?: string;
    season?: "printemps" | "été" | "automne" | "toutes";
    taste?: "doux" | "moyen" | "intense";
    inStock: boolean;
    featured: boolean;
    specs?: Record<string, string>;
    nutrition?: Record<string, string>;
    apiculteurNote?: string;
    quantity?: number;
}

export const products: Product[] = [
    {
        id: "2",
        name: "Miel d'Acacia",
        slug: "miel-acacia",
        price: 14.0,
        description:
            "Limpide et liquide, ce miel est apprécié pour sa grande douceur et son index glycémique modéré. Parfait pour sucrer les thés et infusions sans en altérer les saveurs.",
        shortDescription:
            "Limpide et liquide, apprécié pour sa grande douceur et son index glycémique modéré.",
        image: "/images/products/miel-acacia.jpg",
        badge: "douceur",
        rating: 4.8,
        weight: "500g",
        harvest: "Mai",
        usage: "Pour sucrer les thés",
        season: "printemps",
        taste: "doux",
        inStock: true,
        featured: true,
    },
    {
        id: "3",
        name: "Miel de Châtaignier",
        slug: "miel-chataignier",
        price: 11.0,
        description:
            "Un miel de caractère, corsé et boisé, parfait pour les amateurs de saveurs puissantes. Sa couleur ambrée foncée et son goût persistant en font un allié idéal des fromages et plats rustiques.",
        shortDescription:
            "Un miel de caractère, corsé et boisé, parfait pour les amateurs de saveurs puissantes.",
        image: "/images/products/miel-chataignier.jpg",
        badge: "intense",
        rating: 5.0,
        weight: "500g",
        harvest: "Septembre",
        usage: "Accompagne les fromages",
        season: "automne",
        taste: "intense",
        inStock: true,
        featured: true,
    },
    {
        id: "4",
        name: "Miel de Printemps",
        slug: "miel-printemps",
        price: 12.5,
        description:
            "Un miel onctueux récolté en début de saison, aux notes florales délicates rappelant les vergers en fleurs. Sa texture crémeuse et son goût subtil en font un favori du petit-déjeuner.",
        shortDescription:
            "Un miel onctueux récolté en début de saison. Notes florales délicates.",
        image: "/images/products/miel-printemps.jpg",
        badge: "nouveau",
        rating: 4.7,
        weight: "500g",
        harvest: "Avril",
        usage: "Idéal sur tartines",
        season: "printemps",
        taste: "doux",
        inStock: true,
        featured: true,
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
        id: "5",
        name: "Miel de Colza",
        slug: "miel-colza",
        price: 11.0,
        description:
            "Un miel blanc à la texture fine et crémeuse, récolté sur les vastes champs dorés de colza. Son goût délicat et sa consistance en font un excellent ingrédient pour la cuisine et la pâtisserie.",
        shortDescription:
            "Un miel blanc à la texture fine, récolté sur les vastes champs dorés.",
        image: "/images/products/miel-colza.jpg",
        rating: 4.6,
        weight: "500g",
        harvest: "Mai",
        usage: "Cuisine et pâtisserie",
        season: "printemps",
        taste: "doux",
        inStock: true,
        featured: false,
    },
    {
        id: "6",
        name: "Miel Toutes Fleurs",
        slug: "miel-toutes-fleurs",
        price: 13.5,
        description:
            "Le reflet de la biodiversité locale. Un mélange naturel des nectars de saison, offrant un bouquet de saveurs unique qui varie d'une récolte à l'autre.",
        shortDescription:
            "Le reflet de la biodiversité locale. Un mélange naturel des nectars de saison.",
        image: "/images/products/miel-fleurs.jpg",
        rating: 4.8,
        weight: "500g",
        harvest: "Juin",
        usage: "Usage quotidien",
        season: "été",
        taste: "moyen",
        inStock: true,
        featured: false,
    },
];

export const featuredProducts = products.filter((p) => p.featured);

export function getProductBySlug(slug: string): Product | undefined {
    return products.find((p) => p.slug === slug);
}

export function getProductsByFilter(filters: {
    season?: Product["season"];
    taste?: Product["taste"];
}): Product[] {
    return products.filter((product) => {
        if (filters.season && product.season !== filters.season) return false;
        if (filters.taste && product.taste !== filters.taste) return false;
        return true;
    });
}
