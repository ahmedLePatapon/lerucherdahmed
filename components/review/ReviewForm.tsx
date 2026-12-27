"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Star } from "lucide-react";
import { sendReviews, type ReviewState } from "@/app/(public)/avis/actions";
import { Button } from "@/components/ui/Button";
import { MAX_REVIEW_COMMENT, REVIEW_FIELDS } from "@/lib/reviews";
import { cn } from "@/lib/utils";

const RATING_LABELS = ["Très déçu", "Déçu", "Correct", "Bon", "Excellent"];
const initialState: ReviewState = { status: "idle" };

const inputClass =
    "w-full rounded-lg border border-border-light bg-white px-4 text-base text-text-main focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary";

function FieldError({ id, message }: { id: string; message?: string }) {
    if (!message) return null;
    return (
        <p id={id} className="mt-2 text-sm text-red-700">
            {message}
        </p>
    );
}

/** Cinq boutons radio présentés en étoiles, utilisables au clavier. */
function StarInput({ name, productName, error: lastError }: { name: string; productName: string; error?: string }) {
    const [rating, setRating] = useState(0);
    // La note manquante est la seule erreur possible : une étoile choisie la corrige.
    const error = rating === 0 ? lastError : undefined;
    return (
        <fieldset aria-describedby={error ? `${name}-erreur` : undefined}>
            <legend className="text-sm font-semibold text-text-main">
                Votre note<span className="sr-only"> pour {productName}</span>
            </legend>
            <div className="mt-1 flex flex-wrap items-center gap-x-3">
                <div className="flex">
                    {RATING_LABELS.map((label, index) => (
                        <label
                            key={label}
                            className="cursor-pointer rounded-md p-1 has-focus-visible:outline-2 has-focus-visible:outline-text-main"
                        >
                            <input
                                type="radio"
                                name={name}
                                value={index + 1}
                                onChange={() => setRating(index + 1)}
                                className="sr-only"
                            />
                            <span className="sr-only">
                                {index + 1} sur 5, {label.toLowerCase()}
                            </span>
                            <Star
                                size={34}
                                aria-hidden="true"
                                className={cn(index < rating ? "fill-primary text-primary-dark" : "text-neutral-400")}
                            />
                        </label>
                    ))}
                </div>
                <span aria-hidden="true" className="text-sm text-text-muted">
                    {rating ? RATING_LABELS[rating - 1] : ""}
                </span>
            </div>
            <FieldError id={`${name}-erreur`} message={error} />
        </fieldset>
    );
}

interface ReviewFormProps {
    token: string;
    defaultAuthor: string;
    /** Miels de la commande qui n'ont pas encore d'avis. */
    lines: { slug: string; name: string; weight: string }[];
}

/** Formulaire d'avis, un miel après l'autre, puis le remerciement. */
export function ReviewForm({ token, defaultAuthor, lines }: ReviewFormProps) {
    const [state, formAction, isPending] = useActionState(sendReviews, initialState);
    const doneRef = useRef<HTMLDivElement>(null);
    const errors = state.status === "invalid" ? state.errors : {};
    const sent = state.status === "sent";

    // Après l'envoi, le remerciement remplace le formulaire : on le ramène à l'écran.
    useEffect(() => {
        if (!sent) return;
        doneRef.current?.scrollIntoView({ block: "start" });
        doneRef.current?.focus();
    }, [sent]);

    if (sent || lines.length === 0) {
        return (
            <div
                ref={doneRef}
                tabIndex={-1}
                role="status"
                className="scroll-mt-28 rounded-2xl border border-border-light bg-white p-8 outline-none"
            >
                <div className="mb-4 flex items-center gap-3">
                    <CheckCircle2 className="shrink-0 text-accent" size={32} aria-hidden="true" />
                    <h2 className="text-2xl font-bold text-text-main">Merci pour votre avis !</h2>
                </div>
                <p className="mb-6 text-text-muted">
                    Nous l&apos;avons bien reçu. Il sera affiché sur la fiche du miel après relecture.
                </p>
                <Link href="/nos-miels" className="font-bold text-primary-ink underline">
                    Retour à nos miels
                </Link>
            </div>
        );
    }

    return (
        <form
            action={formAction}
            // Sans cela, React vide le formulaire après l'envoi, même en cas d'erreur.
            onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                startTransition(() => formAction(data));
            }}
            noValidate
            aria-busy={isPending}
            className="flex flex-col gap-6"
        >
            <input type="hidden" name="token" value={token} />
            {lines.length > 1 ? (
                <p className="text-text-muted">Notez les miels de votre choix : vous pouvez en laisser de côté.</p>
            ) : null}

            {lines.map((line) => {
                const rating = REVIEW_FIELDS.rating(line.slug);
                const comment = REVIEW_FIELDS.comment(line.slug);
                return (
                    <section
                        key={line.slug}
                        aria-label={line.name}
                        className="flex flex-col gap-4 rounded-2xl border border-border-light bg-white p-6"
                    >
                        <h2 className="text-xl font-bold text-text-main">
                            {line.name} <span className="text-base font-normal text-text-muted">({line.weight})</span>
                        </h2>
                        <StarInput name={rating} productName={line.name} error={errors[rating]} />
                        <div>
                            <label htmlFor={comment} className="mb-2 block text-sm font-semibold text-text-main">
                                Votre commentaire (facultatif)
                            </label>
                            <textarea
                                id={comment}
                                name={comment}
                                maxLength={MAX_REVIEW_COMMENT}
                                rows={4}
                                aria-invalid={errors[comment] ? true : undefined}
                                aria-describedby={errors[comment] ? `${comment}-erreur` : undefined}
                                className={cn(inputClass, "py-3", errors[comment] && "border-red-500")}
                            />
                            <FieldError id={`${comment}-erreur`} message={errors[comment]} />
                        </div>
                    </section>
                );
            })}

            <div className="rounded-2xl border border-border-light bg-white p-6">
                <label htmlFor="author" className="mb-2 block text-sm font-semibold text-text-main">
                    Nom affiché avec votre avis
                </label>
                <input
                    id="author"
                    name={REVIEW_FIELDS.author}
                    defaultValue={defaultAuthor}
                    maxLength={50}
                    aria-invalid={errors[REVIEW_FIELDS.author] ? true : undefined}
                    aria-describedby={errors[REVIEW_FIELDS.author] ? "author-aide author-erreur" : "author-aide"}
                    className={cn(inputClass, "h-12", errors[REVIEW_FIELDS.author] && "border-red-500")}
                />
                <p id="author-aide" className="mt-2 text-sm text-text-muted">
                    Visible par tous sur le site, avec la date de votre retrait. Un prénom suffit.
                </p>
                <FieldError id="author-erreur" message={errors[REVIEW_FIELDS.author]} />
            </div>

            {state.status === "error" || state.status === "invalid" ? (
                <p role="alert" className="text-sm text-red-700">
                    {state.status === "error" ? state.message : (errors.form ?? "Votre avis n'est pas encore envoyé : corrigez les points signalés.")}
                </p>
            ) : null}
            <Button type="submit" isLoading={isPending} className="sm:self-start">
                Envoyer mon avis
            </Button>
        </form>
    );
}
