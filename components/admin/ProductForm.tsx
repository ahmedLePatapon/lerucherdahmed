"use client";

import Image from "next/image";
import Link from "next/link";
import { startTransition, useActionState, useEffect, useId, useRef, useState } from "react";
import { saveProduct, type ProductFormState } from "@/app/admin/(espace)/produits/actions";
import {
    BADGE_OPTIONS,
    PRODUCT_LIMITS,
    SEASON_OPTIONS,
    TASTE_OPTIONS,
    slugify,
    type ProductErrors,
    type ProductFormValues,
} from "@/lib/admin/productForm";
import { IMAGE_ACCEPT } from "@/lib/admin/productImage";
import { cn } from "@/lib/utils";

const inputClass =
    "w-full rounded-lg border bg-white px-3 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary";

/** Côté le plus long d'une photo après réduction, en pixels. */
const MAX_IMAGE_SIDE = 1600;

/**
 * Réduit la photo dans le navigateur et la réenregistre en JPEG : l'envoi
 * est plus rapide, et les métadonnées (dont la position GPS d'une photo
 * prise au téléphone) disparaissent. En cas d'échec, la photo part telle quelle.
 */
async function shrinkImage(file: File): Promise<File> {
    try {
        const bitmap = await createImageBitmap(file);
        const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        const context = canvas.getContext("2d");
        if (!context) return file;
        // Fond blanc : le JPEG n'a pas de transparence.
        context.fillStyle = "#fff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        bitmap.close();
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
        if (!blob) return file;
        return new File([blob], `${file.name.replace(/\.[^.]*$/, "") || "photo"}.jpg`, { type: "image/jpeg" });
    } catch {
        return file;
    }
}

interface FieldProps {
    name: keyof ProductErrors;
    label: string;
    errors: ProductErrors;
    hint?: string;
    className?: string;
    children: (props: { id: string; "aria-invalid"?: true; "aria-describedby"?: string; className: string }) => React.ReactNode;
}

function Field({ name, label, errors, hint, className, children }: FieldProps) {
    const id = useId();
    const error = errors[name];
    const describedBy = [hint ? `${id}-aide` : "", error ? `${id}-erreur` : ""].filter(Boolean).join(" ");
    return (
        <div className={cn("flex flex-col gap-1", className)}>
            <label htmlFor={id} className="text-sm font-semibold">
                {label}
            </label>
            {children({
                id,
                "aria-invalid": error ? true : undefined,
                "aria-describedby": describedBy || undefined,
                className: cn(inputClass, error ? "border-red-500" : "border-border-light"),
            })}
            {hint ? (
                <p id={`${id}-aide`} className="text-xs text-text-muted">
                    {hint}
                </p>
            ) : null}
            {error ? (
                <p id={`${id}-erreur`} className="text-sm text-red-800">
                    {error}
                </p>
            ) : null}
        </div>
    );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <fieldset className="rounded-xl border border-border-light bg-white p-5">
            <legend className="px-1 text-lg font-bold">{title}</legend>
            <div className="mt-2 grid gap-4 sm:grid-cols-2">{children}</div>
        </fieldset>
    );
}

