import { contactInfo } from "@/lib/data/contact";
import { jsonLd, pageMetadata, siteName, siteUrl } from "@/lib/seo";
import { Metadata } from "next";
import {
  HeroSection,
  FeaturesSection,
  ProductsGrid,
  StorySection,
  TestimonialsSection,
  CTASection,
} from "@/components/sections";

export const metadata: Metadata = pageMetadata({
    title: "Miels artisanaux de Charente",
    description: "Miels artisanaux récoltés avec soin en Charente — direct du producteur.",
    path: "/",
});

const localBusiness = {
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  name: siteName,
  url: siteUrl,
  image: `${siteUrl}/images/bannier_cognac.jpg`,
  telephone: contactInfo.phone,
  email: contactInfo.email,
  // La rue sera ajoutée avec la vraie adresse du rucher
  address: {
    "@type": "PostalAddress",
    addressLocality: contactInfo.address.city,
    postalCode: contactInfo.address.postalCode,
    addressCountry: "FR",
  },
};

export default function HomePage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(localBusiness)} />
      <HeroSection
        // badge="Nouvelle récolte disponible"
        title="L'Or de la Nature, "
        highlight="Directement de la Ruche"
        backgroundImage="https://images.unsplash.com/photo-1558642452-9d2a7deb7f62?w=1920&q=80"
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
