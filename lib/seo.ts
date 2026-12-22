import type { Metadata } from "next";

export const siteName = "Le Rucher d'Ahmed";

// Sur Vercel, VERCEL_PROJECT_PRODUCTION_URL donne le domaine de production du projet.
const vercelDomain = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ??
    (vercelDomain ? `https://${vercelDomain}` : "https://lerucherdahmed.fr");

const defaultImage = {
    url: "/images/bannier_cognac.jpg",
    width: 1501,
    height: 1000,
    alt: siteName,
};

interface PageMetadataOptions {
    title: string; // Sans le nom du site : le layout l'ajoute
    description: string;
    path: string;
    image?: { url: string; alt: string };
}

export function pageMetadata({ title, description, path, image }: PageMetadataOptions): Metadata {
    return {
        title,
        description,
        alternates: { canonical: path },
        openGraph: {
            type: "website",
            locale: "fr_FR",
            siteName,
            url: path,
            title,
            description,
            images: [image ?? defaultImage],
        },
        twitter: { card: "summary_large_image" },
    };
}

// « < » est échappé pour que le contenu ne puisse pas fermer la balise script
export function jsonLd(data: object) {
    return { __html: JSON.stringify(data).replace(/</g, "\\u003c") };
}
