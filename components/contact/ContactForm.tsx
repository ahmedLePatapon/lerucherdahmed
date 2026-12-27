"use client";

import { startTransition, useActionState, useEffect, useRef, type FormEvent } from "react";
import { MailCheck } from "lucide-react";
import { sendContactMessage, type ContactState } from "@/app/(public)/contact/actions";
import { Turnstile } from "@/components/order/Turnstile";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { HONEYPOT_FIELD, STARTED_AT_FIELD } from "@/lib/antiSpam";
import { CONTACT_FIELDS, MAX_CONTACT_MESSAGE, type ContactErrors } from "@/lib/contact";

const initialState: ContactState = { status: "idle" };

export function ContactForm({ turnstileSiteKey }: { turnstileSiteKey?: string }) {
    const [state, formAction, isPending] = useActionState(sendContactMessage, initialState);
    const errors: ContactErrors = state.status === "invalid" ? state.errors : {};

    // Heure d'ouverture du formulaire : un envoi trop rapide trahit un robot.
    const startedAtRef = useRef<HTMLInputElement>(null);
    useEffect(() => {
        if (startedAtRef.current) startedAtRef.current.value = String(Date.now());
    }, []);

    // Le message de confirmation remplace le formulaire : il prend le focus.
    const sentRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (state.status === "sent") sentRef.current?.focus();
    }, [state.status]);

    if (state.status === "sent") {
        return (
            <div
                ref={sentRef}
                tabIndex={-1}
                role="status"
                className="mt-6 flex items-start gap-3 rounded-2xl border border-border-light bg-white p-6 scroll-mt-28 outline-none"
            >
                <MailCheck className="text-accent shrink-0" size={28} aria-hidden="true" />
                <p className="text-text-main">
                    Merci, votre message est envoyé. Nous vous répondrons à <strong className="break-all">{state.email}</strong>.
                </p>
            </div>
        );
    }

    // Envoi manuel : React ne réinitialise pas le formulaire, le visiteur garde son texte en cas d'erreur.
    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => formAction(data));
    };

    return (
        <form className="space-y-4 mt-6" onSubmit={handleSubmit} noValidate aria-busy={isPending}>
            {/* Champ piège pour les robots, invisible pour les visiteurs */}
            <div className="hidden" aria-hidden="true">
                <label htmlFor="contact-website">Site web</label>
                <input id="contact-website" name={HONEYPOT_FIELD} type="text" tabIndex={-1} autoComplete="off" />
            </div>
            <input ref={startedAtRef} type="hidden" name={STARTED_AT_FIELD} />

            <Input
                id="contact-name"
                label="Nom"
                name={CONTACT_FIELDS.name}
                autoComplete="name"
                required
                error={errors.name}
                aria-invalid={Boolean(errors.name)}
            />
            <Input
                id="contact-email"
                label="E-mail"
                name={CONTACT_FIELDS.email}
                type="email"
                autoComplete="email"
                required
                error={errors.email}
                aria-invalid={Boolean(errors.email)}
            />
            <Textarea
                id="contact-message"
                label="Message"
                name={CONTACT_FIELDS.message}
                rows={6}
                maxLength={MAX_CONTACT_MESSAGE}
                required
                error={errors.message}
                aria-invalid={Boolean(errors.message)}
            />
            {turnstileSiteKey && <Turnstile siteKey={turnstileSiteKey} resetKey={state} />}
            {state.status === "error" && (
                <p role="alert" className="text-red-600 text-sm">
                    {state.message}
                </p>
            )}
            <Button type="submit" disabled={isPending}>
                {isPending ? "Envoi en cours…" : "Envoyer"}
            </Button>
        </form>
    );
}
