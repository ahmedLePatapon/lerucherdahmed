import type { Metadata } from "next";
import Link from "next/link";
import { ClosureForm } from "@/components/admin/ClosureForm";
import { Notice } from "@/components/admin/Notice";
import { requireAdmin } from "@/lib/admin/auth";
import { MAX_SLOT_CAPACITY } from "@/lib/admin/forms";
import { parisToday } from "@/lib/parisTime";
import { availabilityWindow } from "@/lib/availability";
import {
    formatPickupDate,
    formatSchedule,
    pickupSettings,
    upcomingPickupDates,
    type StoredPickupPoint,
} from "@/lib/data/pickup";
import { getOrderStore } from "@/lib/orderStore";
import type { Closure } from "@/lib/orderStore/types";
import { removeClosure, updateSlotCapacity } from "../actions";

export const metadata: Metadata = { title: "Marchés" };
export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Dates proposées à la fermeture : les six prochains mois de marché. */
const CLOSABLE_WEEKS = 26;

export default async function MarketsPage({ searchParams }: { searchParams: SearchParams }) {
    await requireAdmin();
    const params = await searchParams;
    const store = getOrderStore();

    let data: { points: StoredPickupPoint[]; closures: Closure[]; capacity: Record<string, number> } | null = null;
    try {
        if (store) {
            const [points, closures, availability] = await Promise.all([
                store.listPickupPoints(),
                store.listClosures(parisToday()),
                store.getAvailability(availabilityWindow()),
            ]);
            data = { points, closures, capacity: availability.capacity };
        }
    } catch (error) {
        console.error("[admin] lecture des marchés", error);
    }

    return (
        <>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-4">
                <h1 className="text-3xl font-extrabold">Marchés</h1>
                <Link
                    href="/admin/marches/nouveau"
                    className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-bold text-neutral-dark hover:bg-primary-dark"
                >
                    Ajouter un marché
                </Link>
            </div>
            <p className="mb-6 max-w-2xl text-text-muted">
                Les marchés où les clients retirent leurs commandes. Un marché masqué n&apos;est plus proposé à la
                commande ; ses commandes déjà passées restent.
            </p>
            <Notice code={params.notice} />

            {data === null ? (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-800">
                    Impossible de lire les réglages : la base de données n&apos;a pas répondu.
                </p>
            ) : data.points.length === 0 ? (
                <p className="text-text-muted">Aucun marché pour le moment : ajoutez-en un pour ouvrir les commandes.</p>
            ) : (
                data.points.map((point) => {
                    const closures = data.closures.filter((closure) => closure.pointId === point.id);
                    const closed = new Set(closures.map((closure) => closure.date));
                    const closable = upcomingPickupDates(point, new Date(), {
                        minNoticeHours: 0,
                        weeksAhead: CLOSABLE_WEEKS,
                        closedDates: [],
                    }).filter((date) => !closed.has(date));

                    return (
                        <section
                            key={point.id}
                            aria-labelledby={`marche-${point.id}`}
                            className="mb-8 rounded-xl border border-border-light bg-white p-6"
                        >
                            <div className="flex flex-wrap items-center gap-3">
                                <h2 id={`marche-${point.id}`} className="text-2xl font-bold">
                                    {point.name}
                                </h2>
                                {point.visible ? null : (
                                    <span className="rounded-full bg-gray-200 px-3 py-1 text-xs font-semibold">Masqué</span>
                                )}
                                <Link
                                    href={`/admin/marches/${point.id}`}
                                    aria-label={`Modifier : ${point.name}`}
                                    className="ml-auto inline-flex h-10 items-center rounded-lg border-2 border-border-light px-4 text-sm font-bold hover:border-primary"
                                >
                                    Modifier
                                </Link>
                            </div>
                            <p className="mb-6 text-text-muted">
                                {point.address} · <span className="first-letter:uppercase">{formatSchedule(point)}</span>
                            </p>

                            <h3 className="mb-2 text-lg font-bold">Commandes par créneau</h3>
                            <form action={updateSlotCapacity} className="mb-8 flex flex-wrap items-end gap-3">
                                <input type="hidden" name="pointId" value={point.id} />
                                <label className="flex flex-col gap-1 text-sm font-semibold">
                                    Maximum par créneau de {point.slotMinutes} min
                                    <input
                                        type="number"
                                        name="capacity"
                                        min={0}
                                        max={MAX_SLOT_CAPACITY}
                                        step={1}
                                        inputMode="numeric"
                                        defaultValue={data.capacity[point.id] ?? ""}
                                        placeholder={`${pickupSettings.maxOrdersPerSlot} (par défaut)`}
                                        aria-label={`Commandes maximum par créneau : ${point.name}`}
                                        className="h-10 w-40 rounded-lg border border-border-light px-3 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                                    />
                                </label>
                                <button
                                    type="submit"
                                    aria-label={`Enregistrer la capacité : ${point.name}`}
                                    className="h-10 rounded-lg bg-primary px-4 text-sm font-bold text-neutral-dark hover:bg-primary-dark"
                                >
                                    Enregistrer
                                </button>
                            </form>

                            <h3 className="mb-2 text-lg font-bold">Dates fermées</h3>
                            {closures.length === 0 ? (
                                <p className="mb-4 text-sm text-text-muted">Aucune date fermée.</p>
                            ) : (
                                <ul className="mb-4 flex flex-col gap-2">
                                    {closures.map((closure) => (
                                        <li key={closure.date} className="flex flex-wrap items-center gap-3 text-sm">
                                            <span className="font-semibold first-letter:uppercase">{formatPickupDate(closure.date)}</span>
                                            {closure.reason ? <span className="text-text-muted">{closure.reason}</span> : null}
                                            <form action={removeClosure}>
                                                <input type="hidden" name="pointId" value={point.id} />
                                                <input type="hidden" name="date" value={closure.date} />
                                                <button
                                                    type="submit"
                                                    aria-label={`Rouvrir le ${formatPickupDate(closure.date)} : ${point.name}`}
                                                    className="h-9 rounded-lg border-2 border-border-light px-3 font-bold hover:border-primary"
                                                >
                                                    Rouvrir
                                                </button>
                                            </form>
                                        </li>
                                    ))}
                                </ul>
                            )}
                            <ClosureForm pointId={point.id} pointName={point.name} dates={closable} />
                        </section>
                    );
                })
            )}
        </>
    );
}
