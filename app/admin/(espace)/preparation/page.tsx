import type { Metadata } from "next";
import { Ticket } from "lucide-react";
import Link from "next/link";
import { PreparationBoard } from "@/components/admin/PreparationBoard";
import { PrintButton } from "@/components/admin/PrintButton";
import { requireAdmin } from "@/lib/admin/auth";
import { previousPickupsCounter } from "@/lib/admin/customers";
import { isIsoDate, preparationSheet } from "@/lib/admin/orders";
import { dayLabel, toPreparationView, type PrepMarket } from "@/lib/admin/preparation";
import { BOOKED_STATUSES } from "@/lib/availability";
import { formatPickupDate } from "@/lib/data/pickup";
import { getOrderStore, loadPickupPoints } from "@/lib/orderStore";
import { parisToday } from "@/lib/parisTime";

export const metadata: Metadata = { title: "Préparation" };
export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function PreparationPage({ searchParams }: { searchParams: SearchParams }) {
    await requireAdmin();
    const params = await searchParams;
    const today = parisToday();
    const store = getOrderStore();

    let upcoming: string[] = [];
    let markets: PrepMarket[] | null = null;
    let date = isIsoDate(params.date) ? params.date : "";
    try {
        // Les prochaines dates avec des commandes à retirer ; par défaut, la première.
        const toPickUp = (await store?.listOrders({ from: today, statuses: ["confirmee"] })) ?? [];
        upcoming = [...new Set(toPickUp.map((order) => order.pickup.date))].slice(0, 8);
        date ||= upcoming[0] ?? today;
        const pointIds = (await loadPickupPoints()).map((point) => point.id);
        const orders = (await store?.listOrders({ from: date, to: date, statuses: BOOKED_STATUSES })) ?? [];
        const retired = (await store?.listOrders({ statuses: ["retiree"] })) ?? [];
        markets = toPreparationView(preparationSheet(orders, pointIds), previousPickupsCounter(retired));
    } catch (error) {
        console.error("[admin] fiche de préparation", error);
        date ||= today;
    }
    // La date affichée reste proposée, même sans commande à retirer.
    const days = upcoming.includes(date) ? upcoming : [date, ...upcoming].sort();

    return (
        <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
                <nav aria-label="Jour de retrait" className="flex flex-wrap gap-2">
                    {days.map((day) => (
                        <Link
                            key={day}
                            href={`/admin/preparation?date=${day}`}
                            aria-current={day === date ? "page" : undefined}
                            className="inline-flex h-10 items-center rounded-full border-2 border-border-light bg-white px-4 text-sm font-semibold aria-[current=page]:border-primary aria-[current=page]:bg-primary aria-[current=page]:text-neutral-dark"
                        >
                            {dayLabel(day, today)}
                        </Link>
                    ))}
                </nav>
                <div className="flex items-center gap-3">
                    <details className="relative">
                        <summary className="cursor-pointer text-sm font-semibold underline">Autre date</summary>
                        <form method="get" className="absolute right-0 z-20 mt-2 flex gap-2 rounded-lg border border-border-light bg-white p-3 shadow-lg">
                            <label className="sr-only" htmlFor="autre-date">
                                Date du retrait
                            </label>
                            <input
                                id="autre-date"
                                type="date"
                                name="date"
                                defaultValue={date}
                                className="h-10 rounded-lg border border-border-light bg-white px-3 text-sm"
                            />
                            <button type="submit" className="h-10 rounded-lg bg-primary px-4 text-sm font-bold text-neutral-dark">
                                Afficher
                            </button>
                        </form>
                    </details>
                    {/* Sur le téléphone, au marché, l'impression n'a pas d'intérêt. */}
                    <div className="hidden items-center gap-2 md:flex">
                        <PrintButton label="Imprimer la fiche" />
                        <Link
                            href={`/admin/preparation/tickets?date=${date}`}
                            className="inline-flex h-10 items-center gap-2 rounded-lg border-2 border-border-light bg-white px-4 text-sm font-bold hover:border-primary"
                        >
                            <Ticket className="h-4 w-4" aria-hidden="true" />
                            Tickets à mettre dans les sacs
                        </Link>
                    </div>
                </div>
            </div>

            <h1 className="mb-4 text-3xl font-extrabold print:text-2xl">Préparation du {formatPickupDate(date)}</h1>

            {markets === null ? (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-800">
                    Impossible de lire les commandes : la base de données n&apos;a pas répondu.
                </p>
            ) : markets.length === 0 ? (
                <p className="text-text-muted">Aucune commande confirmée pour cette date.</p>
            ) : (
                <PreparationBoard date={date} markets={markets} />
            )}
        </>
    );
}
