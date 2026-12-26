import type { Metadata } from "next";
import Link from "next/link";
import { PrintButton } from "@/components/admin/PrintButton";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { requireAdmin } from "@/lib/admin/auth";
import { isIsoDate, orderContents, preparationSheet } from "@/lib/admin/orders";
import { parisToday } from "@/lib/parisTime";
import { BOOKED_STATUSES } from "@/lib/availability";
import { formatPickupDate, formatSlot } from "@/lib/data/pickup";
import { getOrderStore, loadPickupPoints } from "@/lib/orderStore";
import { formatPrice } from "@/lib/orders";

export const metadata: Metadata = { title: "Préparation" };
export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function PreparationPage({ searchParams }: { searchParams: SearchParams }) {
    await requireAdmin();
    const params = await searchParams;
    const today = parisToday();
    const store = getOrderStore();

    let upcoming: string[] = [];
    let sheet: ReturnType<typeof preparationSheet> | null = null;
    let date = isIsoDate(params.date) ? params.date : "";
    try {
        // Les prochaines dates avec des commandes à retirer ; par défaut, la première.
        const toPickUp = (await store?.listOrders({ from: today, statuses: ["confirmee"] })) ?? [];
        upcoming = [...new Set(toPickUp.map((order) => order.pickup.date))].slice(0, 8);
        date ||= upcoming[0] ?? today;
        const pointIds = (await loadPickupPoints()).map((point) => point.id);
        sheet = preparationSheet((await store?.listOrders({ from: date, to: date, statuses: BOOKED_STATUSES })) ?? [], pointIds);
    } catch (error) {
        console.error("[admin] fiche de préparation", error);
        date ||= today;
    }

    return (
        <>
            <div className="mb-6 flex flex-wrap items-end gap-4 print:hidden">
                <form method="get" className="flex flex-wrap items-end gap-3">
                    <label className="flex flex-col gap-1 text-sm font-semibold">
                        Date du retrait
                        <input
                            type="date"
                            name="date"
                            defaultValue={date}
                            className="h-10 rounded-lg border border-border-light bg-white px-3 text-sm"
                        />
                    </label>
                    <button type="submit" className="h-10 rounded-lg border-2 border-border-light px-4 text-sm font-bold hover:border-primary">
                        Afficher
                    </button>
                </form>
                <PrintButton />
                {upcoming.length > 0 ? (
                    <nav aria-label="Prochaines dates avec des commandes" className="flex flex-wrap gap-2 text-sm">
                        {upcoming.map((day) => (
                            <Link
                                key={day}
                                href={`/admin/preparation?date=${day}`}
                                aria-current={day === date ? "page" : undefined}
                                className="rounded-full border border-border-light bg-white px-3 py-1 aria-[current=page]:border-primary aria-[current=page]:font-bold"
                            >
                                {formatPickupDate(day).replace(/ \d{4}$/, "")}
                            </Link>
                        ))}
                    </nav>
                ) : null}
            </div>

            <h1 className="mb-6 text-3xl font-extrabold print:mb-4 print:text-2xl">
                Préparation du {formatPickupDate(date)}
            </h1>

            {sheet === null ? (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-800">
                    Impossible de lire les commandes : la base de données n&apos;a pas répondu.
                </p>
            ) : sheet.length === 0 ? (
                <p className="text-text-muted">Aucune commande confirmée pour cette date.</p>
            ) : (
                sheet.map((market) => (
                    <section
                        key={market.point.id}
                        aria-labelledby={`marche-${market.point.id}`}
                        className="mb-10 rounded-xl border border-border-light bg-white p-6 print:break-after-page print:border-0 print:p-0"
                    >
                        <h2 id={`marche-${market.point.id}`} className="text-2xl font-bold">
                            {market.point.name}
                        </h2>
                        <p className="mb-6 text-text-muted">
                            {market.slots.reduce((sum, slot) => sum + slot.orders.length, 0)} commandes · {market.jars} pots ·{" "}
                            {formatPrice(market.amount)} à encaisser
                        </p>

                        <h3 className="mb-2 text-lg font-bold">À préparer</h3>
                        <table className="mb-8 w-full max-w-xl text-left text-sm">
                            <thead>
                                <tr className="border-b border-border-light">
                                    <th scope="col" className="py-2 pr-4">Miel</th>
                                    <th scope="col" className="py-2 pr-4">Format</th>
                                    <th scope="col" className="py-2 text-right">Pots</th>
                                </tr>
                            </thead>
                            <tbody>
                                {market.totals.map((total) => (
                                    <tr key={total.slug} className="border-b border-border-light">
                                        <td className="py-2 pr-4">{total.name}</td>
                                        <td className="py-2 pr-4">{total.weight}</td>
                                        <td className="py-2 text-right text-base font-bold">{total.quantity}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>

                        <h3 className="mb-2 text-lg font-bold">Par créneau</h3>
                        {market.slots.map(({ slot, orders }) => (
                            <div key={slot} className="mb-6 break-inside-avoid">
                                <h4 className="mb-1 font-bold">{formatSlot(slot)}</h4>
                                <table className="w-full text-left text-sm">
                                    <thead className="sr-only">
                                        <tr>
                                            <th scope="col">Retirée</th>
                                            <th scope="col">Client</th>
                                            <th scope="col">Commande</th>
                                            <th scope="col">À payer</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {orders.map((order) => (
                                            <tr key={order.id} className="border-b border-border-light align-top">
                                                <td className="w-8 py-2">
                                                    <span aria-hidden="true" className="inline-block h-4 w-4 border-2 border-text-main" />
                                                </td>
                                                <td className="py-2 pr-4">
                                                    <span className="font-semibold">{order.customer.name}</span>
                                                    <br />
                                                    {order.customer.phone}
                                                    <br />
                                                    <span className="font-mono text-xs text-text-muted">{order.reference}</span>
                                                    {order.status !== "confirmee" ? (
                                                        <>
                                                            {" "}
                                                            <StatusBadge status={order.status} />
                                                        </>
                                                    ) : null}
                                                </td>
                                                <td className="py-2 pr-4">
                                                    {orderContents(order)}
                                                    {order.customer.note ? (
                                                        <span className="block italic text-text-muted">« {order.customer.note} »</span>
                                                    ) : null}
                                                </td>
                                                <td className="py-2 text-right font-bold">{formatPrice(order.total)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ))}
                    </section>
                ))
            )}
        </>
    );
}
