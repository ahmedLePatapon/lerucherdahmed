"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { savePickupPoint, type PickupFormState } from "@/app/admin/(espace)/marches/actions";
import { Field, Section } from "@/components/admin/FormFields";
import {
    PICKUP_LIMITS,
    SLOT_DURATIONS,
    WEEKDAY_OPTIONS,
    pickupIdFromName,
    type PickupFormValues,
} from "@/lib/admin/pickupForm";
import { cn } from "@/lib/utils";

/** Formulaire d'un marché : création (`creating`) ou modification. */
export function PickupPointForm({ initial, creating }: { initial: PickupFormValues; creating: boolean }) {
    const [state, action, pending] = useActionState<PickupFormState, FormData>(savePickupPoint, {
        status: "idle",
        errors: {},
        values: initial,
    });
    const [id, setId] = useState(initial.id);
    const [idEdited, setIdEdited] = useState(!creating);
    const summary = useRef<HTMLDivElement>(null);
    const values = state.values;
    const errors = state.errors;

    useEffect(() => {
        if (state.status !== "idle") summary.current?.focus();
    }, [state]);

    return (
        <form
            className="flex flex-col gap-6"
            noValidate
            onSubmit={(event) => {
                // Envoi sans la remise à zéro automatique de React : la saisie reste affichée.
                event.preventDefault();
                const formData = new FormData(event.currentTarget);
                startTransition(() => action(formData));
            }}
        >
            <input type="hidden" name="mode" value={creating ? "create" : "edit"} />

            <div ref={summary} tabIndex={-1} aria-live="polite" className="outline-none">
                {state.status === "invalid" || state.status === "error" ? (
                    <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-800">
                        {state.message}
                    </p>
                ) : null}
                {state.status === "saved" ? (
                    <p role="status" className="rounded-lg border border-accent/30 bg-accent/10 px-4 py-3 text-accent">
                        Modifications enregistrées : le site est à jour.
                    </p>
                ) : null}
            </div>

            <Section title="Le marché">
                <Field name="name" label="Nom" errors={errors} hint="Exemple : Marché de Cognac">
                    {(props) => (
                        <input
                            {...props}
                            name="name"
                            required
                            maxLength={PICKUP_LIMITS.name.max}
                            defaultValue={values.name}
                            onChange={(event) => {
                                if (!idEdited) setId(pickupIdFromName(event.target.value));
                            }}
                            className={cn(props.className, "h-10")}
                        />
                    )}
                </Field>
                {creating ? (
                    <Field name="id" label="Identifiant" errors={errors} hint="Utilisé dans les commandes : il ne pourra plus changer.">
                        {(props) => (
                            <input
                                {...props}
                                name="id"
                                required
                                maxLength={PICKUP_LIMITS.id}
                                value={id}
                                onChange={(event) => {
                                    setIdEdited(true);
                                    setId(event.target.value);
                                }}
                                onBlur={() => setId((current) => pickupIdFromName(current))}
                                className={cn(props.className, "h-10")}
                            />
                        )}
                    </Field>
                ) : (
                    <input type="hidden" name="id" value={values.id} />
                )}
                <Field name="address" label="Adresse" errors={errors} hint="Exemple : Place d'Armes, 16100 Cognac" className="sm:col-span-2">
                    {(props) => (
                        <input
                            {...props}
                            name="address"
                            required
                            maxLength={PICKUP_LIMITS.address.max}
                            defaultValue={values.address}
                            className={cn(props.className, "h-10")}
                        />
                    )}
                </Field>
                <Field
                    name="details"
                    label="Précision pour les clients (facultatif)"
                    errors={errors}
                    hint="Exemple : stand à côté de la fontaine."
                    className="sm:col-span-2"
                >
                    {(props) => (
                        <input
                            {...props}
                            name="details"
                            maxLength={PICKUP_LIMITS.details}
                            defaultValue={values.details}
                            className={cn(props.className, "h-10")}
                        />
                    )}
                </Field>
            </Section>

            <Section title="Jour et horaires">
                <Field name="weekday" label="Jour du marché" errors={errors}>
                    {(props) => (
                        <select {...props} name="weekday" defaultValue={values.weekday} className={cn(props.className, "h-10")}>
                            {WEEKDAY_OPTIONS.map(([value, label]) => (
                                <option key={value} value={value}>
                                    {label}
                                </option>
                            ))}
                        </select>
                    )}
                </Field>
                <Field name="slotMinutes" label="Durée d'un créneau de retrait" errors={errors}>
                    {(props) => (
                        <select {...props} name="slotMinutes" defaultValue={values.slotMinutes} className={cn(props.className, "h-10")}>
                            {SLOT_DURATIONS.map((duration) => (
                                <option key={duration} value={duration}>
                                    {duration} minutes
                                </option>
                            ))}
                        </select>
                    )}
                </Field>
                <Field name="opens" label="Début" errors={errors}>
                    {(props) => (
                        <input {...props} type="time" name="opens" required defaultValue={values.opens} className={cn(props.className, "h-10")} />
                    )}
                </Field>
                <Field name="closes" label="Fin" errors={errors}>
                    {(props) => (
                        <input {...props} type="time" name="closes" required defaultValue={values.closes} className={cn(props.className, "h-10")} />
                    )}
                </Field>
                {creating ? null : (
                    <p className="text-sm text-text-muted sm:col-span-2">
                        Les commandes déjà confirmées gardent leur date et leur créneau, même si les horaires changent.
                    </p>
                )}
            </Section>

            <Section title="Affichage">
                <label className="flex items-center gap-3 text-sm font-semibold sm:col-span-2">
                    <input type="checkbox" name="visible" defaultChecked={values.visible} className="h-5 w-5 accent-primary" />
                    Proposer aux clients (sinon le marché est masqué : plus de nouvelles commandes)
                </label>
                <Field name="position" label="Ordre d'affichage" errors={errors} hint="Le plus petit nombre s'affiche en premier.">
                    {(props) => (
                        <input
                            {...props}
                            name="position"
                            required
                            inputMode="numeric"
                            defaultValue={values.position}
                            className={cn(props.className, "h-10 max-w-32")}
                        />
                    )}
                </Field>
            </Section>

            <div className="flex flex-wrap items-center gap-3">
                <button
                    type="submit"
                    disabled={pending}
                    className="h-11 rounded-lg bg-primary px-6 font-bold text-neutral-dark hover:bg-primary-dark disabled:opacity-50"
                >
                    {pending ? "Enregistrement…" : creating ? "Ajouter ce marché" : "Enregistrer"}
                </button>
                <Link href="/admin/marches" className="inline-flex h-11 items-center rounded-lg px-4 font-semibold hover:bg-primary/10">
                    Retour aux marchés
                </Link>
            </div>
        </form>
    );
}
