import type { Metadata } from "next";

export const SITE_URL = "https://lerucherdahmed.fr";
export const SITE_NAME = "Le Rucher d'Ahmed";

export type ShareImage = {
    url: string;
    width?: number;
    height?: number;
    alt?: string;
};

export const DEFAULT_SHARE_IMAGE: ShareImage = {
    url: "/images/og/accueil.jpg",
    width: 1200,
    height: 630,
    alt: "Pot de miel artisanal du Rucher d'Ahmed",
};

interface PageMetadataOptions {
    /** Titre de la page, sans le nom du site (ajouté par le template du layout). */
    title: string;
    description: string;
    /** Chemin de la page, ex. "/nos-miels". Sert d'URL canonique et d'URL de partage. */
    path: string;
    image?: ShareImage;
    /** Titre complet, sans template (pour l'accueil). */
    absoluteTitle?: boolean;
}

/**
 * Métadonnées d'une page publique : titre, description, URL canonique,
 * Open Graph et Twitter. Les URL relatives sont résolues via `metadataBase`
 * défini dans `app/layout.tsx`.
 */
export function pageMetadata({
    title,
    description,
    path,
    image = DEFAULT_SHARE_IMAGE,
    absoluteTitle = false,
}: PageMetadataOptions): Metadata {
    const shareTitle = absoluteTitle ? title : `${title} | ${SITE_NAME}`;

    return {
        title: absoluteTitle ? { absolute: title } : title,
        description,
        alternates: { canonical: path },
        openGraph: {
            type: "website",
            locale: "fr_FR",
            siteName: SITE_NAME,
            url: path,
            title: shareTitle,
            description,
            images: [image],
        },
        twitter: {
            card: "summary_large_image",
            title: shareTitle,
            description,
            images: [image.url],
        },
    };
}
