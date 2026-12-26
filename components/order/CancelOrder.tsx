"use client";

import { useActionState, useEffect, useRef } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { cancelMyOrder, type CancelState } from "@/app/(public)/commander/annuler/actions";
import { Button } from "@/components/ui/Button";

const initialState: CancelState = { status: "idle" };

interface CancelOrderProps {
    token: string;
    reference: string;
    /** Déjà annulée (lien rouvert, ou page rafraîchie après l'annulation). */
    alreadyCancelled: boolean;
}

/** Bouton « Annuler ma commande », puis le message de confirmation. */
export function CancelOrder({ token, reference, alreadyCancelled }: CancelOrderProps) {
    const [actionState, formAction, isPending] = useActionState(cancelMyOrder, initialState);
    const state: CancelState = alreadyCancelled && actionState.status !== "cancelled" ? { status: "cancelled", reference } : actionState;
    const doneRef = useRef<HTMLDivElement>(null);

    // Après le clic, le message remplace le bouton : on le ramène à l'écran.
    useEffect(() => {
        if (actionState.status !== "cancelled") return;
        doneRef.current?.scrollIntoView({ block: "start" });
        doneRef.current?.focus();
    }, [actionState.status]);

    if (state.status === "cancelled") {
        return (
            <div
                ref={doneRef}
                tabIndex={-1}
                role="status"
                className="scroll-mt-28 outline-none"
            >
                <div className="flex items-center gap-3 mb-4">
                    <CheckCircle2 className="text-accent shrink-0" size={32} aria-hidden="true" />
                    <h2 className="text-2xl font-bold text-text-main">Votre commande est annulée</h2>
                </div>
                <p className="text-text-muted mb-6">
                    La commande <strong className="text-text-main">{state.reference}</strong> est annulée : vous
                    n&apos;avez rien à régler.
                </p>
                <Link href="/commander" className="font-bold text-primary-ink underline">
                    Passer une nouvelle commande
                </Link>
            </div>
        );
    }

    return (
        <form action={formAction} className="flex flex-col gap-4" aria-busy={isPending}>
            <input type="hidden" name="token" value={token} />
            {state.status === "error" && (
                <p className="text-red-600 text-sm" role="alert">
                    {state.message}
                </p>
            )}
            <Button type="submit" variant="outline" isLoading={isPending} className="sm:self-start">
                Annuler ma commande
            </Button>
        </form>
    );
}