/** Formulaire d'un miel : création (`creating`) ou modification. */
export function ProductForm({ initial, image, creating }: { initial: ProductFormValues; image: string; creating: boolean }) {
    const [state, action, pending] = useActionState<ProductFormState, FormData>(saveProduct, {
        status: "idle",
        errors: {},
        values: initial,
        image,
    });
    const [slug, setSlug] = useState(initial.slug);
    const [slugEdited, setSlugEdited] = useState(!creating);
    // Aperçu de la photo choisie, jusqu'à ce qu'un enregistrement réussi la remplace.
    const [preview, setPreview] = useState<{ url: string; chosenAt: ProductFormState } | null>(null);
    const [preparing, setPreparing] = useState(false);
    const fileInput = useRef<HTMLInputElement>(null);
    const summary = useRef<HTMLDivElement>(null);
    const values = state.values;
    const errors = state.errors;

    useEffect(() => {
        if (state.status === "invalid" || state.status === "error" || state.status === "saved") summary.current?.focus();
        if (state.status === "saved" && fileInput.current) fileInput.current.value = "";
    }, [state]);

    useEffect(() => () => {
        if (preview) URL.revokeObjectURL(preview.url);
    }, [preview]);

    async function choosePhoto(input: HTMLInputElement) {
        const file = input.files?.[0];
        if (!file) {
            setPreview(null);
            return;
        }
        const chosenAt = state;
        setPreparing(true);
        const smaller = await shrinkImage(file);
        if (smaller !== file) {
            const transfer = new DataTransfer();
            transfer.items.add(smaller);
            input.files = transfer.files;
        }
        setPreview({ url: URL.createObjectURL(smaller), chosenAt });
        setPreparing(false);
    }

    const previewUrl = preview && !(state.status === "saved" && state !== preview.chosenAt) ? preview.url : null;
    const shownImage = previewUrl ?? state.image;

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

            <Section title="Informations générales">
                <Field name="name" label="Nom du miel" errors={errors}>
                    {(props) => (
                        <input
                            {...props}
                            name="name"
                            required
                            maxLength={PRODUCT_LIMITS.name.max}
                            defaultValue={values.name}
                            onChange={(event) => {
                                if (!slugEdited) setSlug(slugify(event.target.value));
                            }}
                            className={cn(props.className, "h-10")}
                        />
                    )}
                </Field>
                {creating ? (
                    <Field
                        name="slug"
                        label="Adresse de la fiche"
                        errors={errors}
                        hint={`/nos-miels/${slug || "…"} — elle ne pourra plus changer.`}
                    >
                        {(props) => (
                            <input
                                {...props}
                                name="slug"
                                required
                                maxLength={PRODUCT_LIMITS.slug}
                                value={slug}
                                onChange={(event) => {
                                    setSlugEdited(true);
                                    setSlug(event.target.value);
                                }}
                                onBlur={() => setSlug((current) => slugify(current))}
                                className={cn(props.className, "h-10")}
                            />
                        )}
                    </Field>
                ) : (
                    <div className="flex flex-col gap-1">
                        <input type="hidden" name="slug" value={values.slug} />
                        <p className="text-sm font-semibold">Adresse de la fiche</p>
                        <p className="flex h-10 items-center text-sm text-text-muted">/nos-miels/{values.slug}</p>
                    </div>
                )}
                <Field name="price" label="Prix du pot (€)" errors={errors} hint="Exemple : 12,50">
                    {(props) => (
                        <input
                            {...props}
                            name="price"
                            required
                            inputMode="decimal"
                            defaultValue={values.price}
                            className={cn(props.className, "h-10")}
                        />
                    )}
                </Field>
                <Field name="weight" label="Poids du pot" errors={errors} hint="Exemple : 500g">
                    {(props) => (
                        <input
                            {...props}
                            name="weight"
                            required
                            maxLength={PRODUCT_LIMITS.weight}
                            defaultValue={values.weight}
                            className={cn(props.className, "h-10")}
                        />
                    )}
                </Field>
                <Field name="badge" label="Badge" errors={errors}>
                    {(props) => (
                        <select {...props} name="badge" defaultValue={values.badge} className={cn(props.className, "h-10")}>
                            <option value="">Aucun</option>
                            {BADGE_OPTIONS.map(([value, label]) => (
                                <option key={value} value={value}>
                                    {label}
                                </option>
                            ))}
                        </select>
                    )}
                </Field>
            </Section>

            <Section title="Descriptions">
                <Field
                    name="shortDescription"
                    label="Description courte"
                    errors={errors}
                    hint="Une phrase, affichée sur les cartes et dans les résultats de recherche."
                    className="sm:col-span-2"
                >
                    {(props) => (
                        <textarea
                            {...props}
                            name="shortDescription"
                            required
                            rows={2}
                            maxLength={PRODUCT_LIMITS.shortDescription.max}
                            defaultValue={values.shortDescription}
                            className={cn(props.className, "py-2")}
                        />
                    )}
                </Field>
                <Field name="description" label="Description détaillée" errors={errors} className="sm:col-span-2">
                    {(props) => (
                        <textarea
                            {...props}
                            name="description"
                            required
                            rows={5}
                            maxLength={PRODUCT_LIMITS.description.max}
                            defaultValue={values.description}
                            className={cn(props.className, "py-2")}
                        />
                    )}
                </Field>
            </Section>

            <Section title="Photo">
                <div className="relative aspect-4/3 w-full max-w-xs overflow-hidden rounded-lg bg-gray-100">
                    {shownImage ? (
                        <Image src={shownImage} alt="" fill sizes="320px" className="object-cover" unoptimized={previewUrl !== null} />
                    ) : (
                        <span className="flex h-full items-center justify-center text-sm text-text-muted">Aucune photo</span>
                    )}
                </div>
                <Field
                    name="image"
                    label={state.image ? "Remplacer la photo" : "Photo du pot"}
                    errors={errors}
                    hint="JPEG, PNG ou WebP. La photo est réduite avant l'envoi."
                >
                    {(props) => (
                        <input
                            {...props}
                            ref={fileInput}
                            type="file"
                            name="image"
                            accept={IMAGE_ACCEPT}
                            required={!state.image}
                            onChange={(event) => choosePhoto(event.currentTarget)}
                            className={cn(props.className, "py-2")}
                        />
                    )}
                </Field>
            </Section>

            <Section title="Caractéristiques">
                <Field name="harvest" label="Récolte" errors={errors} hint="Exemple : Mai">
                    {(props) => (
                        <input
                            {...props}
                            name="harvest"
                            maxLength={PRODUCT_LIMITS.harvest}
                            defaultValue={values.harvest}
                            className={cn(props.className, "h-10")}
                        />
                    )}
                </Field>
                <Field name="usage" label="Usage" errors={errors} hint="Exemple : Idéal sur tartines">
                    {(props) => (
                        <input
                            {...props}
                            name="usage"
                            maxLength={PRODUCT_LIMITS.usage}
                            defaultValue={values.usage}
                            className={cn(props.className, "h-10")}
                        />
                    )}
                </Field>
                <Field name="season" label="Saison" errors={errors}>
                    {(props) => (
                        <select {...props} name="season" defaultValue={values.season} className={cn(props.className, "h-10")}>
                            <option value="">Non précisée</option>
                            {SEASON_OPTIONS.map(([value, label]) => (
                                <option key={value} value={value}>
                                    {label}
                                </option>
                            ))}
                        </select>
                    )}
                </Field>
                <Field name="taste" label="Goût" errors={errors}>
                    {(props) => (
                        <select {...props} name="taste" defaultValue={values.taste} className={cn(props.className, "h-10")}>
                            <option value="">Non précisé</option>
                            {TASTE_OPTIONS.map(([value, label]) => (
                                <option key={value} value={value}>
                                    {label}
                                </option>
                            ))}
                        </select>
                    )}
                </Field>
            </Section>

            <Section title="Détails de la fiche">
                <Field
                    name="specs"
                    label="Fiche technique"
                    errors={errors}
                    hint="Une information par ligne : « Libellé : valeur » (ex. Origine : Rucher de Charente)."
                >
                    {(props) => (
                        <textarea
                            {...props}
                            name="specs"
                            rows={5}
                            defaultValue={values.specs}
                            className={cn(props.className, "py-2")}
                        />
                    )}
                </Field>
                <Field
                    name="nutrition"
                    label="Valeurs nutritionnelles"
                    errors={errors}
                    hint="Une valeur par ligne : « Libellé : valeur » (ex. Énergie : 320 kcal / 100g)."
                >
                    {(props) => (
                        <textarea
                            {...props}
                            name="nutrition"
                            rows={5}
                            defaultValue={values.nutrition}
                            className={cn(props.className, "py-2")}
                        />
                    )}
                </Field>
                <Field name="apiculteurNote" label="Le mot de l'apiculteur" errors={errors} className="sm:col-span-2">
                    {(props) => (
                        <textarea
                            {...props}
                            name="apiculteurNote"
                            rows={3}
                            maxLength={PRODUCT_LIMITS.apiculteurNote}
                            defaultValue={values.apiculteurNote}
                            className={cn(props.className, "py-2")}
                        />
                    )}
                </Field>
            </Section>

            <Section title="Affichage">
                <div className="flex flex-col gap-3 sm:col-span-2">
                    <label className="flex items-center gap-3 text-sm font-semibold">
                        <input type="checkbox" name="visible" defaultChecked={values.visible} className="h-5 w-5 accent-primary" />
                        Afficher sur le site (sinon le miel est masqué et ne peut pas être commandé)
                    </label>
                    <label className="flex items-center gap-3 text-sm font-semibold">
                        <input type="checkbox" name="featured" defaultChecked={values.featured} className="h-5 w-5 accent-primary" />
                        Mettre en avant sur la page d&apos;accueil
                    </label>
                </div>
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
                    disabled={pending || preparing}
                    className="h-11 rounded-lg bg-primary px-6 font-bold text-neutral-dark hover:bg-primary-dark disabled:opacity-50"
                >
                    {preparing ? "Préparation de la photo…" : pending ? "Enregistrement…" : creating ? "Ajouter ce miel" : "Enregistrer"}
                </button>
                <Link href="/admin/produits" className="inline-flex h-11 items-center rounded-lg px-4 font-semibold hover:bg-primary/10">
                    Retour à la liste
                </Link>
            </div>
        </form>
    );
}
