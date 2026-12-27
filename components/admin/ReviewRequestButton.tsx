"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Check, Star } from "lucide-react";
import { requestReview, type ReviewRequestResult } from "@/app/admin/(espace)/avis/actions";

const ERRORS = {
    refused: "La demande est déjà partie, ou la commande n'est plus « retirée ». Rechargez la page.",
    mail: "L'e-mail n'a pas pu partir. Réessayez dans un instant.",
    error: "La base de données n'a pas répondu. Réessayez.",
} as const;

/** Envoie au client l'e-mail avec son lien d'avis, une seule fois par commande retirée. */
export function ReviewRequestButton({ orderId, reference, requested }: { orderId: string; reference: string; requested: boolean }) {
    const [result, setResult] = useState<ReviewRequestResult | null>(null);
    const [pending, startTransition] = useTransition();

    if (requested || result?.status === "sent") {
        return (
            <p role="status" className="inline-flex min-h-10 flex-wrap items-center gap-x-2 text-sm font-semibold text-accent print:hidden">
                <Check className="h-4 w-4" aria-hidden="true" />
                Demande d&apos;avis envoyée
                {result?.status === "sent" && result.testLink ? (
                    <span className="font-normal text-text-muted">
                        Mode test, aucun e-mail envoyé :{" "}
                        <Link href={result.testLink} className="font-bold text-primary-ink underline">
                            ouvrir le lien d&apos;avis
                        </Link>
                    </span>
                ) : null}
            </p>
        );
    }

    return (
        <div className="print:hidden">
            <button
                type="button"
                disabled={pending}
                onClick={() => startTransition(async () => setResult(await requestReview(orderId)))}
                aria-label={`Demander un avis : commande ${reference}`}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-bold text-neutral-dark transition-colors hover:bg-primary-dark disabled:opacity-50"
            >
                <Star className="h-4 w-4" aria-hidden="true" />
                {pending ? "Envoi…" : "Demander un avis"}
            </button>
            {result ? (
                <p role="alert" className="mt-1 text-sm text-red-800">
                    {ERRORS[result.status]}
                </p>
            ) : null}
        </div>
    );
}
