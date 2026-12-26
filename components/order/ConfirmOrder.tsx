"use client";

import { useActionState, useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { confirmOrder, type ConfirmState } from "@/app/(public)/commander/actions";
import { Button } from "@/components/ui/Button";
import { ORDER_SUBMIT_LABEL } from "@/lib/orders";

interface ConfirmOrderProps {
    token: string;
    email: string;
    reference: string;
    /** La commande a déjà été confirmée (lien rouvert depuis l'e-mail). */
    alreadyConfirmed: boolean;
    /** Récapitulatif de la commande, affiché jusqu'à la confirmation. */
    children: ReactNode;
}

const initialState: ConfirmState = { status: "idle" };

export function ConfirmOrder({ token, email, reference, alreadyConfirmed, children }: ConfirmOrderProps) {
    const [actionState, formAction, isPending] = useActionState(confirmOrder, initialState);
    const state: ConfirmState = alreadyConfirmed
        ? { status: "confirmed", reference, alreadyConfirmed: true }
        : actionState;

    const doneRef = useRef<HTMLDivElement>(null);
    // Après le clic, le message remplace le récapitulatif : on le ramène à l'écran.
    useEffect(() => {
        if (actionState.status !== "confirmed") return;
        doneRef.current?.scrollIntoView({ block: "start" });
        doneRef.current?.focus();
    }, [actionState.status]);

    if (state.status === "confirmed") {
        return (
            <div
                ref={doneRef}
                tabIndex={-1}
                role="status"
                className="bg-white rounded-2xl border border-border-light p-8 scroll-mt-28 outline-none"
            >
                <div className="flex items-center gap-3 mb-4">
                    <CheckCircle2 className="text-accent shrink-0" size={32} aria-hidden="true" />
                    <h2 className="text-2xl font-bold text-text-main">
                        {state.alreadyConfirmed
                            ? "Cette commande est déjà confirmée"
                            : "Merci, votre commande est enregistrée !"}
                    </h2>
                </div>
                <p className="text-text-muted mb-6">
                    Référence <strong className="text-text-main">{state.reference}</strong>.{" "}
                    {state.alreadyConfirmed
                        ? "Nous l'avons bien reçue, inutile de la confirmer à nouveau."
                        : <>Un e-mail récapitulatif vous a été envoyé à <strong className="text-text-main">{email}</strong>.</>}
                </p>
                {state.testCancelLink && (
                    <p className="rounded-xl bg-background-light p-4 mb-6 text-sm">
                        Mode test, aucun e-mail envoyé :{" "}
                        <Link href={state.testCancelLink} className="font-bold text-primary-ink underline">
                            ouvrir le lien d&apos;annulation
                        </Link>
                    </p>
                )}
                <Link href="/nos-miels" className="font-bold text-primary-ink underline">
                    Retour à nos miels
                </Link>
            </div>
        );
    }

    return (
        <form action={formAction} className="flex flex-col gap-6" aria-busy={isPending}>
            {children}
            <input type="hidden" name="token" value={token} />
            <p className="text-sm text-text-muted">
                En cliquant sur le bouton ci-dessous, vous passez commande et vous vous engagez à la régler au
                retrait, conformément aux{" "}
                <Link href="/cgv" target="_blank" className="underline decoration-primary">
                    conditions générales de vente
                </Link>{" "}
                que vous avez acceptées.
            </p>
            {state.status === "error" && (
                <div className="text-red-600 text-sm" role="alert">
                    <p>{state.message}</p>
                    <Link href="/commander" className="underline font-bold">
                        Refaire ma commande
                    </Link>
                </div>
            )}
            <Button
                type="submit"
                isLoading={isPending}
                className="w-full sm:w-auto sm:self-start h-auto min-h-12 py-3 px-6 leading-snug text-center"
            >
                {ORDER_SUBMIT_LABEL}
            </Button>
        </form>
    );
}
