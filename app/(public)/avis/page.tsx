import type { Metadata } from "next";
import { ReviewForm } from "@/components/review/ReviewForm";
import { ReviewRules } from "@/components/review/ReviewRules";
import { PageHeader } from "@/components/sections/PageHeader";
import { contactInfo } from "@/lib/data/contact";
import { getOrderStore } from "@/lib/orderStore";
import { hashConfirmationToken } from "@/lib/orderStore/token";
import { REVIEW_LINK_DAYS, canReview, publicAuthor } from "@/lib/reviews";

export const metadata: Metadata = {
    title: "Donner votre avis",
    // Page personnelle, atteinte seulement par le lien de l'e-mail.
    robots: { index: false, follow: false },
    referrer: "no-referrer",
};

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ t?: string | string[] }> };

async function loadReviewOrder(token: string) {
    const store = getOrderStore();
    if (!store || !token) return null;
    try {
        const found = await store.findByReviewToken(hashConfirmationToken(token));
        return found && canReview(found.order, new Date()) ? found : null;
    } catch (error) {
        console.error("[avis] lecture du lien impossible", error);
        return null;
    }
}

export default async function AvisPage({ searchParams }: Props) {
    const { t } = await searchParams;
    const token = typeof t === "string" ? t : "";
    const found = await loadReviewOrder(token);

    return (
        <>
            <PageHeader
                badge="Votre avis"
                title="Qu'avez-vous pensé de nos miels ?"
                description="Votre avis, bon ou mauvais, aide les prochains clients à choisir."
            />
            <section className="py-12 lg:py-16 bg-background-light">
                <div className="max-w-2xl mx-auto px-4 lg:px-8 flex flex-col gap-6">
                    {found ? (
                        <>
                            <ReviewForm
                                token={token}
                                defaultAuthor={publicAuthor(found.order.customer.name)}
                                lines={found.order.lines
                                    .filter((line) => !found.reviewedSlugs.includes(line.slug))
                                    .map(({ slug, name, weight }) => ({ slug, name, weight }))}
                            />
                            <ReviewRules />
                        </>
                    ) : (
                        <div className="bg-white rounded-2xl border border-border-light p-8">
                            <h2 className="text-2xl font-bold text-text-main mb-4">Lien non valable</h2>
                            <p className="text-text-muted">
                                Ce lien est incomplet ou a expiré : il est valable {REVIEW_LINK_DAYS} jours. Copiez-le en entier
                                depuis l&apos;e-mail, ou écrivez-nous à {contactInfo.email}.
                            </p>
                        </div>
                    )}
                </div>
            </section>
        </>
    );
}
