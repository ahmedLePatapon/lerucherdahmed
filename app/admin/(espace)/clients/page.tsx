import type { Metadata } from "next";
import Link from "next/link";
import { LoyaltyBadge } from "@/components/admin/LoyaltyBadge";
import { requireAdmin } from "@/lib/admin/auth";
import { summarizeCustomers, type CustomerSummary } from "@/lib/admin/customers";
import { matchesSearch } from "@/lib/admin/preparation";
import { formatPickupDate } from "@/lib/data/pickup";
import { getOrderStore } from "@/lib/orderStore";
import { formatPrice } from "@/lib/orders";
import { parisToday, subtractYears } from "@/lib/parisTime";

export const metadata: Metadata = { title: "Clients" };
export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const PERIODS = {
    "12-mois": "12 derniers mois",
    annee: "Cette année",
    tout: "Depuis le début",
} as const;
type Period = keyof typeof PERIODS;

function periodStart(period: Period, today: string): string | undefined {
    if (period === "12-mois") return subtractYears(today, 1);
    if (period === "annee") return `${today.slice(0, 4)}-01-01`;
    return undefined;
}

const fieldClass =
    "h-10 rounded-lg border border-border-light bg-white px-3 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary";

/** Les clients, du plus fidèle au moins fidèle : de quoi offrir un pot ou une remise aux habitués. */
export default async function CustomersPage({ searchParams }: { searchParams: SearchParams }) {
    await requireAdmin();
    const params = await searchParams;
    const period: Period = typeof params.periode === "string" && params.periode in PERIODS ? (params.periode as Period) : "12-mois";
    const query = typeof params.q === "string" ? params.q.slice(0, 100) : "";
    const today = parisToday();

    let customers: CustomerSummary[] | null = null;
    try {
        const orders =
            (await getOrderStore()?.listOrders({ from: periodStart(period, today), to: today, statuses: ["retiree", "non_retiree"] })) ?? [];
        customers = summarizeCustomers(orders).filter((customer) =>
            matchesSearch({ name: customer.name, reference: customer.email, phone: customer.phone }, query)
        );
    } catch (error) {
        console.error("[admin] liste des clients", error);
    }

    return (
        <>
            <h1 className="mb-2 text-3xl font-extrabold">Clients</h1>
            <p className="mb-6 max-w-2xl text-text-muted">
                Les clients sont classés par nombre de commandes retirées : de quoi repérer les habitués pour leur offrir un pot ou une
                remise. Un client est reconnu à son adresse e-mail.
            </p>

            <form method="get" className="mb-8 flex flex-wrap items-end gap-4 rounded-xl border border-border-light bg-white p-4">
                <label className="flex flex-col gap-1 text-sm font-semibold">
                    Période
                    <select name="periode" defaultValue={period} className={fieldClass}>
                        {Object.entries(PERIODS).map(([value, label]) => (
                            <option key={value} value={value}>
                                {label}
                            </option>
                        ))}
                    </select>
                </label>
                <label className="flex flex-col gap-1 text-sm font-semibold">
                    Chercher un client
                    <input type="search" name="q" defaultValue={query} placeholder="Nom, e-mail ou téléphone" className={fieldClass} />
                </label>
                <button type="submit" className="h-10 rounded-lg bg-primary px-4 text-sm font-bold text-neutral-dark hover:bg-primary-dark">
                    Afficher
                </button>
            </form>

            {customers === null ? (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-800">
                    Impossible de lire les commandes : la base de données n&apos;a pas répondu.
                </p>
            ) : customers.length === 0 ? (
                <p className="text-text-muted">Aucun client pour ces critères.</p>
            ) : (
                <ol className="flex flex-col gap-3">
                    {customers.map((customer) => (
                        <li key={customer.id}>
                            <article
                                aria-label={`Client ${customer.name}`}
                                className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border border-border-light bg-white p-4"
                            >
                                <div className="min-w-48 flex-1">
                                    <p className="text-lg font-bold">{customer.name}</p>
                                    <p className="text-sm break-all text-text-muted">
                                        {customer.phone} · {customer.email}
                                    </p>
                                    <LoyaltyBadge count={customer.pickups} className="mt-1" />
                                </div>
                                <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-4">
                                    <div>
                                        <dt className="text-text-muted">Retirées</dt>
                                        <dd className="text-lg font-extrabold">{customer.pickups}</dd>
                                    </div>
                                    <div>
                                        <dt className="text-text-muted">Pots</dt>
                                        <dd className="text-lg font-extrabold">{customer.jars}</dd>
                                    </div>
                                    <div>
                                        <dt className="text-text-muted">Encaissé</dt>
                                        <dd className="text-lg font-extrabold">{formatPrice(customer.spent)}</dd>
                                    </div>
                                    <div>
                                        <dt className="text-text-muted">Pas venu</dt>
                                        <dd className="text-lg font-extrabold">{customer.noShows}</dd>
                                    </div>
                                </dl>
                                <div className="text-sm">
                                    {customer.lastPickup ? (
                                        <p className="text-text-muted">Dernier retrait : {formatPickupDate(customer.lastPickup)}</p>
                                    ) : null}
                                    <Link href={`/admin/clients/${customer.id}`} className="font-semibold text-primary-ink underline">
                                        Voir ses commandes
                                        <span className="sr-only"> : {customer.name}</span>
                                    </Link>
                                </div>
                            </article>
                        </li>
                    ))}
                </ol>
            )}
        </>
    );
}
