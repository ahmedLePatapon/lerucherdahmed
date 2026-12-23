import { Button } from "@/components/ui/Button";

interface CTASectionProps {
    title?: string;
    description?: string;
    primaryCTA?: {
        label: string;
        href: string;
    };
    secondaryCTA?: {
        label: string;
        href: string;
    };
}

export function CTASection({
    title = "Prêt à goûter l'authenticité ?",
    description = "Commandez en ligne et retirez votre miel artisanal sur l'un de nos marchés.",
    primaryCTA = { label: "Commander", href: "/commander" },
    secondaryCTA = { label: "Nous contacter", href: "/contact" },
}: CTASectionProps) {
    return (
        <section className="py-24 bg-primary">
            <div className="max-w-4xl mx-auto px-4 lg:px-8 text-center">
                <h2 className="text-3xl md:text-4xl font-bold text-neutral-dark mb-6">{title}</h2>
                <p className="text-neutral-dark/85 text-lg mb-8 max-w-2xl mx-auto">{description}</p>
                <div className="flex flex-col sm:flex-row gap-4 justify-center">
                    <Button as="a" href={primaryCTA.href} size="lg" className="bg-neutral-dark text-white hover:bg-neutral-dark/90">
                        {primaryCTA.label}
                    </Button>
                    <Button
                        as="a"
                        href={secondaryCTA.href}
                        size="lg"
                        variant="outline"
                        className="border-neutral-dark/30 text-neutral-dark hover:border-neutral-dark hover:text-neutral-dark hover:bg-white/20"
                    >
                        {secondaryCTA.label}
                    </Button>
                </div>
            </div>
        </section>
    );
}
