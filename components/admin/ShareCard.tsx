"use client";

import { Check, Copy, Share2 } from "lucide-react";
import { useState } from "react";

/** Partage du lien de la carte de visite : menu de partage du téléphone, sinon copie du lien. */
export function ShareCard({ url }: { url: string }) {
    const [message, setMessage] = useState<string | null>(null);

    async function copy() {
        try {
            await navigator.clipboard.writeText(url);
            setMessage("Lien copié : collez-le dans un SMS ou un e-mail.");
        } catch {
            setMessage("Copie impossible : sélectionnez le lien ci-dessus.");
        }
    }

    async function share() {
        setMessage(null);
        if (!navigator.share) return copy();
        try {
            await navigator.share({ title: "Le Rucher d'Ahmed", text: "Ma carte de visite : téléphone, e-mail et prochains marchés.", url });
        } catch (error) {
            // Partage annulé par l'utilisateur : rien à signaler.
            if (!(error instanceof DOMException && error.name === "AbortError")) await copy();
        }
    }

    return (
        <div>
            <div className="flex flex-wrap gap-3">
                <button
                    type="button"
                    onClick={share}
                    className="inline-flex h-12 items-center gap-2 rounded-xl bg-primary px-5 font-bold text-neutral-dark hover:bg-primary/90"
                >
                    <Share2 aria-hidden="true" className="size-5" />
                    Partager
                </button>
                <button
                    type="button"
                    onClick={copy}
                    className="inline-flex h-12 items-center gap-2 rounded-xl border-2 border-border-light bg-white px-5 font-bold hover:border-primary"
                >
                    <Copy aria-hidden="true" className="size-5" />
                    Copier le lien
                </button>
            </div>
            <p role="status" className="mt-3 min-h-6 text-sm text-text-muted">
                {message ? (
                    <>
                        <Check aria-hidden="true" className="mr-1 inline size-4" />
                        {message}
                    </>
                ) : null}
            </p>
        </div>
    );
}
