"use client";

import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { addClosure, type ClosureState } from "@/app/admin/(espace)/actions";
import { formatPickupDate } from "@/lib/data/pickup";
import { MAX_CLOSURE_REASON } from "@/lib/admin/forms";

const fieldClass =
    "h-10 rounded-lg border border-border-light bg-white px-3 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary";

/** Ferme un marché à une date ; demande confirmation si des commandes existent déjà ce jour-là. */
export function ClosureForm({ pointId, pointName, dates }: { pointId: string; pointName: string; dates: string[] }) {
    const [state, action, pending] = useActionState<ClosureState, FormData>(addClosure, { status: "idle" });
    const [date, setDate] = useState(dates[0] ?? "");
    const [reason, setReason] = useState("");
    const selected = dates.includes(date) ? date : dates[0];

    if (dates.length === 0) return <p className="text-sm text-text-muted">Aucune date à fermer.</p>;

    return (
        <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
                // Envoi sans la remise à zéro automatique de React : après l'avertissement,
                // la date choisie doit rester sélectionnée pour être confirmée.
                event.preventDefault();
                const formData = new FormData(event.currentTarget);
                startTransition(() => action(formData));
            }}
        >
            <input type="hidden" name="pointId" value={pointId} />
            <div className="flex flex-wrap items-end gap-3">
                <label className="flex flex-col gap-1 text-sm font-semibold">
                    Date à fermer
                    <select
                        name="date"
                        required
                        value={selected}
                        onChange={(event) => setDate(event.target.value)}
                        className={fieldClass}
                        aria-label={`Date à fermer : ${pointName}`}
                    >
                        {dates.map((day) => (
                            <option key={day} value={day}>
                                {formatPickupDate(day)}
                            </option>
                        ))}
                    </select>
                </label>
                <label className="flex flex-col gap-1 text-sm font-semibold">
                    Motif (facultatif)
                    <input
                        name="reason"
                        value={reason}
                        onChange={(event) => setReason(event.target.value)}
                        maxLength={MAX_CLOSURE_REASON}
                        placeholder="Congés, marché annulé…"
                        className={`${fieldClass} w-64`}
                    />
                </label>
                <button
                    type="submit"
                    disabled={pending}
                    className="h-10 rounded-lg border-2 border-border-light px-4 text-sm font-bold hover:border-primary disabled:opacity-50"
                >
                    Fermer cette date
                </button>
            </div>

            <div aria-live="polite">
                {state.status === "error" ? (
                    <p role="alert" className="text-sm text-red-800">
                        {state.message}
                    </p>
                ) : null}
                {state.status === "warn" && state.date === selected ? (
                    <div role="alert" className="flex flex-col gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900">
                        <p>
                            {state.references.length} commande{state.references.length > 1 ? "s" : ""} confirmée
                            {state.references.length > 1 ? "s" : ""} le {formatPickupDate(state.date)} (
                            {state.references.join(", ")}). Fermer la date ne les annule pas : prévenez ces clients ou
                            annulez leurs commandes depuis la liste.
                        </p>
                        <input type="hidden" name="confirmedDate" value={state.date} />
                        <p>Cliquez de nouveau sur « Fermer cette date » pour confirmer.</p>
                    </div>
                ) : null}
                {state.status === "done" ? (
                    <p role="status" className="text-sm text-accent">
                        {formatPickupDate(state.date)} fermé : cette date n&apos;est plus proposée aux clients.
                        {state.references.length > 0 ? (
                            <>
                                {" "}
                                <Link
                                    href={`/admin?marche=${pointId}&du=${state.date}&au=${state.date}`}
                                    className="font-semibold underline"
                                >
                                    Voir les commandes de ce jour
                                </Link>
                            </>
                        ) : null}
                    </p>
                ) : null}
            </div>
        </form>
    );
}
