import { serializeJsonLd } from "@/lib/structuredData";

/** Balise <script type="application/ld+json"> pour les données structurées. */
export function JsonLd({ data }: { data: unknown }) {
    return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />;
}
