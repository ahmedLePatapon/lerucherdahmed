"use client";

import { useActionState, useEffect, useRef, useState, startTransition, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { MailCheck, MapPin, Minus, Plus } from "lucide-react";
import { requestOrder, type OrderState } from "@/app/(public)/commander/actions";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Turnstile } from "@/components/order/Turnstile";
import { formatPickupDate, formatSchedule, formatSlot, type PickupPoint } from "@/lib/data/pickup";
import { STARTED_AT_FIELD } from "@/lib/antiSpam";
import { ORDER_FIELDS, ORDER_REQUEST_LABEL, formatPrice, type OrderErrors } from "@/lib/orders";
import { cn } from "@/lib/utils";

interface OrderProduct {
    slug: string;
    name: string;
    weight: string;
    price: number;
    image: string;
    /** Quantité maximale commandable (limite par commande ou stock restant). */
    maxQuantity: number;
    /** Pots restants, si le stock de ce miel est suivi. */
    remaining?: number;
}

/** En dessous de ce nombre de pots restants, on prévient le visiteur. */
const LOW_STOCK = 5;

export interface PickupOption {
    point: PickupPoint;
    dates: string[];
    slots: string[];
    /** Créneaux complets, par date. */
    fullSlots: Record<string, string[]>;
}

interface OrderFormProps {
    products: OrderProduct[];
    pickupOptions: PickupOption[];
    paymentMethods: string[];
    preselectedSlug?: string;
    /** Clé publique Cloudflare Turnstile ; sans clé, pas de captcha. */
    turnstileSiteKey?: string;
}

const initialState: OrderState = { status: "idle" };

function FieldError({ id, message }: { id: string; message?: string }) {
    if (!message) return null;
    return (
        <p id={id} className="text-red-600 text-sm mt-2">
            {message}
        </p>
    );
}

