import { ReviewRules } from "@/components/review/ReviewRules";
import { Stars } from "@/components/review/Stars";
import { formatPickupDate } from "@/lib/data/pickup";
import { averageRating, formatRating, formatReviewDate, type StoredReview } from "@/lib/reviews";

/** Avis publiés sur un miel ; sans avis, rien n'est affiché. */
export function ProductReviews({ reviews }: { reviews: StoredReview[] }) {
    const average = averageRating(reviews);
    if (average === null) return null;

    return (
        <section className="bg-background-light pb-16" aria-labelledby="avis-clients">
            <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 lg:px-8">
                <div>
                    <h2 id="avis-clients" className="text-2xl font-bold text-text-main">
                        Avis des clients
                    </h2>
                    <p className="mt-2 flex flex-wrap items-center gap-3 text-text-main">
                        <Stars rating={average} size={22} />
                        <span>
                            <strong>{formatRating(average)}/5</strong> · {reviews.length} avis
                        </span>
                    </p>
                    <p className="mt-1 text-sm text-text-muted">
                        Avis contrôlés avant publication, du plus récent au plus ancien.
                    </p>
                </div>
                <ul className="grid gap-4 md:grid-cols-2">
                    {reviews.map((review) => (
                        <li key={review.id} className="flex flex-col gap-3 rounded-xl border border-border-light bg-white p-5">
                            <Stars rating={review.rating} />
                            {review.comment ? (
                                <p className="wrap-anywhere whitespace-pre-line text-text-main">{review.comment}</p>
                            ) : null}
                            <p className="mt-auto text-sm text-text-muted">
                                <strong className="text-text-main">{review.author}</strong> · Client vérifié
                                <br />
                                {review.publishedAt ? `Publié le ${formatReviewDate(review.publishedAt)}, ` : ""}
                                commande retirée le {formatPickupDate(review.pickupDate)}
                            </p>
                        </li>
                    ))}
                </ul>
                <ReviewRules />
            </div>
        </section>
    );
}
