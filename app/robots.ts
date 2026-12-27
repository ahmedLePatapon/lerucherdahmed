import type { MetadataRoute } from "next";
import { isUnderConstruction } from "@/lib/construction";
import { SITE_URL } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
    // Site en construction : rien à indexer avant l'ouverture.
    if (isUnderConstruction()) return { rules: { userAgent: "*", disallow: "/" } };
    return {
        rules: { userAgent: "*", allow: "/", disallow: "/admin" },
        sitemap: `${SITE_URL}/sitemap.xml`,
        host: SITE_URL,
    };
}
