import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { whyOurHoneyContent } from "@/lib/data/whyOurHoneyContent";
import { HeroSection } from "@/components/sections/HeroSection";
import EngagementSection from "@/components/sections/EngagementSection";
import ValuesSection from "@/components/cards/ValuesSection";
import DifferenceSection from "@/components/sections/DifferenceSection";
import MethodSection from "@/components/sections/MethodSection";
import FinalCTASection from "@/components/sections/FinalCTASection";

export default function WhyOurHoneyPage() {
    const { hero, engagement, values, difference, method, finalCta } = whyOurHoneyContent;
    return (
        <>
            <HeroSection
                title={hero.title}
                highlight={hero.subtitle}
                description={hero.description}
                backgroundImage={hero.backgroundImage}
            />
            <EngagementSection {...engagement} />
            <ValuesSection values={values} />
            <DifferenceSection {...difference} />
            <MethodSection {...method} />
            <FinalCTASection {...finalCta} />
        </>
    );
}

export const metadata: Metadata = pageMetadata({
    title: whyOurHoneyContent.seo.title,
    description: whyOurHoneyContent.seo.description,
    path: "/pourquoi-notre-miel",
});
