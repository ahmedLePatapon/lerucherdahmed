"use client";

import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { CheckCircle2 } from "lucide-react";
import { submitWithdrawal, type WithdrawalState } from "@/app/(public)/retractation/actions";
import { Turnstile } from "@/components/order/Turnstile";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { HONEYPOT_FIELD, STARTED_AT_FIELD } from "@/lib/antiSpam";
import { contactInfo } from "@/lib/data/contact";
import {
    WITHDRAWAL_CONFIRM_LABEL,
    WITHDRAWAL_FIELDS,
    validateWithdrawal,
    type WithdrawalErrors,
    type WithdrawalValues,
} from "@/lib/withdrawals";

interface WithdrawalFormProps {
    /** Référence de la commande, si le client vient du lien de son e-mail. */
    reference: string;
    /** Clé publique Cloudflare Turnstile ; sans clé, pas de captcha. */
    turnstileSiteKey?: string;
}

const initialState: WithdrawalState = { status: "idle" };

function Summary({ values }: { values: WithdrawalValues }) {
    return (
        <dl className="grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-x-6 gap-y-2 rounded-xl bg-background-light p-4">
            {[
                ["Nom", values.name],
                ["Commande", values.reference],
                ["E-mail", values.email],
            ].map(([label, value]) => (
                <div key={label} className="contents">
                    <dt className="text-text-muted">{label}</dt>
                    <dd className="font-semibold text-text-main break-words min-w-0">{value}</dd>
                </div>
            ))}
        </dl>
    );
}

/** Rétractation en deux temps : la déclaration, puis sa relecture et sa confirmation. */
export function WithdrawalForm({ reference, turnstileSiteKey }: WithdrawalFormProps) {
    const [state, formAction, isPending] = useActionState(submitWithdrawal, initialState);
    /** Déclaration à relire ; null tant que le client remplit le formulaire. */
    const [review, setReview] = useState<WithdrawalValues | null>(null);
    const [errors, setErrors] = useState<WithdrawalErrors>({});

    // Heure d'ouverture du formulaire : un envoi trop rapide trahit un robot.
    const startedAtRef = useRef<HTMLInputElement>(null);
    useEffect(() => {
        if (startedAtRef.current) startedAtRef.current.value = String(Date.now());
    }, []);

    // À chaque étape, le titre de la nouvelle étape prend le focus.
    const headingRef = useRef<HTMLHeadingElement>(null);
    const received = state.status === "received";
    useEffect(() => {
        if (review || received) headingRef.current?.focus();
    }, [review, received]);

    if (state.status === "received") {
        return (
            <div role="status" className="bg-white rounded-2xl border border-border-light p-8 flex flex-col gap-4">
                <div className="flex items-center gap-3">
                    <CheckCircle2 className="text-accent shrink-0" size={32} aria-hidden="true" />
                    <h2 ref={headingRef} tabIndex={-1} className="text-2xl font-bold text-text-main scroll-mt-28 outline-none">
                        Votre rétractation est enregistrée
                    </h2>
                </div>
                <Summary values={state.values} />
                <p className="text-text-main">Déclaration reçue le {state.receivedAt} (heure de Paris).</p>
                {state.acknowledged ? (
                    <p className="text-text-muted">
                        Un accusé de réception vous a été envoyé à <strong className="text-text-main">{state.values.email}</strong>.
                    </p>
                ) : (
                    <p className="text-red-600">
                        L&apos;accusé de réception n&apos;a pas pu partir par e-mail. Gardez une copie de cette page :
                        nous avons bien votre déclaration et nous vous recontactons. Vous pouvez aussi nous joindre au{" "}
                        {contactInfo.phone}.
                    </p>
                )}
                <p className="text-text-muted">
                    Si vous avez déjà retiré vos pots, rapportez-les non ouverts sur l&apos;un de nos marchés, ou
                    renvoyez-les, dans les 14 jours.
                </p>
            </div>
        );
    }

    // Envoi manuel : le client garde sa saisie en cas d'erreur.
    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        if (review) {
            startTransition(() => formAction(data));
            return;
        }
        const checked = validateWithdrawal(data);
        setErrors(checked.errors);
        if (Object.keys(checked.errors).length === 0) setReview(checked.values);
    };

    const failure =
        state.status === "error"
            ? state.message
            : state.status === "invalid"
              ? Object.values(state.errors).join(" ")
              : null;

    return (
        <form
            onSubmit={handleSubmit}
            noValidate
            aria-busy={isPending}
            className="bg-white rounded-2xl border border-border-light p-8 flex flex-col gap-6"
        >
            {/* Champ piège pour les robots, invisible pour les visiteurs */}
            <div className="hidden" aria-hidden="true">
                <label htmlFor="withdrawal-website">Site web</label>
                <input id="withdrawal-website" name={HONEYPOT_FIELD} type="text" tabIndex={-1} autoComplete="off" />
            </div>
            <input ref={startedAtRef} type="hidden" name={STARTED_AT_FIELD} />

            {review && (
                <>
                    <h2 ref={headingRef} tabIndex={-1} className="text-2xl font-bold text-text-main scroll-mt-28 outline-none">
                        Vérifiez votre déclaration
                    </h2>
                    <p className="text-text-main">
                        Je vous notifie ma rétractation du contrat de vente portant sur la commande ci-dessous.
                    </p>
                    <Summary values={review} />
                </>
            )}

            {/* Les champs restent dans la page pendant la relecture : « Modifier » retrouve la saisie. */}
            <div className={review ? "hidden" : "flex flex-col gap-4"}>
                <h2 className="text-2xl font-bold text-text-main">Votre déclaration</h2>
                <Input
                    id="withdrawal-name"
                    label="Nom et prénom"
                    name={WITHDRAWAL_FIELDS.name}
                    autoComplete="name"
                    required
                    error={errors.name}
                    aria-invalid={Boolean(errors.name)}
                />
                <Input
                    id="withdrawal-reference"
                    label="Référence de la commande"
                    name={WITHDRAWAL_FIELDS.reference}
                    defaultValue={reference}
                    placeholder="RA-261227-ABCD"
                    required
                    error={errors.reference}
                    aria-invalid={Boolean(errors.reference)}
                />
                <Input
                    id="withdrawal-email"
                    label="E-mail pour recevoir l'accusé de réception"
                    name={WITHDRAWAL_FIELDS.email}
                    type="email"
                    autoComplete="email"
                    required
                    error={errors.email}
                    aria-invalid={Boolean(errors.email)}
                />
            </div>

            {turnstileSiteKey && <Turnstile siteKey={turnstileSiteKey} resetKey={state} />}

            {review && failure && (
                <p role="alert" className="text-red-600 text-sm">
                    {failure}
                </p>
            )}

            <div className="flex flex-wrap gap-3">
                <Button type="submit" disabled={isPending}>
                    {review ? (isPending ? "Envoi en cours…" : WITHDRAWAL_CONFIRM_LABEL) : "Continuer"}
                </Button>
                {review && (
                    <button
                        type="button"
                        onClick={() => setReview(null)}
                        disabled={isPending}
                        className="px-4 font-bold text-primary-ink underline"
                    >
                        Modifier
                    </button>
                )}
            </div>
        </form>
    );
}
