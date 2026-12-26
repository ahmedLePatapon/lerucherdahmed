import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { catalogWithStock } from "@/lib/orderStore";
import { localBusinessJsonLd, websiteJsonLd } from "@/lib/structuredData";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  HeroSection,
  FeaturesSection,
  ProductsGrid,
  StorySection,
  TestimonialsSection,
  CTASection,
} from "@/components/sections";

export const metadata: Metadata = pageMetadata({
  title: "Le Rucher d'Ahmed — Miels artisanaux de Charente",
  absoluteTitle: true,
  description: "Miels artisanaux récoltés avec soin en Charente — direct du producteur.",
  path: "/",
});

// La sélection de miels affiche le stock réel, relu au plus toutes les minutes.
export const revalidate = 60;

export default async function HomePage() {
  return (
    <>
      <JsonLd data={localBusinessJsonLd(await catalogWithStock())} />
      <JsonLd data={websiteJsonLd()} />
      <HeroSection
        // badge="Nouvelle récolte disponible"
        title="L'Or de la Nature, "
        highlight="Directement de la Ruche"
        backgroundImage="/images/hero-accueil.jpg"
        description="Miel artisanal 100% local produit par Le Rucher d'Ahmed. Découvrez l'authenticité de nos saveurs et soutenez une apiculture durable."
      />
      <FeaturesSection />
      <ProductsGrid />
      <StorySection />
      <TestimonialsSection />
      <CTASection />
    </>
  );
}
