import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { RuchersHero } from "../../../components/sections/RuchersHero";
import { RuchersBenefits } from "../../../components/sections/RuchersBenefits";
import { TerroirDetails } from "../../../components/sections/TerroirDetails";
import { MapSection } from "../../../components/sections/MapSection";
import { CTASection } from "../../../components/sections/CTASection";

export const metadata: Metadata = pageMetadata({
    title: "Nos Ruchers",
    description: "Découvrez nos ruchers, nos terroirs et notre savoir-faire apicole.",
    path: "/nos-ruchers",
    image: { url: "/images/og/nos-ruchers.jpg", width: 1200, height: 630, alt: "Vignes et campagne charentaise" },
});

export default function RuchersPage() {
    return (
        <>
            <RuchersHero />
            <RuchersBenefits />
            <TerroirDetails />
            <MapSection />
            <CTASection
                title="Du terroir à votre tartine"
                description="Chaque pot raconte l'histoire de sa fleur et de son village. Goûtez la différence d'un miel artisanal, local et authentique."
                primaryCTA={{ label: "Commander nos miels", href: "/commander" }}
            />
        </>
    );
}
