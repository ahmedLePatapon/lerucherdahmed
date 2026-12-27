import { contactInfo } from "@/lib/data/contact";
import type { Product } from "@/lib/data/products";
import { salesTerms } from "@/lib/data/sales";
import { averageRating, type StoredReview } from "@/lib/reviews";
import { DEFAULT_SHARE_IMAGE, SITE_NAME, SITE_URL } from "@/lib/seo";

/**
 * Données structurées schema.org (JSON-LD) : elles aident les moteurs de
 * recherche à afficher l'exploitation (coordonnées, zone, produits) et les
 * fiches produits dans leurs résultats.
 */

const BUSINESS_ID = `${SITE_URL}/#entreprise`;
const WEBSITE_ID = `${SITE_URL}/#site`;

const absoluteUrl = (path: string) => `${SITE_URL}${path}`;

/** Une image du site (/images/…) ou une photo envoyée, déjà en adresse complète. */
const imageUrl = (src: string) => (src.startsWith("/") ? absoluteUrl(src) : src);

/** « +33 6 52 79 12 29 » → « +33652791229 » */
function compactPhone(phone: string): string {
    return phone.replace(/[^\d+]/g, "");
}

function productUrl(product: Product): string {
    return absoluteUrl(`/nos-miels/${product.slug}`);
}

function productOffer(product: Product) {
    return {
        "@type": "Offer",
        price: product.price.toFixed(2),
        priceCurrency: "EUR",
        availability: product.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        availableDeliveryMethod: "https://schema.org/OnSitePickup",
        url: productUrl(product),
        seller: { "@id": BUSINESS_ID },
    };
}

export function localBusinessJsonLd(products: Product[]) {
    const { address } = contactInfo;
    const sameAs = Object.values(contactInfo.social).filter(Boolean);

    return {
        "@context": "https://schema.org",
        "@type": "LocalBusiness",
        "@id": BUSINESS_ID,
        name: SITE_NAME,
        description:
            "Apiculteur en Charente : miels artisanaux récoltés dans nos ruchers, à commander en ligne et à retirer sur nos marchés.",
        url: SITE_URL,
        image: absoluteUrl(DEFAULT_SHARE_IMAGE.url),
        logo: absoluteUrl("/apple-touch-icon.png"),
        telephone: compactPhone(contactInfo.phone),
        email: contactInfo.email,
        address: {
            "@type": "PostalAddress",
            ...(address.street?.trim() ? { streetAddress: address.street.trim() } : {}),
            postalCode: address.postalCode,
            addressLocality: address.city,
            addressRegion: "Charente",
            addressCountry: "FR",
        },
        areaServed: { "@type": "AdministrativeArea", name: "Charente" },
        priceRange: "€",
        currenciesAccepted: "EUR",
        paymentAccepted: salesTerms.paymentMethods.join(", "),
        ...(sameAs.length > 0 ? { sameAs } : {}),
        hasOfferCatalog: {
            "@type": "OfferCatalog",
            name: "Nos miels",
            itemListElement: products.map((product) => ({
                ...productOffer(product),
                itemOffered: { "@type": "Product", name: product.name, url: productUrl(product) },
            })),
        },
    };
}

export function websiteJsonLd() {
    return {
        "@context": "https://schema.org",
        "@type": "WebSite",
        "@id": WEBSITE_ID,
        name: SITE_NAME,
        url: SITE_URL,
        inLanguage: "fr-FR",
        publisher: { "@id": BUSINESS_ID },
    };
}

export function productJsonLd(product: Product, reviews: StoredReview[] = []) {
    const average = averageRating(reviews);
    return {
        "@context": "https://schema.org",
        "@type": "Product",
        name: product.name,
        description: product.description,
        image: imageUrl(product.image),
        brand: { "@type": "Brand", name: SITE_NAME },
        offers: productOffer(product),
        ...(average === null
            ? {}
            : {
                  aggregateRating: { "@type": "AggregateRating", ratingValue: average, reviewCount: reviews.length },
                  review: reviews.slice(0, 10).map((review) => ({
                      "@type": "Review",
                      author: { "@type": "Person", name: review.author },
                      datePublished: review.publishedAt?.toISOString().slice(0, 10),
                      reviewRating: { "@type": "Rating", ratingValue: review.rating, bestRating: 5, worstRating: 1 },
                      ...(review.comment ? { reviewBody: review.comment } : {}),
                  })),
              }),
    };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
    return {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: items.map((item, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: item.name,
            item: absoluteUrl(item.path),
        })),
    };
}

/** Sérialise pour une balise <script> : « < » est échappé pour ne jamais fermer la balise. */
export function serializeJsonLd(data: unknown): string {
    return JSON.stringify(data).replace(/</g, "\\u003c");
}
