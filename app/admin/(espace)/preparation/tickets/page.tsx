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

/** Cellule du tableau : traits pleins, le long desquels on découpe. */
const cell = "border border-gray-500 px-3 py-3 print:py-4";

/** Une ligne de tableau par commande à retirer : on l'imprime, on la découpe et on la glisse dans le sac. */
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
                        {count} ticket{count > 1 ? "s" : ""} à découper le long des traits : une ligne par sac. Une page par marché.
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
                        <h2 id={`tickets-${market.id}`} className="mb-3 text-xl font-bold print:mb-2 print:text-base">
                            {market.name} · {formatPickupDate(date)}
                        </h2>
                        {/* Une ligne par commande : on découpe le long des traits et chaque bande va dans son sac. */}
                        <table className="w-full border-collapse bg-white text-left">
                            <thead>
                                <tr className="text-sm">
                                    <th scope="col" className={cell}>
                                        Client
                                    </th>
                                    <th scope="col" className={cell}>
                                        Créneau
                                    </th>
                                    <th scope="col" className={cell}>
                                        Commande
                                    </th>
                                    <th scope="col" className={`${cell} text-right`}>
                                        À régler
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {market.slots.flatMap((slot) =>
                                    slot.orders.map((order) => (
                                        <tr key={order.id} className="break-inside-avoid align-top">
                                            <td className={cell}>
                                                <span className="block text-lg leading-tight font-extrabold">{order.name}</span>
                                                <span className="font-mono text-xs">{order.reference}</span>
                                            </td>
                                            <td className={`${cell} whitespace-nowrap`}>{slot.label}</td>
                                            <td className={cell}>
                                                <ul className="space-y-0.5">
                                                    {order.lines.map((line) => (
                                                        <li key={line.slug}>
                                                            <strong>{line.quantity} ×</strong> {line.name} ({line.weight})
                                                        </li>
                                                    ))}
                                                </ul>
                                                {order.note ? <p className="mt-1 text-sm italic">Note : {order.note}</p> : null}
                                            </td>
                                            <td className={`${cell} text-right text-lg font-bold whitespace-nowrap`}>{formatPrice(order.total)}</td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </section>
                ))
            )}
        </>
    );
}
