import type { MetadataRoute } from "next";
import type { CatalogProduct } from "@/lib/data/products";
import { getAllRencontres } from "@/lib/data/rencontres";
import { SITE_URL } from "@/lib/seo";

const staticPages: { path: string; priority: number; changeFrequency: "weekly" | "monthly" | "yearly" }[] = [
    { path: "/", priority: 1, changeFrequency: "weekly" },
    { path: "/nos-miels", priority: 0.9, changeFrequency: "weekly" },
    { path: "/nos-ruchers", priority: 0.7, changeFrequency: "monthly" },
    { path: "/notre-apiculture", priority: 0.7, changeFrequency: "monthly" },
    { path: "/pourquoi-notre-miel", priority: 0.7, changeFrequency: "monthly" },
    { path: "/a-propos", priority: 0.6, changeFrequency: "monthly" },
    { path: "/rencontre", priority: 0.6, changeFrequency: "monthly" },
    { path: "/contact", priority: 0.5, changeFrequency: "yearly" },
    { path: "/commander", priority: 0.8, changeFrequency: "weekly" },
    { path: "/retrait", priority: 0.4, changeFrequency: "monthly" },
    { path: "/retractation", priority: 0.2, changeFrequency: "yearly" },
    { path: "/carte", priority: 0.4, changeFrequency: "weekly" },
    { path: "/cgv", priority: 0.3, changeFrequency: "yearly" },
    { path: "/mentions-legales", priority: 0.2, changeFrequency: "yearly" },
    { path: "/politique-de-confidentialite", priority: 0.2, changeFrequency: "yearly" },
];

/** Entrées du sitemap pour ces miels (ceux affichés sur le site). */
export function sitemapEntries(products: Pick<CatalogProduct, "slug">[]): MetadataRoute.Sitemap {
    return [
        ...staticPages.map(({ path, priority, changeFrequency }) => ({
            url: `${SITE_URL}${path}`,
            changeFrequency,
            priority,
        })),
        ...products.map((product) => ({
            url: `${SITE_URL}/nos-miels/${product.slug}`,
            changeFrequency: "monthly" as const,
            priority: 0.8,
        })),
        ...getAllRencontres().map((rencontre) => ({
            url: `${SITE_URL}/rencontre/${rencontre.slug}`,
            changeFrequency: "yearly" as const,
            priority: 0.5,
        })),
    ];
}
