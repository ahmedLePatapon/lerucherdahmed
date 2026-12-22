import type { MetadataRoute } from "next";
import { products } from "@/lib/data/products";
import { getAllRencontres } from "@/lib/data/rencontres";
import { siteUrl } from "@/lib/seo";

const staticPaths = [
    "/",
    "/nos-miels",
    "/nos-ruchers",
    "/notre-apiculture",
    "/pourquoi-notre-miel",
    "/a-propos",
    "/rencontre",
    "/contact",
    "/mentions-legales",
    "/politique-de-confidentialite",
];

export default function sitemap(): MetadataRoute.Sitemap {
    return [
        ...staticPaths,
        ...products.map(({ slug }) => `/nos-miels/${slug}`),
        ...getAllRencontres().map(({ slug }) => `/rencontre/${slug}`),
    ].map((path) => ({ url: `${siteUrl}${path}` }));
}
