import type { Metadata } from "next";
import Link from "next/link";
import { PrintButton } from "@/components/admin/PrintButton";
import { requireAdmin } from "@/lib/admin/auth";
import { isIsoDate, preparationSheet } from "@/lib/admin/orders";
import { toPreparationView, type PrepMarket } from "@/lib/admin/preparation";
import { formatPickupDate } from "@/lib/data/pickup";
import { getOrderStore, loadPickupPoints } from "@/lib/orderStore";
import { formatPrice } from "@/lib/orders";
import { parisToday } from "@/lib/parisTime";

export const metadata: Metadata = { title: "Tickets de commande" };
export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Un ticket par commande à retirer, à imprimer puis à glisser dans le sac. */
export default async function TicketsPage({ searchParams }: { searchParams: SearchParams }) {
    await requireAdmin();
    const params = await searchParams;
    const date = isIsoDate(params.date) ? params.date : parisToday();

    let markets: PrepMarket[] | null = null;
    try {
        const pointIds = (await loadPickupPoints()).map((point) => point.id);
        // Seulement les commandes encore à retirer : les sacs à préparer.
        const orders = (await getOrderStore()?.listOrders({ from: date, to: date, statuses: ["confirmee"] })) ?? [];
        markets = toPreparationView(preparationSheet(orders, pointIds));
    } catch (error) {
        console.error("[admin] tickets de commande", error);
    }
    const count = markets?.reduce((sum, market) => sum + market.slots.reduce((n, slot) => n + slot.orders.length, 0), 0) ?? 0;

    return (
        <>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
                <div>
                    <Link href={`/admin/preparation?date=${date}`} className="text-sm font-semibold underline">
                        ← Retour à la préparation
                    </Link>
                    <h1 className="mt-2 text-3xl font-extrabold">Tickets du {formatPickupDate(date)}</h1>
                    <p className="text-text-muted">
                        {count} ticket{count > 1 ? "s" : ""} à découper et à glisser dans les sacs. Une page par marché.
                    </p>
                </div>
                {count > 0 ? <PrintButton label="Imprimer les tickets" /> : null}
            </div>

            {markets === null ? (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-800">
                    Impossible de lire les commandes : la base de données n&apos;a pas répondu.
                </p>
            ) : count === 0 ? (
                <p className="text-text-muted">Aucune commande à retirer pour cette date.</p>
            ) : (
                markets.map((market, index) => (
                    <section
                        key={market.id}
                        aria-labelledby={`tickets-${market.id}`}
                        className={index > 0 ? "mt-10 print:mt-0 print:break-before-page" : undefined}
                    >
                        <h2 id={`tickets-${market.id}`} className="mb-3 text-xl font-bold print:hidden">
                            {market.name}
                        </h2>
                        <ul className="grid gap-4 sm:grid-cols-2 print:grid-cols-2 print:gap-0">
                            {market.slots.flatMap((slot) =>
                                slot.orders.map((order) => (
                                    <li key={order.id} className="break-inside-avoid">
                                        <article
                                            aria-label={`Ticket de ${order.name}`}
                                            className="h-full rounded-lg border-2 border-dashed border-gray-400 bg-white p-4 print:rounded-none print:border print:p-5"
                                        >
                                            <div className="flex items-start justify-between gap-3">
                                                <p className="text-2xl leading-tight font-extrabold">{order.name}</p>
                                                <p className="shrink-0 font-mono text-sm">{order.reference}</p>
                                            </div>
                                            <p className="mt-1 text-sm">
                                                {formatPickupDate(date)} · {slot.label}
                                                <br />
                                                {market.name}
                                            </p>
                                            <ul className="my-3 space-y-1 border-t border-gray-300 pt-3">
                                                {order.lines.map((line) => (
                                                    <li key={line.slug} className="flex gap-2">
                                                        <span aria-hidden="true" className="mt-1 inline-block h-4 w-4 shrink-0 border border-gray-500" />
                                                        <span>
                                                            <strong>{line.quantity} ×</strong> {line.name} ({line.weight})
                                                        </span>
                                                    </li>
                                                ))}
                                            </ul>
                                            {order.note ? <p className="mb-3 text-sm italic">Note : {order.note}</p> : null}
                                            <p className="border-t border-gray-300 pt-2 text-right">
                                                À régler : <strong className="text-lg">{formatPrice(order.total)}</strong>
                                            </p>
                                        </article>
                                    </li>
                                ))
                            )}
                        </ul>
                    </section>
                ))
            )}
        </>
    );
}