export function OrderForm({
    products,
    pickupOptions,
    paymentMethods,
    preselectedSlug,
    turnstileSiteKey,
}: OrderFormProps) {
    const [state, formAction, isPending] = useActionState(requestOrder, initialState);

    // Heure d'ouverture du formulaire : un envoi trop rapide trahit un robot.
    const startedAtRef = useRef<HTMLInputElement>(null);
    useEffect(() => {
        if (startedAtRef.current) startedAtRef.current.value = String(Date.now());
    }, []);

    const [quantities, setQuantities] = useState<Record<string, number>>(() =>
        Object.fromEntries(products.map((p) => [p.slug, p.slug === preselectedSlug ? 1 : 0]))
    );
    const [pointId, setPointId] = useState(pickupOptions.length === 1 ? pickupOptions[0].point.id : "");
    const [date, setDate] = useState("");
    const [slot, setSlot] = useState("");

    const selectedOption = pickupOptions.find((option) => option.point.id === pointId);
    const lines = products.filter((p) => quantities[p.slug] > 0);
    const total = lines.reduce((sum, p) => sum + p.price * quantities[p.slug], 0);
    const errors: OrderErrors = state.status === "invalid" ? state.errors : {};

    // Après l'envoi, le message remplace le formulaire : on le ramène en haut de l'écran.
    const confirmationRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (state.status !== "sent") return;
        confirmationRef.current?.scrollIntoView({ block: "start" });
        confirmationRef.current?.focus();
    }, [state.status]);

    const fullSlots = (selectedOption && date && selectedOption.fullSlots[date]) || [];

    const setQuantity = (slug: string, value: number) => {
        const maxQuantity = products.find((product) => product.slug === slug)?.maxQuantity ?? 0;
        const clamped = Math.max(0, Math.min(maxQuantity, Number.isFinite(value) ? Math.trunc(value) : 0));
        setQuantities((current) => ({ ...current, [slug]: clamped }));
    };

    const selectPoint = (id: string) => {
        setPointId(id);
        setDate("");
        setSlot("");
    };

    // Envoi manuel : React ne réinitialise pas le formulaire, le client garde sa saisie en cas d'erreur.
    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => formAction(data));
    };

    if (state.status === "sent") {
        return (
            <div
                ref={confirmationRef}
                tabIndex={-1}
                className="max-w-2xl mx-auto bg-white rounded-2xl border border-border-light p-8 scroll-mt-28 outline-none"
                role="status"
            >
                <div className="flex items-center gap-3 mb-4">
                    <MailCheck className="text-accent shrink-0" size={32} aria-hidden="true" />
                    <h2 className="text-2xl font-bold text-text-main">Plus qu&apos;une étape : confirmez votre commande</h2>
                </div>
                <p className="text-text-muted mb-4">
                    Nous venons d&apos;envoyer un e-mail à <strong className="text-text-main">{state.email}</strong>.
                    Ouvrez-le et cliquez sur <strong className="text-text-main">Confirmer ma commande</strong> : votre
                    commande ne nous est transmise qu&apos;à ce moment-là.
                </p>
                <ul className="list-disc pl-5 text-text-muted mb-6 space-y-1">
                    <li>Le lien est valable 24 heures.</li>
                    <li>Rien reçu d&apos;ici quelques minutes ? Regardez dans vos courriers indésirables (spams).</li>
                    <li>Une erreur dans l&apos;adresse ? Refaites simplement votre commande.</li>
                </ul>
                {state.testLink && (
                    <p className="rounded-xl bg-background-light p-4 mb-6 text-sm">
                        Mode test, aucun e-mail envoyé :{" "}
                        <Link href={state.testLink} className="font-bold text-primary-ink underline">
                            ouvrir le lien de confirmation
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
        <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 lg:grid-cols-3 gap-8" aria-busy={isPending}>
            {/* Champ piège pour les robots, invisible pour les visiteurs */}
            <div className="hidden" aria-hidden="true">
                <label htmlFor="order-website">Site web</label>
                <input id="order-website" name={ORDER_FIELDS.honeypot} type="text" tabIndex={-1} autoComplete="off" />
            </div>
            <input ref={startedAtRef} type="hidden" name={STARTED_AT_FIELD} />

            <div className="lg:col-span-2 flex flex-col gap-8">
                <fieldset
                    className="bg-white rounded-2xl border border-border-light p-6"
                    aria-describedby={errors.items ? "order-items-error" : undefined}
                >
                    <legend className="text-xl font-bold text-text-main px-1">1. Vos miels</legend>
                    <ul className="divide-y divide-border-light mt-2">
                        {products.map((product) => {
                            const inputId = `order-qty-${product.slug}`;
                            const quantity = quantities[product.slug];
                            return (
                                <li key={product.slug} className="flex items-center gap-4 py-4">
                                    <div className="relative size-16 shrink-0 rounded-lg overflow-hidden bg-gray-100">
                                        <Image src={product.image} alt="" fill sizes="64px" className="object-cover" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <label htmlFor={inputId} className="font-bold text-text-main block">
                                            {product.name}
                                        </label>
                                        <p className="text-sm text-text-muted">
                                            Pot de {product.weight} · {formatPrice(product.price)}
                                        </p>
                                        {product.remaining !== undefined && product.remaining <= LOW_STOCK && (
                                            <p className="text-sm font-semibold text-primary-ink">
                                                Plus que {product.remaining} pot{product.remaining > 1 ? "s" : ""}
                                            </p>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-1">
                                        <button
                                            type="button"
                                            onClick={() => setQuantity(product.slug, quantity - 1)}
                                            disabled={quantity === 0}
                                            className="size-9 inline-flex items-center justify-center rounded-lg border border-border-light hover:border-primary disabled:opacity-40"
                                            aria-label={`Retirer un pot de ${product.name}`}
                                        >
                                            <Minus size={16} aria-hidden="true" />
                                        </button>
                                        <input
                                            id={inputId}
                                            name={`${ORDER_FIELDS.quantityPrefix}${product.slug}`}
                                            type="number"
                                            inputMode="numeric"
                                            min={0}
                                            max={product.maxQuantity}
                                            value={quantity}
                                            onChange={(event) => setQuantity(product.slug, event.target.valueAsNumber)}
                                            className="w-14 h-9 rounded-lg border border-border-light text-center focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setQuantity(product.slug, quantity + 1)}
                                            disabled={quantity >= product.maxQuantity}
                                            className="size-9 inline-flex items-center justify-center rounded-lg border border-border-light hover:border-primary disabled:opacity-40"
                                            aria-label={`Ajouter un pot de ${product.name}`}
                                        >
                                            <Plus size={16} aria-hidden="true" />
                                        </button>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                    <FieldError id="order-items-error" message={errors.items} />
                </fieldset>

                <fieldset className="bg-white rounded-2xl border border-border-light p-6">
                    <legend className="text-xl font-bold text-text-main px-1">2. Point et créneau de retrait</legend>

                    <div
                        role="radiogroup"
                        aria-label="Point de retrait"
                        aria-describedby={errors.pickupPoint ? "order-point-error" : undefined}
                        className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-2"
                    >
                        {pickupOptions.map(({ point }) => (
                            <label
                                key={point.id}
                                className={cn(
                                    "flex gap-3 rounded-xl border p-4 cursor-pointer transition-colors",
                                    pointId === point.id
                                        ? "border-primary bg-primary/5"
                                        : "border-border-light hover:border-primary/50"
                                )}
                            >
                                <input
                                    type="radio"
                                    name={ORDER_FIELDS.pickupPoint}
                                    value={point.id}
                                    checked={pointId === point.id}
                                    onChange={() => selectPoint(point.id)}
                                    className="mt-1 accent-primary-dark"
                                />
                                <span>
                                    <span className="font-bold text-text-main block">{point.name}</span>
                                    <span className="text-sm text-text-muted flex items-start gap-1 mt-1">
                                        <MapPin size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                                        {point.address}
                                    </span>
                                    <span className="text-sm text-text-main block mt-1 first-letter:uppercase">
                                        {formatSchedule(point)}
                                    </span>
                                    {point.details && (
                                        <span className="text-sm text-text-muted block mt-1">{point.details}</span>
                                    )}
                                </span>
                            </label>
                        ))}
                    </div>
                    <FieldError id="order-point-error" message={errors.pickupPoint} />

                    {selectedOption && selectedOption.dates.length === 0 && (
                        <p className="mt-4 text-sm text-text-muted">
                            Aucune date de retrait n&apos;est ouverte pour ce marché en ce moment : choisissez l&apos;autre
                            point de retrait ou contactez-nous.
                        </p>
                    )}

                    {selectedOption && selectedOption.dates.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
                            <div>
                                <label htmlFor="order-date" className="text-text-main text-sm font-semibold block mb-2">
                                    Date de retrait
                                </label>
                                <select
                                    id="order-date"
                                    name={ORDER_FIELDS.pickupDate}
                                    value={date}
                                    onChange={(event) => {
                                        const next = event.target.value;
                                        setDate(next);
                                        // Le créneau choisi peut être complet à la nouvelle date.
                                        if (selectedOption.fullSlots[next]?.includes(slot)) setSlot("");
                                    }}
                                    required
                                    aria-invalid={Boolean(errors.pickupDate)}
                                    aria-describedby={errors.pickupDate ? "order-date-error" : undefined}
                                    className="w-full h-12 rounded-lg border border-border-light bg-white px-4 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                                >
                                    <option value="">Choisir une date</option>
                                    {selectedOption.dates.map((iso) => (
                                        <option key={iso} value={iso}>
                                            {formatPickupDate(iso)}
                                        </option>
                                    ))}
                                </select>
                                <FieldError id="order-date-error" message={errors.pickupDate} />
                            </div>
                            <div>
                                <label htmlFor="order-slot" className="text-text-main text-sm font-semibold block mb-2">
                                    Créneau
                                </label>
                                <select
                                    id="order-slot"
                                    name={ORDER_FIELDS.pickupSlot}
                                    value={slot}
                                    onChange={(event) => setSlot(event.target.value)}
                                    required
                                    aria-invalid={Boolean(errors.pickupSlot)}
                                    aria-describedby={errors.pickupSlot ? "order-slot-error" : undefined}
                                    className="w-full h-12 rounded-lg border border-border-light bg-white px-4 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                                >
                                    <option value="">Choisir un créneau</option>
                                    {selectedOption.slots.map((value) => {
                                        const full = fullSlots.includes(value);
                                        return (
                                            <option key={value} value={value} disabled={full}>
                                                {formatSlot(value)}
                                                {full ? " (complet)" : ""}
                                            </option>
                                        );
                                    })}
                                </select>
                                <FieldError id="order-slot-error" message={errors.pickupSlot} />
                            </div>
                        </div>
                    )}
                </fieldset>

                <fieldset className="bg-white rounded-2xl border border-border-light p-6">
                    <legend className="text-xl font-bold text-text-main px-1">3. Vos coordonnées</legend>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-2">
                        <div className="sm:col-span-2">
                            <Input
                                id="order-name"
                                label="Nom et prénom"
                                name={ORDER_FIELDS.name}
                                autoComplete="name"
                                required
                                error={errors.name}
                                aria-invalid={Boolean(errors.name)}
                            />
                        </div>
                        <Input
                            id="order-email"
                            label="E-mail"
                            name={ORDER_FIELDS.email}
                            type="email"
                            autoComplete="email"
                            required
                            error={errors.email}
                            aria-invalid={Boolean(errors.email)}
                        />
                        <Input
                            id="order-phone"
                            label="Téléphone"
                            name={ORDER_FIELDS.phone}
                            type="tel"
                            autoComplete="tel"
                            required
                            error={errors.phone}
                            aria-invalid={Boolean(errors.phone)}
                        />
                        <div className="sm:col-span-2">
                            <Textarea
                                id="order-note"
                                label="Message (facultatif)"
                                name={ORDER_FIELDS.note}
                                rows={3}
                                maxLength={1000}
                                className="min-h-24"
                                error={errors.note}
                            />
                        </div>
                    </div>
                </fieldset>
            </div>

            <aside className="lg:col-span-1">
                <div className="lg:sticky lg:top-24 bg-white rounded-2xl border border-border-light p-6 flex flex-col gap-4">
                    <h2 className="text-xl font-bold text-text-main">Récapitulatif</h2>
                    {lines.length === 0 ? (
                        <p className="text-sm text-text-muted">Aucun pot sélectionné pour le moment.</p>
                    ) : (
                        <ul className="text-sm divide-y divide-border-light">
                            {lines.map((product) => (
                                <li key={product.slug} className="flex justify-between gap-2 py-2">
                                    <span>
                                        {quantities[product.slug]} × {product.name}
                                    </span>
                                    <span className="font-semibold whitespace-nowrap">
                                        {formatPrice(product.price * quantities[product.slug])}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                    <p className="flex justify-between font-bold text-lg border-t border-border-light pt-4">
                        <span>Total</span>
                        <span data-testid="order-total">{formatPrice(total)}</span>
                    </p>
                    {selectedOption && (
                        <p className="text-sm text-text-muted">
                            Retrait : <span className="text-text-main">{selectedOption.point.name}</span>
                            {date && <>, {formatPickupDate(date)}</>}
                            {slot && <>, {formatSlot(slot)}</>}
                        </p>
                    )}
                    <p className="text-sm text-text-muted">
                        Paiement au retrait : {paymentMethods.join(", ")}. Aucun paiement en ligne.
                    </p>

                    <div>
                        <label className="flex items-start gap-2 text-sm text-text-main">
                            <input
                                type="checkbox"
                                name={ORDER_FIELDS.acceptTerms}
                                required
                                aria-invalid={Boolean(errors.acceptTerms)}
                                aria-describedby={errors.acceptTerms ? "order-terms-error" : undefined}
                                className="mt-1 accent-primary-dark"
                            />
                            <span>
                                J&apos;ai lu et j&apos;accepte les{" "}
                                <Link href="/cgv" target="_blank" className="underline decoration-primary">
                                    conditions générales de vente
                                </Link>
                                .
                            </span>
                        </label>
                        <FieldError id="order-terms-error" message={errors.acceptTerms} />
                    </div>

                    {state.status === "invalid" && (
                        <p className="text-red-600 text-sm" role="alert">
                            Certaines informations sont manquantes ou incorrectes : vérifiez le formulaire.
                        </p>
                    )}
                    {state.status === "error" && (
                        <p className="text-red-600 text-sm" role="alert">
                            {state.message}
                        </p>
                    )}

                    {turnstileSiteKey && <Turnstile siteKey={turnstileSiteKey} resetKey={state} />}

                    <Button type="submit" isLoading={isPending} className="w-full h-auto min-h-12 py-3 px-4 leading-snug text-center">
                        {ORDER_REQUEST_LABEL}
                    </Button>
                    <p className="text-xs text-text-muted">
                        Vous recevrez un e-mail avec un lien pour confirmer votre commande. Vos données servent
                        uniquement à la traiter (voir la{" "}
                        <Link href="/politique-de-confidentialite" className="underline">
                            politique de confidentialité
                        </Link>
                        ).
                    </p>
                </div>
            </aside>
        </form>
    );
}
