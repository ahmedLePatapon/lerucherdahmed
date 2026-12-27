import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LoyaltyBadge } from "@/components/admin/LoyaltyBadge";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { requireAdmin } from "@/lib/admin/auth";
import { customerId, summarizeCustomers } from "@/lib/admin/customers";
import { formatPickupDate } from "@/lib/data/pickup";
import { getOrderStore } from "@/lib/orderStore";
import type { StoredOrder } from "@/lib/orderStore/types";
import { amountDue, formatPrice } from "@/lib/orders";

export const metadata: Metadata = { title: "Fiche client" };
export const dynamic = "force-dynamic";

/** Toutes les commandes d'un client (reconnu à son e-mail), de la plus récente à la plus ancienne. */
export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
    await requireAdmin();
    const { id } = await params;
    if (!/^[0-9a-f]{16}$/.test(id)) notFound();

    let orders: StoredOrder[] | null = null;
    try {
        const all = (await getOrderStore()?.listOrders({ statuses: ["confirmee", "retiree", "non_retiree", "annulee"] })) ?? [];
        orders = all
            .filter((order) => order.customer.email && customerId(order.customer.email) === id)
            .sort((a, b) => b.pickup.date.localeCompare(a.pickup.date));
    } catch (error) {
        console.error("[admin] fiche client", error);
    }
    if (orders !== null && orders.length === 0) notFound();

    const summary = orders ? summarizeCustomers(orders)[0] : undefined;
    const latest = orders?.[0];

    return (
        <>
            <Link href="/admin/clients" className="text-sm font-semibold underline">
                ← Tous les clients
            </Link>
            {orders === null || !latest ? (
                <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-800">
                    Impossible de lire les commandes : la base de données n&apos;a pas répondu.
                </p>
            ) : (
                <>
                    <h1 className="mt-2 text-3xl font-extrabold">{latest.customer.name}</h1>
                    <p className="mb-2 text-text-muted">
                        <a href={`tel:${latest.customer.phone.replace(/[^\d+]/g, "")}`} className="underline">
                            {latest.customer.phone}
                        </a>{" "}
                        ·{" "}
                        <a href={`mailto:${latest.customer.email}`} className="break-all underline">
                            {latest.customer.email}
                        </a>
                    </p>
                    <LoyaltyBadge count={summary?.pickups ?? 0} />
                    <p className="mt-3 mb-8 text-sm text-text-muted">
                        {summary?.pickups ?? 0} commande{(summary?.pickups ?? 0) > 1 ? "s" : ""} retirée
                        {(summary?.pickups ?? 0) > 1 ? "s" : ""} · {summary?.jars ?? 0} pot{(summary?.jars ?? 0) > 1 ? "s" : ""} ·{" "}
                        {formatPrice(summary?.spent ?? 0)} encaissés · pas venu {summary?.noShows ?? 0} fois
                    </p>

                    <h2 className="mb-3 text-xl font-bold">Ses commandes</h2>
                    <ul className="flex flex-col gap-3">
                        {orders.map((order) => (
                            <li key={order.id}>
                                <article
                                    aria-label={`Commande ${order.reference}`}
                                    className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-border-light bg-white p-4"
                                >
                                    <div>
                                        <p className="font-bold first-letter:uppercase">{formatPickupDate(order.pickup.date)}</p>
                                        <p className="text-sm text-text-muted">
                                            {order.pickup.point.name} · <span className="font-mono">{order.reference}</span>
                                        </p>
                                        <ul className="mt-2 text-sm">
                                            {order.lines.map((line) => (
                                                <li key={line.slug}>
                                                    {line.quantity} × {line.name} ({line.weight})
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                    <div className="text-right">
                                        <StatusBadge status={order.status} />
                                        <p className="mt-2 text-lg font-extrabold">{formatPrice(amountDue(order))}</p>
                                        {order.discountPercent > 0 ? (
                                            <p className="text-xs text-text-muted">remise {order.discountPercent} %</p>
                                        ) : null}
                                    </div>
                                </article>
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </>
    );
}
