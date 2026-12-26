import type { Metadata } from "next";
import { CancelOrder } from "@/components/order/CancelOrder";
import { PageHeader } from "@/components/sections/PageHeader";
import { contactInfo } from "@/lib/data/contact";
import { formatPickupDate, formatSlot } from "@/lib/data/pickup";
import { canCustomerCancel, cancellationDeadline, formatDeadline } from "@/lib/orderCancellation";
import { formatPrice } from "@/lib/orders";
import { getOrderStore } from "@/lib/orderStore";
import { hashConfirmationToken } from "@/lib/orderStore/token";
import type { StoredOrder } from "@/lib/orderStore/types";

export const metadata: Metadata = {
    title: "Annuler votre commande",
    // Page personnelle, atteinte seulement par le lien de l'e-mail.
    robots: { index: false, follow: false },
    referrer: "no-referrer",
};

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ t?: string | string[] }> };

type PageState =
    | { kind: "cancellable"; order: StoredOrder }
    | { kind: "cancelled"; order: StoredOrder }
    | { kind: "too_late"; order: StoredOrder }
    | { kind: "invalid" };

async function loadOrder(token: string): Promise<PageState> {
    const store = getOrderStore();
    if (!store || !token) return { kind: "invalid" };
    try {
        const order = await store.findByCancelToken(hashConfirmationToken(token));
        if (!order) return { kind: "invalid" };
        if (order.status === "annulee") return { kind: "cancelled", order };
        return canCustomerCancel(order, new Date()) ? { kind: "cancellable", order } : { kind: "too_late", order };
    } catch (error) {
        console.error("[annulation] lecture du lien impossible", error);
        return { kind: "invalid" };
    }
}

export default async function AnnulerPage({ searchParams }: Props) {
    const { t } = await searchParams;
    const token = typeof t === "string" ? t : "";
    const state = await loadOrder(token);

    return (
        <>
            <PageHeader
                badge="Votre commande"
                title="Annuler votre commande"
                description="Un empêchement ? Annulez votre commande en ligne jusqu'à 24 heures avant votre créneau de retrait."
            />
            <section className="py-12 lg:py-16 bg-background-light">
                <div className="max-w-2xl mx-auto px-4 lg:px-8">
                    {state.kind === "invalid" ? (
                        <div className="bg-white rounded-2xl border border-border-light p-8">
                            <h2 className="text-2xl font-bold text-text-main mb-4">Lien non valable</h2>
                            <p className="text-text-muted">
                                Ce lien d&apos;annulation est incomplet ou n&apos;est pas valable. Copiez-le en entier
                                depuis l&apos;e-mail, ou appelez-nous au {contactInfo.phone}.
                            </p>
                        </div>
                    ) : (
                        <div className="bg-white rounded-2xl border border-border-light p-8 flex flex-col gap-6">
                            <div>
                                <h2 className="text-2xl font-bold text-text-main mb-4">Commande {state.order.reference}</h2>
                                <ul className="divide-y divide-border-light mb-4">
                                    {state.order.lines.map((line) => (
                                        <li key={line.slug} className="flex justify-between gap-2 py-2">
                                            <span>
                                                {line.quantity} × {line.name} ({line.weight})
                                            </span>
                                            <span className="font-semibold whitespace-nowrap">{formatPrice(line.total)}</span>
                                        </li>
                                    ))}
                                </ul>
                                <div className="rounded-xl bg-background-light p-4">
                                    <p className="font-bold text-text-main">{state.order.pickup.point.name}</p>
                                    <p className="text-text-main mt-1">
                                        {formatPickupDate(state.order.pickup.date)}, {formatSlot(state.order.pickup.slot)}
                                    </p>
                                </div>
                            </div>

                            {state.kind === "too_late" ? (
                                <p className="text-text-main">
                                    Cette commande ne peut plus être annulée en ligne. Un empêchement ? Appelez-nous au{" "}
                                    <strong>{contactInfo.phone}</strong> : nous trouverons une solution ensemble.
                                </p>
                            ) : (
                                <>
                                    {state.kind === "cancellable" && (
                                        <p className="text-text-muted">
                                            Vous pouvez annuler cette commande jusqu&apos;au{" "}
                                            <strong className="text-text-main">
                                                {formatDeadline(cancellationDeadline(state.order))}
                                            </strong>
                                            , sans frais.
                                        </p>
                                    )}
                                    {/* Même composant avant et après l'annulation : son message reste affiché. */}
                                    <CancelOrder
                                        token={token}
                                        reference={state.order.reference}
                                        alreadyCancelled={state.kind === "cancelled"}
                                    />
                                </>
                            )}
                        </div>
                    )}
                </div>
            </section>
        </>
    );
}
