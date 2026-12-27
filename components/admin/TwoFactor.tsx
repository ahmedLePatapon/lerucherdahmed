"use client";

import { useActionState } from "react";
import { startAuthenticatorSetup, verifyAuthenticatorCode, type EnrollmentState } from "@/app/admin/connexion/actions";

const buttonClass = "h-12 w-full rounded-lg bg-primary px-6 font-bold text-neutral-dark hover:bg-primary-dark disabled:opacity-60";

/** Saisie du code à 6 chiffres affiché par l'application d'authentification. */
export function CodeForm({ factorId, submitLabel = "Valider" }: { factorId: string; submitLabel?: string }) {
    const [state, action, pending] = useActionState(verifyAuthenticatorCode, null);

    return (
        <form action={action} className="flex flex-col gap-4">
            <input type="hidden" name="factorId" value={factorId} />
            <label className="flex flex-col gap-2 text-sm font-semibold">
                Code à 6 chiffres
                <input
                    type="text"
                    name="code"
                    required
                    autoFocus
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9 ]{6,7}"
                    maxLength={7}
                    aria-describedby={state?.error ? "code-erreur" : undefined}
                    className="h-14 rounded-lg border border-border-light px-4 text-center font-mono text-2xl tracking-[0.3em] focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
            </label>
            {state?.error ? (
                <p id="code-erreur" role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                    {state.error}
                </p>
            ) : null}
            <button type="submit" disabled={pending} className={buttonClass}>
                {pending ? "Vérification…" : submitLabel}
            </button>
        </form>
    );
}

/** Première connexion : ajouter le compte dans Google Authenticator, puis confirmer avec un premier code. */
export function AuthenticatorSetup() {
    const [state, start, pending] = useActionState<EnrollmentState>(() => startAuthenticatorSetup(), null);

    if (!state || "error" in state) {
        return (
            <div className="flex flex-col gap-4">
                <ol className="list-decimal space-y-2 pl-5 text-sm">
                    <li>Installez Google Authenticator (ou une application équivalente) sur votre téléphone.</li>
                    <li>Affichez le QR code ci-dessous et scannez-le avec l&apos;application.</li>
                    <li>Saisissez le code à 6 chiffres qu&apos;elle affiche.</li>
                </ol>
                {state?.error ? (
                    <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                        {state.error}
                    </p>
                ) : null}
                <form action={start}>
                    <button type="submit" disabled={pending} className={buttonClass}>
                        {pending ? "Préparation…" : "Configurer Google Authenticator"}
                    </button>
                </form>
            </div>
        );
    }

    // Le QR code est un SVG fourni par Supabase : on l'encode pour l'afficher en image.
    const [prefix, svg] = [state.qrCode.slice(0, state.qrCode.indexOf(",") + 1), state.qrCode.slice(state.qrCode.indexOf(",") + 1)];
    return (
        <div className="flex flex-col gap-5">
            <div className="flex flex-col items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element -- image générée (data URI), pas un fichier du site */}
                <img
                    src={`${prefix}${encodeURIComponent(svg)}`}
                    alt="QR code à scanner avec Google Authenticator"
                    width={200}
                    height={200}
                    className="rounded-lg border border-border-light bg-white p-2"
                />
                <a href={state.uri} className="text-sm font-semibold underline md:hidden">
                    Sur ce téléphone : ouvrir dans l&apos;application
                </a>
            </div>
            <div className="text-sm">
                <p className="font-semibold">Impossible de scanner ? Saisissez cette clé dans l&apos;application :</p>
                <code data-testid="cle-secrete" className="mt-1 block rounded-lg bg-background-light px-3 py-2 font-mono break-all">
                    {state.secret.match(/.{1,4}/g)?.join(" ")}
                </code>
            </div>
            <CodeForm factorId={state.factorId} submitLabel="Activer et se connecter" />
        </div>
    );
}
