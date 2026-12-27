import type { Metadata } from "next";
import { Notice } from "@/components/admin/Notice";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { requireAdmin } from "@/lib/admin/auth";
import { formatPickupDate } from "@/lib/data/pickup";
import { getOrderStore } from "@/lib/orderStore";
import type { Withdrawal } from "@/lib/orderStore/types";
import { amountDue, formatPrice } from "@/lib/orders";
import { formatWithdrawalDate, refundDeadline, withdrawalDeadline, withdrawalTiming } from "@/lib/withdrawals";
import { setWithdrawalRefunded } from "../actions";

export const metadata: Metadata = { title: "Rétractations" };
export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Où en est la déclaration par rapport au délai de 14 jours, et ce qu'il y a à faire. */
function timingMessage(withdrawal: Withdrawal): { text: string; warn: boolean } {
    const { order } = withdrawal;
    switch (withdrawalTiming(withdrawal)) {
        case "unknown":
            return { text: "Référence inconnue : retrouvez la commande avec le client.", warn: true };
        case "before_pickup":
            return order?.status === "annulee"
                ? { text: "Commande annulée.", warn: false }
                : { text: "Commande non retirée : annulez-la dans l'onglet Commandes.", warn: true };
        case "in_time":
            return { text: `Dans le délai (jusqu'au ${formatPickupDate(withdrawalDeadline(order!.pickup.date))}).`, warn: false };
        case "late":
            return {
                text: `Hors délai (jusqu'au ${formatPickupDate(withdrawalDeadline(order!.pickup.date))}, un jour férié peut le prolonger).`,
                warn: true,
            };
    }
}

/** Les rétractations déclarées en ligne, à vérifier puis à rembourser. */
export default async function WithdrawalsPage({ searchParams }: { searchParams: SearchParams }) {
    await requireAdmin();
    const { notice } = await searchParams;

    let withdrawals: Withdrawal[] | null = null;
    try {
        withdrawals = (await getOrderStore()?.listWithdrawals()) ?? [];
    } catch (error) {
        console.error("[admin] liste des rétractations", error);
    }

    return (
        <>
            <h1 className="mb-2 text-3xl font-extrabold">Rétractations</h1>
            <p className="mb-6 max-w-2xl text-text-muted">
                Un client peut se rétracter jusqu&apos;à 14 jours après le retrait. Vous avez 14 jours pour le rembourser,
                et vous pouvez attendre d&apos;avoir récupéré les pots.
            </p>
            <Notice code={notice} />

            {withdrawals === null ? (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-800">
                    Impossible de lire les rétractations : la base de données n&apos;a pas répondu.
                </p>
            ) : withdrawals.length === 0 ? (
                <p className="text-text-muted">Aucune rétractation.</p>
            ) : (
                <ol className="flex flex-col gap-3">
                    {withdrawals.map((withdrawal) => (
                        <li key={withdrawal.id}>
                            <WithdrawalCard withdrawal={withdrawal} />
                        </li>
                    ))}
                </ol>
            )}
        </>
    );
}

function WithdrawalCard({ withdrawal }: { withdrawal: Withdrawal }) {
    const { order, refundedAt } = withdrawal;
    const timing = timingMessage(withdrawal);
    // Avant le retrait, rien n'a été payé : il n'y a rien à rembourser.
    const [todo, done] = withdrawalTiming(withdrawal) === "before_pickup" ? ["À traiter", "Traitée"] : ["À rembourser", "Remboursée"];
    const otherEmail = order && order.customer.email.toLowerCase() !== withdrawal.email.toLowerCase();

    return (
        <article aria-label={`Rétractation ${withdrawal.reference}`} className="rounded-xl border border-border-light bg-white p-4">
            <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
                <strong className="font-mono break-all">{withdrawal.reference}</strong>
                {order ? <StatusBadge status={order.status} /> : null}
                <span className="text-sm text-text-muted">Reçue le {formatWithdrawalDate(withdrawal.createdAt)}</span>
            </div>

            <div className="grid gap-4 md:grid-cols-2 text-sm">
                <div>
                    <p className="font-semibold">{withdrawal.name}</p>
                    <p>
                        <a href={`mailto:${withdrawal.email}`} className="break-all underline">
                            {withdrawal.email}
                        </a>
                    </p>
                    {order?.customer.phone ? <p>{order.customer.phone}</p> : null}
                    {otherEmail ? (
                        <p className="mt-1 font-semibold text-red-800">
                            Adresse différente de celle de la commande : vérifiez qui fait la demande.
                        </p>
                    ) : null}
                    {withdrawal.acknowledgedAt ? null : (
                        <p className="mt-1 font-semibold text-red-800">
                            L&apos;accusé de réception n&apos;est pas parti : envoyez-le par e-mail.
                        </p>
                    )}
                </div>
                <div>
                    <p className={timing.warn ? "font-semibold text-red-800" : undefined}>{timing.text}</p>
                    {order ? (
                        <p>
                            Retrait : {formatPickupDate(order.pickup.date)} · {formatPrice(amountDue(order))}
                        </p>
                    ) : null}
                </div>
            </div>

            <form action={setWithdrawalRefunded} className="mt-3 flex flex-wrap items-center gap-3 border-t border-border-light pt-3 text-sm">
                <input type="hidden" name="id" value={withdrawal.id} />
                <input type="hidden" name="refunded" value={refundedAt ? "0" : "1"} />
                <span className="font-semibold">
                    {refundedAt
                        ? `${done} le ${formatWithdrawalDate(refundedAt)}`
                        : `${todo} avant le ${formatPickupDate(refundDeadline(withdrawal))}`}
                </span>
                <button
                    type="submit"
                    aria-label={`${refundedAt ? "Annuler" : done} : ${withdrawal.reference}`}
                    className="h-10 rounded-lg border border-border-light px-3 font-semibold hover:border-primary"
                >
                    {refundedAt ? "Annuler" : done}
                </button>
            </form>
        </article>
    );
}
