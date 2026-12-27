import type { Metadata } from "next";
import Link from "next/link";
import { Notice } from "@/components/admin/Notice";
import { Stars } from "@/components/review/Stars";
import { requireAdmin } from "@/lib/admin/auth";
import { formatPickupDate } from "@/lib/data/pickup";
import { getOrderStore } from "@/lib/orderStore";
import { addDays, parisToday } from "@/lib/parisTime";
import { REFUSAL_REASONS, REVIEW_PUBLICATION_DAYS, formatReviewDate, type ReviewStatus, type StoredReview } from "@/lib/reviews";
import { moderateReview } from "./actions";

export const metadata: Metadata = { title: "Avis" };
export const dynamic = "force-dynamic";

const TABS = {
    "a-relire": { label: "À relire", status: "en_attente", empty: "Aucun avis à relire." },
    publies: { label: "Publiés", status: "publiee", empty: "Aucun avis publié pour l'instant." },
    refuses: { label: "Refusés", status: "refusee", empty: "Aucun avis refusé." },
} as const satisfies Record<string, { label: string; status: ReviewStatus; empty: string }>;

const smallButton = "inline-flex h-10 items-center rounded-lg px-4 text-sm font-bold transition-colors";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Avis reçus des clients : les relire, puis les publier ou les refuser. */
export default async function ReviewsPage({ searchParams }: { searchParams: SearchParams }) {
    await requireAdmin();
    const params = await searchParams;
    const key = typeof params.statut === "string" && Object.hasOwn(TABS, params.statut) ? (params.statut as keyof typeof TABS) : "a-relire";
    const tab = TABS[key];
    const back = `/admin/avis?statut=${key}`;

    let reviews: StoredReview[] | null = null;
    try {
        reviews = (await getOrderStore()?.listReviews({ status: tab.status })) ?? [];
    } catch (error) {
        console.error("[admin] liste des avis", error);
    }

    return (
        <>
            <h1 className="mb-2 text-3xl font-extrabold">Avis</h1>
            <p className="mb-6 max-w-2xl text-text-muted">
                Pour demander un avis, cliquez sur « Demander un avis » sur une{" "}
                <Link href={`/admin?statut=retirees&du=${addDays(parisToday(), -30)}`} className="font-semibold text-primary-ink underline">
                    commande retirée
                </Link>
                . Le site annonce une réponse sous {REVIEW_PUBLICATION_DAYS} jours. Une mauvaise note n&apos;est pas un motif de refus :
                la loi demande de traiter tous les avis de la même façon.
            </p>
            <Notice code={params.notice} />

            <nav aria-label="Avis par statut" className="mb-6 flex flex-wrap gap-2">
                {Object.entries(TABS).map(([value, { label }]) => (
                    <Link
                        key={value}
                        href={`/admin/avis?statut=${value}`}
                        aria-current={value === key ? "page" : undefined}
                        className="inline-flex h-10 items-center rounded-full border-2 border-border-light bg-white px-4 text-sm font-semibold aria-[current=page]:border-primary aria-[current=page]:bg-primary aria-[current=page]:text-neutral-dark"
                    >
                        {label}
                    </Link>
                ))}
            </nav>

            {reviews === null ? (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-800">
                    Impossible de lire les avis : la base de données n&apos;a pas répondu.
                </p>
            ) : reviews.length === 0 ? (
                <p className="text-text-muted">{tab.empty}</p>
            ) : (
                <ul className="flex flex-col gap-4">
                    {reviews.map((review) => (
                        <li key={review.id}>
                            <ReviewCard review={review} back={back} />
                        </li>
                    ))}
                </ul>
            )}
        </>
    );
}

function ReviewCard({ review, back }: { review: StoredReview; back: string }) {
    const subject = `avis de ${review.author} sur ${review.productName}`;
    return (
        <article aria-label={`${subject}, commande ${review.order.reference}`} className="rounded-xl border border-border-light bg-white p-4">
            <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                <Stars rating={review.rating} />
                <strong>{review.productName}</strong>
            </div>
            {review.comment ? (
                <p className="wrap-anywhere whitespace-pre-line">{review.comment}</p>
            ) : (
                <p className="italic text-text-muted">Note sans commentaire.</p>
            )}
            <p className="mt-2 text-sm text-text-muted">
                Signé « {review.author} » · {review.order.customerName}, commande{" "}
                <span className="font-mono">{review.order.reference}</span> retirée le {formatPickupDate(review.pickupDate)} · reçu le{" "}
                {formatReviewDate(review.createdAt)}
            </p>
            {review.refusalReason ? (
                <p className="mt-2 text-sm">
                    <strong>Motif du refus :</strong> {REFUSAL_REASONS[review.refusalReason]}.
                </p>
            ) : null}

            <div className="mt-4 flex flex-wrap items-start gap-2 border-t border-border-light pt-4">
                {review.status !== "publiee" ? (
                    <form action={moderateReview}>
                        <input type="hidden" name="id" value={review.id} />
                        <input type="hidden" name="back" value={back} />
                        <input type="hidden" name="decision" value="publier" />
                        <button
                            type="submit"
                            aria-label={`Publier : ${subject}`}
                            className={`${smallButton} bg-accent text-white hover:bg-accent/90`}
                        >
                            Publier
                        </button>
                    </form>
                ) : null}
                {review.status !== "refusee" ? (
                    <details>
                        <summary
                            className={`${smallButton} cursor-pointer list-none text-red-800 hover:bg-red-50 [&::-webkit-details-marker]:hidden`}
                        >
                            {review.status === "publiee" ? "Retirer du site…" : "Refuser…"}
                        </summary>
                        <form
                            action={moderateReview}
                            className="mt-2 flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm"
                        >
                            <input type="hidden" name="id" value={review.id} />
                            <input type="hidden" name="back" value={back} />
                            <fieldset className="flex flex-col gap-2">
                                <legend className="mb-2 font-semibold">Pourquoi cet avis n&apos;est-il pas affiché ?</legend>
                                {Object.entries(REFUSAL_REASONS).map(([value, label]) => (
                                    <label key={value} className="flex items-start gap-2">
                                        <input type="radio" name="reason" value={value} required className="mt-0.5" />
                                        {label}
                                    </label>
                                ))}
                            </fieldset>
                            <p>Le client reçoit ce motif par e-mail.</p>
                            <button
                                type="submit"
                                aria-label={`Confirmer le refus : ${subject}`}
                                className={`${smallButton} self-start bg-red-700 text-white hover:bg-red-800`}
                            >
                                Confirmer
                            </button>
                        </form>
                    </details>
                ) : null}
            </div>
        </article>
    );
}
