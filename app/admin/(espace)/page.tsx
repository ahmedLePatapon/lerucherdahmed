import type { Metadata } from "next";
import Link from "next/link";
import { Notice } from "@/components/admin/Notice";
import { LoyaltyBadge } from "@/components/admin/LoyaltyBadge";
import { ReviewRequestButton } from "@/components/admin/ReviewRequestButton";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { requireAdmin } from "@/lib/admin/auth";
import { previousPickupsCounter } from "@/lib/admin/customers";
import { STATUS_FILTERS, groupByDate, parseOrderQuery } from "@/lib/admin/orders";
import { parisToday } from "@/lib/parisTime";
import { formatPickupDate, formatSlot, type StoredPickupPoint } from "@/lib/data/pickup";
import { getOrderStore, loadPickupPoints } from "@/lib/orderStore";
import type { StoredOrder } from "@/lib/orderStore/types";
import { amountDue, formatPrice } from "@/lib/orders";
import { cancelOrder, setOrderDiscount, updatePickupStatus } from "./actions";

export const metadata: Metadata = { title: "Commandes" };
export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const fieldClass =
    "h-10 rounded-lg border border-border-light bg-white px-3 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary";
const smallButton = "inline-flex h-10 items-center rounded-lg px-4 text-sm font-bold transition-colors";

