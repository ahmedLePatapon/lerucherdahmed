"use client";

import { Phone, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";
import { setDiscountInline, setPickupStatusInline } from "@/app/admin/(espace)/actions";
import { DueAmount, LoyaltyBadge } from "@/components/admin/LoyaltyBadge";
import { ReviewRequestButton } from "@/components/admin/ReviewRequestButton";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { bagItem, useChecklist } from "@/components/admin/useChecklist";
import { matchesSearch, type PrepMarket, type PrepOrder } from "@/lib/admin/preparation";
import type { PickupStatus } from "@/lib/orderStore/types";
import { formatPrice } from "@/lib/orders";
import { cn } from "@/lib/utils";

const ERRORS = {
    refused: "Ce changement n'est plus possible : la commande a changé entre-temps. Rechargez la page.",
    error: "La base de données n'a pas répondu. Réessayez.",
} as const;

/** Remise en % sur la commande ; la page se met à jour (montants du marché compris). */
function DiscountControl({ order }: { order: PrepOrder }) {
    const router = useRouter();
    const [value, setValue] = useState(order.discountPercent ? String(order.discountPercent) : "");
    const [error, setError] = useState<string | null>(null);
    const [pending, startTransition] = useTransition();

    function apply(percent: number) {
        setError(null);
        startTransition(async () => {
            const result = await setDiscountInline(order.id, percent);
            if (result === "ok") router.refresh();
            else setError(ERRORS[result]);
        });
    }

    return (
        <details className="text-sm print:hidden" open={order.discountPercent > 0 || undefined}>
            <summary className="cursor-pointer font-semibold text-text-muted">
                {order.discountPercent > 0 ? `Remise de ${order.discountPercent} %` : "Faire une remise"}
            </summary>
            <form
                className="mt-2 flex flex-wrap items-center gap-2"
                onSubmit={(event) => {
                    event.preventDefault();
                    const percent = value === "" ? 0 : Number(value);
                    if (Number.isInteger(percent) && percent >= 0 && percent <= 100) apply(percent);
                    else setError("Une remise va de 0 à 100 %.");
                }}
            >
                <label className="flex items-center gap-2">
                    <span className="sr-only">Remise en pourcentage : {order.name}</span>
                    <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={100}
                        step={1}
                        value={value}
                        onChange={(event) => setValue(event.target.value)}
                        className="h-10 w-20 rounded-lg border border-border-light px-2 text-right"
                    />
                    %
                </label>
                <button
                    type="submit"
                    disabled={pending}
                    className="h-10 rounded-lg border-2 border-border-light px-3 font-semibold hover:border-primary disabled:opacity-50"
                >
                    Appliquer
                </button>
                {order.discountPercent > 0 ? (
                    <button
                        type="button"
                        disabled={pending}
                        onClick={() => {
                            setValue("");
                            apply(0);
                        }}
                        className="h-10 rounded-lg px-2 font-semibold underline disabled:opacity-50"
                    >
                        Retirer la remise
                    </button>
                ) : null}
            </form>
            {error ? (
                <p role="alert" className="mt-1 text-red-800">
                    {error}
                </p>
            ) : null}
        </details>
    );
}

function OrderCard({ order, bagReady, onToggleBag }: { order: PrepOrder; bagReady: boolean; onToggleBag: () => void }) {
    const [status, setStatus] = useOptimistic(order.status);
    const [error, setError] = useState<string | null>(null);
    const [pending, startTransition] = useTransition();

    function change(next: PickupStatus) {
        setError(null);
        startTransition(async () => {
            setStatus(next);
            const result = await setPickupStatusInline(order.id, next);
            if (result !== "ok") setError(ERRORS[result]);
        });
    }

    const done = status === "retiree";
    const missed = status === "non_retiree";

    return (
        <article
            aria-label={`Commande de ${order.name}`}
            className={cn(
                "flex flex-col gap-3 rounded-xl border-2 bg-white p-4 break-inside-avoid",
                done ? "border-accent/40 bg-accent/5" : missed ? "border-red-200 bg-red-50/40" : "border-border-light"
            )}
        >
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <h4 className="text-lg font-bold leading-tight">{order.name}</h4>
                    <LoyaltyBadge count={order.previousPickups} className="mt-1" />
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-muted">
                        <a href={`tel:${order.phone.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1 font-semibold text-text-main underline">
                            <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                            {order.phone}
                        </a>
                        <span className="font-mono text-xs">{order.reference}</span>
                    </p>
                </div>
                <p className="shrink-0 text-right">
                    <span className="block text-xl font-extrabold">
                        <DueAmount total={order.total} discountPercent={order.discountPercent} amountDue={order.amountDue} />
                    </span>
                    <span className="text-xs text-text-muted">{done ? "encaissé" : missed ? "non encaissé" : "à encaisser"}</span>
                </p>
            </div>

            <ul className="flex flex-col gap-1">
                {order.lines.map((line) => (
                    <li key={line.slug} className="flex items-baseline gap-2">
                        <span className="min-w-10 text-xl font-extrabold">{line.quantity} ×</span>
                        <span>
                            {line.name} <span className="text-sm text-text-muted">({line.weight})</span>
                        </span>
                    </li>
                ))}
            </ul>

            {order.note ? (
                <p className="rounded-lg bg-primary/10 px-3 py-2 text-sm italic">« {order.note} »</p>
            ) : null}

            {status === "confirmee" || status === "retiree" ? <DiscountControl order={order} /> : null}

            <div className="flex flex-wrap items-center gap-3 border-t border-border-light pt-3 print:hidden">
                <label className="mr-auto flex items-center gap-2 text-sm font-semibold">
                    <input type="checkbox" checked={bagReady} onChange={onToggleBag} className="h-5 w-5 accent-primary" />
                    Sac prêt
                </label>
                {status === "confirmee" ? (
                    <>
                        <button
                            type="button"
                            disabled={pending}
                            onClick={() => change("non_retiree")}
                            aria-label={`Pas venu : ${order.name}`}
                            className="h-11 rounded-lg border-2 border-border-light px-3 text-sm font-semibold hover:border-red-300 disabled:opacity-50"
                        >
                            Pas venu
                        </button>
                        <button
                            type="button"
                            disabled={pending}
                            onClick={() => change("retiree")}
                            aria-label={`Marquer retirée : ${order.name}`}
                            className="h-11 rounded-lg bg-primary px-4 font-bold text-neutral-dark hover:bg-primary-dark disabled:opacity-50"
                        >
                            Retirée
                        </button>
                    </>
                ) : (
                    <>
                        <StatusBadge status={status} />
                        <button
                            type="button"
                            disabled={pending}
                            onClick={() => change("confirmee")}
                            aria-label={`Remettre « à retirer » : ${order.name}`}
                            className="h-11 rounded-lg px-3 text-sm font-semibold underline hover:bg-primary/10 disabled:opacity-50"
                        >
                            Remettre à retirer
                        </button>
                    </>
                )}
            </div>
            {done ? <ReviewRequestButton orderId={order.id} reference={order.reference} requested={order.reviewRequested} /> : null}
            {error ? (
                <p role="alert" className="text-sm text-red-800">
                    {error}
                </p>
            ) : null}
        </article>
    );
}

function MarketSection({
    market,
    query,
    checklist,
}: {
    market: PrepMarket;
    query: string;
    checklist: ReturnType<typeof useChecklist>;
}) {
    const orders = market.slots.flatMap((slot) => slot.orders);
    const pickedUp = orders.filter((order) => order.status === "retiree").length;
    const jarsOut = market.totals.filter((total) => checklist.checked.has(`pot:${market.id}:${total.slug}`)).length;
    const slots = market.slots
        .map((slot) => ({ ...slot, shown: slot.orders.filter((order) => matchesSearch(order, query)) }))
        .filter((slot) => slot.shown.length > 0);

    return (
        <section
            id={`marche-${market.id}`}
            aria-labelledby={`titre-${market.id}`}
            className="mb-10 scroll-mt-24 print:break-after-page"
        >
            <h2 id={`titre-${market.id}`} className="text-2xl font-bold">
                {market.name}
            </h2>
            <p className="mb-6 text-text-muted">
                {orders.length} commande{orders.length > 1 ? "s" : ""} · {market.jars} pots ·{" "}
                {formatPrice(market.amount)} à encaisser · {pickedUp}/{orders.length} retirée{pickedUp > 1 ? "s" : ""}
            </p>

            {query ? null : (
                <div className="mb-8 rounded-xl border border-border-light bg-white p-5">
                    <h3 className="text-lg font-bold">1. Pots à sortir du stock</h3>
                    <p className="mb-3 text-sm text-text-muted">
                        Cochez chaque miel une fois ses pots mis de côté ({jarsOut}/{market.totals.length}).
                    </p>
                    <ul className="flex flex-col divide-y divide-border-light">
                        {market.totals.map((total) => {
                            const item = `pot:${market.id}:${total.slug}`;
                            return (
                                <li key={total.slug}>
                                    <label className="flex items-center gap-3 py-2">
                                        <input
                                            type="checkbox"
                                            checked={checklist.checked.has(item)}
                                            onChange={() => checklist.toggle(item)}
                                            aria-label={`${total.name} (${total.weight}) : ${total.quantity} pot${total.quantity > 1 ? "s" : ""}`}
                                            className="h-5 w-5 shrink-0 accent-primary"
                                        />
                                        <span className="flex-1">
                                            {total.name} <span className="text-sm text-text-muted">({total.weight})</span>
                                        </span>
                                        <span className="text-2xl font-extrabold">{total.quantity}</span>
                                    </label>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            )}

            <h3 className="mb-1 text-lg font-bold">{query ? "Résultats" : "2. Les sacs, créneau par créneau"}</h3>
            {query ? null : (
                <p className="mb-4 text-sm text-text-muted">
                    Un sac par client : cochez « Sac prêt » en le préparant, puis « Retirée » quand le client repart avec.
                </p>
            )}
            {slots.length === 0 ? (
                <p className="text-text-muted">Aucune commande ne correspond à « {query} ».</p>
            ) : (
                slots.map((slot) => {
                    const done = slot.orders.filter((order) => order.status !== "confirmee").length;
                    return (
                        <div key={slot.slot} className="mb-6">
                            <h4 className="mb-2 flex items-baseline gap-3 font-bold">
                                {slot.label}
                                <span className="text-sm font-normal text-text-muted">
                                    {done}/{slot.orders.length} traitée{done > 1 ? "s" : ""}
                                </span>
                            </h4>
                            <div className="grid gap-3 md:grid-cols-2">
                                {slot.shown.map((order) => (
                                    <OrderCard
                                        key={order.id}
                                        order={order}
                                        bagReady={checklist.checked.has(bagItem(order.id))}
                                        onToggleBag={() => checklist.toggle(bagItem(order.id))}
                                    />
                                ))}
                            </div>
                        </div>
                    );
                })
            )}
        </section>
    );
}

/** Fiche de préparation interactive : pots à sortir, sacs à préparer, retraits au marché. */
export function PreparationBoard({ date, markets }: { date: string; markets: PrepMarket[] }) {
    const [query, setQuery] = useState("");
    const checklist = useChecklist(date);

    return (
        <>
            <div className="sticky top-0 z-10 -mx-4 mb-6 flex flex-wrap items-center gap-3 border-b border-border-light bg-background-light/95 px-4 py-3 backdrop-blur print:hidden">
                <label className="relative min-w-60 flex-1">
                    <span className="sr-only">Chercher un client</span>
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" aria-hidden="true" />
                    <input
                        type="search"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="Chercher un client : nom, téléphone ou référence"
                        className="h-11 w-full rounded-lg border border-border-light bg-white pl-9 pr-3 text-base focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                </label>
                {markets.length > 1 ? (
                    <nav aria-label="Marchés du jour" className="flex flex-wrap gap-2 text-sm">
                        {markets.map((market) => (
                            <a key={market.id} href={`#marche-${market.id}`} className="rounded-full border border-border-light bg-white px-3 py-1 font-semibold">
                                {market.name}
                            </a>
                        ))}
                    </nav>
                ) : null}
            </div>

            {markets.map((market) => (
                <MarketSection key={market.id} market={market} query={query} checklist={checklist} />
            ))}
        </>
    );
}
