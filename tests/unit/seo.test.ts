import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { seedProducts } from "@/lib/data/products";
import { footerInfoLinks, footerNavigation, mainNavigation } from "@/lib/data/navigation";
import { pageMetadata, SITE_URL } from "@/lib/seo";
import {
    breadcrumbJsonLd,
    localBusinessJsonLd,
    productJsonLd,
    serializeJsonLd,
    websiteJsonLd,
} from "@/lib/structuredData";

const products = seedProducts.map((product) => ({ ...product, inStock: true }));

const root = join(__dirname, "..", "..");

/** Dossier de la page correspondant à un chemin (« /cgv » → app/(public)/cgv). */
function pageExists(path: string): boolean {
    const dir = path === "/" ? "" : path;
    return existsSync(join(root, "app", "(public)", dir, "page.tsx"));
}

describe("pageMetadata", () => {
    it("ajoute l'URL canonique et le titre de partage", () => {
        const metadata = pageMetadata({ title: "Commander", description: "Desc", path: "/commander" });
        expect(metadata.title).toBe("Commander");
        expect(metadata.alternates?.canonical).toBe("/commander");
        expect(metadata.openGraph).toMatchObject({ title: "Commander | Le Rucher d'Ahmed", url: "/commander" });
    });

    it("garde le titre tel quel pour l'accueil", () => {
        expect(pageMetadata({ title: "Accueil", description: "", path: "/", absoluteTitle: true }).title).toEqual({
            absolute: "Accueil",
        });
    });
});

describe("sitemap et robots", async () => {
    const urls = (await sitemap()).map((entry) => entry.url);

    it("liste les pages, dont la commande et le retrait, et chaque miel", () => {
        expect(urls).toContain(`${SITE_URL}/commander`);
        expect(urls).toContain(`${SITE_URL}/retrait`);
        expect(urls).not.toContain(`${SITE_URL}/livraison`);
        for (const product of products) {
            expect(urls).toContain(`${SITE_URL}/nos-miels/${product.slug}`);
        }
        expect(new Set(urls).size).toBe(urls.length);
    });

    it("ne liste que des pages qui existent", () => {
        for (const url of urls) {
            const path = url.replace(SITE_URL, "");
            if (path.startsWith("/nos-miels/") || path.startsWith("/rencontre/")) continue;
            expect(pageExists(path), path).toBe(true);
        }
    });

    it("indique le sitemap dans robots.txt", () => {
        expect(robots().sitemap).toBe(`${SITE_URL}/sitemap.xml`);
    });
});

describe("navigation", () => {
    it("ne pointe que vers des pages existantes", () => {
        for (const item of [...mainNavigation, ...footerNavigation, ...footerInfoLinks]) {
            expect(pageExists(item.href), item.href).toBe(true);
        }
    });
});

describe("données structurées", () => {
    it("décrit l'entreprise locale avec ses coordonnées et ses miels", () => {
        const business = localBusinessJsonLd(products);
        expect(business["@type"]).toBe("LocalBusiness");
        expect(business.telephone).toMatch(/^\+33\d{9}$/);
        expect(business.address).toMatchObject({ addressCountry: "FR", addressRegion: "Charente" });
        expect(business.hasOfferCatalog.itemListElement).toHaveLength(products.length);
        expect(business.url).toBe(SITE_URL);
    });

    it("relie le site et les offres à l'entreprise", () => {
        const businessId = localBusinessJsonLd(products)["@id"];
        expect(websiteJsonLd().publisher["@id"]).toBe(businessId);
        expect(productJsonLd(products[0]).offers.seller["@id"]).toBe(businessId);
    });

    it("décrit un produit retirable sur place, sans note inventée", () => {
        const product = productJsonLd(products[0]);
        expect(product.offers).toMatchObject({
            priceCurrency: "EUR",
            availableDeliveryMethod: "https://schema.org/OnSitePickup",
            url: `${SITE_URL}/nos-miels/${products[0].slug}`,
        });
        expect(product.offers.price).toMatch(/^\d+\.\d{2}$/);
        expect(product).not.toHaveProperty("aggregateRating");
    });

    it("numérote le fil d'Ariane", () => {
        const breadcrumb = breadcrumbJsonLd([
            { name: "Accueil", path: "/" },
            { name: "Nos miels", path: "/nos-miels" },
        ]);
        expect(breadcrumb.itemListElement.map((item) => item.position)).toEqual([1, 2]);
        expect(breadcrumb.itemListElement[1].item).toBe(`${SITE_URL}/nos-miels`);
    });

    it("ne peut pas fermer la balise script", () => {
        expect(serializeJsonLd({ name: "</script><script>alert(1)</script>" })).not.toContain("</script>");
    });
});