export default async function OrdersPage({ searchParams }: { searchParams: SearchParams }) {
    await requireAdmin();
    const params = await searchParams;
    let pickupPoints: StoredPickupPoint[] = [];
    try {
        pickupPoints = await loadPickupPoints();
    } catch (error) {
        console.error("[admin] lecture des marchés", error);
    }
    const query = parseOrderQuery(
        params,
        parisToday(),
        pickupPoints.map((point) => point.id)
    );

    // Chemin de retour après une action : les mêmes filtres, sans le message.
    const keep = new URLSearchParams();
    if (query.statusKey !== "a-retirer") keep.set("statut", query.statusKey);
    if (query.pointId) keep.set("marche", query.pointId);
    keep.set("du", query.from);
    if (query.to) keep.set("au", query.to);
    const back = `/admin?${keep}`;

    let orders: StoredOrder[] | null = null;
    let previousPickups: (order: StoredOrder) => number = () => 0;
    try {
        const store = getOrderStore();
        orders = (await store?.listOrders(query.filter)) ?? null;
        previousPickups = previousPickupsCounter((await store?.listOrders({ statuses: ["retiree"] })) ?? []);
    } catch (error) {
        console.error("[admin] liste des commandes", error);
    }

    return (
        <>
            <h1 className="mb-6 text-3xl font-extrabold">Commandes</h1>
            <Notice code={params.notice} />

            <form method="get" className="mb-8 flex flex-wrap items-end gap-4 rounded-xl border border-border-light bg-white p-4">
                <label className="flex flex-col gap-1 text-sm font-semibold">
                    Statut
                    <select name="statut" defaultValue={query.statusKey} className={fieldClass}>
                        {Object.entries(STATUS_FILTERS).map(([key, { label }]) => (
                            <option key={key} value={key}>
                                {label}
                            </option>
                        ))}
                    </select>
                </label>
                <label className="flex flex-col gap-1 text-sm font-semibold">
                    Marché
                    <select name="marche" defaultValue={query.pointId} className={fieldClass}>
                        <option value="">Tous</option>
                        {pickupPoints.map((point) => (
                            <option key={point.id} value={point.id}>
                                {point.name}
                            </option>
                        ))}
                    </select>
                </label>
                <label className="flex flex-col gap-1 text-sm font-semibold">
                    Retrait du
                    <input type="date" name="du" defaultValue={query.from} className={fieldClass} />
                </label>
                <label className="flex flex-col gap-1 text-sm font-semibold">
                    au
                    <input type="date" name="au" defaultValue={query.to} className={fieldClass} />
                </label>
                <button type="submit" className={`${smallButton} bg-primary text-neutral-dark hover:bg-primary-dark`}>
                    Filtrer
                </button>
            </form>

            {orders === null ? (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-800">
                    Impossible de lire les commandes : la base de données n&apos;a pas répondu.
                </p>
            ) : orders.length === 0 ? (
                <p className="text-text-muted">Aucune commande pour ces critères.</p>
            ) : (
                <>
                    <p className="mb-6 text-text-muted">
                        {orders.length} commande{orders.length > 1 ? "s" : ""} ·{" "}
                        {formatPrice(orders.reduce((sum, order) => sum + amountDue(order), 0))}
                    </p>
                    {groupByDate(orders).map((group) => (
                        <section key={group.date} className="mb-10" aria-labelledby={`jour-${group.date}`}>
                            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                                <h2 id={`jour-${group.date}`} className="text-xl font-bold first-letter:uppercase">
                                    {formatPickupDate(group.date)}
                                </h2>
                                <Link
                                    href={`/admin/preparation?date=${group.date}`}
                                    className="text-sm font-semibold text-primary-ink underline"
                                >
                                    Fiche de préparation
                                </Link>
                            </div>
                            <ul className="flex flex-col gap-4">
                                {group.orders.map((order) => (
                                    <li key={order.id}>
                                        <OrderCard order={order} back={back} previousPickups={previousPickups(order)} />
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ))}
                </>
            )}
        </>
    );
}

function OrderCard({ order, back, previousPickups }: { order: StoredOrder; back: string; previousPickups: number }) {
    const { customer } = order;
    return (
        <article aria-label={`Commande ${order.reference}`} className="rounded-xl border border-border-light bg-white p-4">
            <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
                <strong>{formatSlot(order.pickup.slot)}</strong>
                <span className="text-text-muted">{order.pickup.point.name}</span>
                <span className="font-mono text-sm text-text-muted">{order.reference}</span>
                <StatusBadge status={order.status} />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
                <div className="text-sm">
                    <p className="font-semibold">{customer.name}</p>
                    <LoyaltyBadge count={previousPickups} className="my-1" />
                    <p>
                        <a href={`tel:${customer.phone.replace(/[^\d+]/g, "")}`} className="underline">
                            {customer.phone}
                        </a>
                    </p>
                    <p>
                        <a href={`mailto:${customer.email}`} className="break-all underline">
                            {customer.email}
                        </a>
                    </p>
                    {customer.note ? <p className="mt-2 italic text-text-muted">« {customer.note} »</p> : null}
                </div>
                <div className="text-sm">
                    <ul>
                        {order.lines.map((line) => (
                            <li key={line.slug} className="flex justify-between gap-4">
                                <span>
                                    {line.quantity} × {line.name} ({line.weight})
                                </span>
                                <span>{formatPrice(line.total)}</span>
                            </li>
                        ))}
                    </ul>
                    <p className="mt-1 flex justify-between gap-4 border-t border-border-light pt-1 font-bold">
                        <span>Total</span>
                        <span>{formatPrice(order.total)}</span>
                    </p>
                    {order.discountPercent > 0 ? (
                        <>
                            <p className="flex justify-between gap-4 text-text-muted">
                                <span>Remise {order.discountPercent} %</span>
                                <span>− {formatPrice(order.total - amountDue(order))}</span>
                            </p>
                            <p className="flex justify-between gap-4 font-bold">
                                <span>À encaisser</span>
                                <span>{formatPrice(amountDue(order))}</span>
                            </p>
                        </>
                    ) : null}
                </div>
            </div>

            <OrderActions order={order} back={back} />
        </article>
    );
}

function StatusButton({ order, back, status, label, primary = false }: {
    order: StoredOrder;
    back: string;
    status: "confirmee" | "retiree" | "non_retiree";
    label: string;
    primary?: boolean;
}) {
    return (
        <form action={updatePickupStatus}>
            <input type="hidden" name="id" value={order.id} />
            <input type="hidden" name="status" value={status} />
            <input type="hidden" name="back" value={back} />
            <button
                type="submit"
                aria-label={`${label} : commande ${order.reference}`}
                className={`${smallButton} ${
                    primary
                        ? "bg-accent text-white hover:bg-accent/90"
                        : "border-2 border-border-light hover:border-primary"
                }`}
            >
                {label}
            </button>
        </form>
    );
}

/** Remise en % : le montant à encaisser est recalculé (fiche de préparation et tickets compris). */
function DiscountForm({ order, back }: { order: StoredOrder; back: string }) {
    return (
        <details>
            <summary className={`${smallButton} cursor-pointer list-none border-2 border-border-light hover:border-primary [&::-webkit-details-marker]:hidden`}>
                {order.discountPercent > 0 ? `Remise ${order.discountPercent} %…` : "Remise…"}
            </summary>
            <form action={setOrderDiscount} className="mt-2 flex flex-wrap items-end gap-2 rounded-lg border border-border-light p-3 text-sm">
                <input type="hidden" name="id" value={order.id} />
                <input type="hidden" name="back" value={back} />
                <label className="flex flex-col gap-1 font-semibold">
                    Remise (%)
                    <input
                        type="number"
                        name="percent"
                        min={0}
                        max={100}
                        step={1}
                        inputMode="numeric"
                        defaultValue={order.discountPercent || ""}
                        aria-label={`Remise en pourcentage : commande ${order.reference}`}
                        className={`${fieldClass} w-24 text-right`}
                    />
                </label>
                <button type="submit" className={`${smallButton} bg-primary text-neutral-dark hover:bg-primary-dark`}>
                    Appliquer
                </button>
                <span className="text-text-muted">0 ou vide : pas de remise.</span>
            </form>
        </details>
    );
}

function OrderActions({ order, back }: { order: StoredOrder; back: string }) {
    const cancellable = order.status === "confirmee" || order.status === "en_attente";
    if (!cancellable && order.status !== "retiree" && order.status !== "non_retiree") return null;

    return (
        <div className="mt-4 flex flex-wrap items-start gap-2 border-t border-border-light pt-4">
            {order.status === "retiree" ? (
                <ReviewRequestButton orderId={order.id} reference={order.reference} requested={order.reviewRequestedAt !== null} />
            ) : null}
            {order.status === "confirmee" ? (
                <>
                    <StatusButton order={order} back={back} status="retiree" label="Retirée" primary />
                    <StatusButton order={order} back={back} status="non_retiree" label="Non retirée" />
                </>
            ) : null}
            {order.status === "retiree" || order.status === "non_retiree" ? (
                <StatusButton order={order} back={back} status="confirmee" label="Remettre « à retirer »" />
            ) : null}
            {order.status === "confirmee" || order.status === "retiree" ? <DiscountForm order={order} back={back} /> : null}
            {cancellable ? (
                <details className="group">
                    <summary
                        className={`${smallButton} cursor-pointer list-none text-red-800 hover:bg-red-50 [&::-webkit-details-marker]:hidden`}
                    >
                        Annuler…
                    </summary>
                    <form action={cancelOrder} className="mt-2 flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm">
                        <input type="hidden" name="id" value={order.id} />
                        <input type="hidden" name="back" value={back} />
                        <p>
                            {order.status === "confirmee"
                                ? "Les pots de cette commande reviendront dans le stock."
                                : "Le client ne pourra plus confirmer cette commande."}
                        </p>
                        <label className="flex items-center gap-2">
                            <input type="checkbox" name="notify" value="1" defaultChecked={order.status === "confirmee"} />
                            Prévenir le client par e-mail
                        </label>
                        <button
                            type="submit"
                            aria-label={`Confirmer l'annulation de la commande ${order.reference}`}
                            className={`${smallButton} self-start bg-red-700 text-white hover:bg-red-800`}
                        >
                            Confirmer l&apos;annulation
                        </button>
                    </form>
                </details>
            ) : null}
        </div>
    );
}
