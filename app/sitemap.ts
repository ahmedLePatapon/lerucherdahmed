import type { MetadataRoute } from "next";
import { visibleCatalog } from "@/lib/orderStore";
import { sitemapEntries } from "@/lib/sitemap";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    return sitemapEntries(await visibleCatalog());
}
