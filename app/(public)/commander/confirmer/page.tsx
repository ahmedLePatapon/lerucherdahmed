import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/sections/PageHeader";
import { ConfirmOrder } from "@/components/order/ConfirmOrder";
import { formatPickupDate, formatSlot } from "@/lib/data/pickup";
import { salesTerms } from "@/lib/data/sales";
import { formatPrice, isStillAvailable } from "@/lib/orders";
import { getOrderStore, loadAvailability, visibleCatalog, visiblePickupPoints } from "@/lib/orderStore";
import { hashConfirmationToken } from "@/lib/orderStore/token";
import { tokenState, type StoredOrder } from "@/lib/orderStore/types";

export const metadata: Metadata = {
    title: "Confirmer votre commande",
    // Page personnelle, atteinte seulement par le lien de l'e-mail.
    robots: { index: false, follow: false },
    referrer: "no-referrer",
};

// Le lien est relu à chaque visite : validité, date de retrait, stock et prix du jour.
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ t?: string | string[] }> };

type Problem = "invalid" | "expired" | "unavailable";
type PageState = { ok: true; order: StoredOrder; alreadyConfirmed: boolean } | { ok: false; reason: Problem };

async function loadOrder(token: string): Promise<PageState> {
    const store = getOrderStore();
    if (!store || !token) return { ok: false, reason: "invalid" };
    const now = new Date();
    try {
        const order = await store.findByToken(hashConfirmationToken(token));
        const state = tokenState(order, now);
        if (!order || state === "invalid" || state === "expired") {
            return { ok: false, reason: state === "expired" ? "expired" : "invalid" };
        }
        if (state === "already") return { ok: true, order, alreadyConfirmed: true };
        const [products, points, availability] = await Promise.all([
            visibleCatalog(),
            visiblePickupPoints(),
            loadAvailability(now),
        ]);
        if (!isStillAvailable(order, { now, products, points, availability })) {
            return { ok: false, reason: "unavailable" };
        }
        return { ok: true, order, alreadyConfirmed: false };
    } catch (error) {
        console.error("[commande] lecture du lien de confirmation impossible", error);
        return { ok: false, reason: "invalid" };
    }
}

const PROBLEMS: Record<Problem, string> = {
    invalid: "Ce lien de confirmation est incomplet ou n'est pas valable. Copiez-le en entier depuis l'e-mail, ou refaites votre commande.",
    expired: "Ce lien de confirmation a expiré : il n'est valable que 24 heures. Refaites votre commande, cela ne prend qu'une minute.",
    unavailable:
        "Cette commande ne peut plus être confirmée : la date de retrait choisie est trop proche, passée ou fermée, ou un des miels n'est plus disponible. Refaites votre commande.",
};

export default async function ConfirmerPage({ searchParams }: Props) {
    const { t } = await searchParams;
    const token = typeof t === "string" ? t : "";
    const pending = await loadOrder(token);

    return (
        <>
            <PageHeader
                badge="Dernière étape"
                title="Confirmer votre commande"
                description="Vérifiez votre commande, puis confirmez-la : nous la préparons pour le retrait."
            />
            <section className="py-12 lg:py-16 bg-background-light">
                <div className="max-w-2xl mx-auto px-4 lg:px-8">
                    {!pending.ok ? (
                        <div className="bg-white rounded-2xl border border-border-light p-8">
                            <h2 className="text-2xl font-bold text-text-main mb-4">Lien non valable</h2>
                            <p className="text-text-muted mb-6">{PROBLEMS[pending.reason]}</p>
                            <Link href="/commander" className="font-bold text-primary-ink underline">
                                Refaire ma commande
                            </Link>
                        </div>
                    ) : (
                        <ConfirmOrder
                            token={token}
                            email={pending.order.customer.email}
                            reference={pending.order.reference}
                            alreadyConfirmed={pending.alreadyConfirmed}
                        >
                            <div className="bg-white rounded-2xl border border-border-light p-8">
                                <h2 className="text-2xl font-bold text-text-main mb-4">
                                    Commande {pending.order.reference}
                                </h2>
                                <ul className="divide-y divide-border-light mb-4">
                                    {pending.order.lines.map((line) => (
                                        <li key={line.slug} className="flex justify-between gap-2 py-2">
                                            <span>
                                                {line.quantity} × {line.name} ({line.weight})
                                            </span>
                                            <span className="font-semibold whitespace-nowrap">
                                                {formatPrice(line.total)}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                                <p className="flex justify-between font-bold text-lg mb-6">
                                    <span>Total à régler au retrait</span>
                                    <span data-testid="confirm-total">{formatPrice(pending.order.total)}</span>
                                </p>
                                <div className="rounded-xl bg-background-light p-4 mb-6">
                                    <p className="font-bold text-text-main">{pending.order.pickup.point.name}</p>
                                    <p className="text-text-muted">{pending.order.pickup.point.address}</p>
                                    <p className="text-text-main mt-1">
                                        {formatPickupDate(pending.order.pickup.date)},{" "}
                                        {formatSlot(pending.order.pickup.slot)}
                                    </p>
                                </div>
                                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm mb-4">
                                    <dt className="text-text-muted">Nom</dt>
                                    <dd className="text-text-main">{pending.order.customer.name}</dd>
                                    <dt className="text-text-muted">E-mail</dt>
                                    <dd className="text-text-main break-all">{pending.order.customer.email}</dd>
                                    <dt className="text-text-muted">Téléphone</dt>
                                    <dd className="text-text-main">{pending.order.customer.phone}</dd>
                                    {pending.order.customer.note && (
                                        <>
                                            <dt className="text-text-muted">Message</dt>
                                            <dd className="text-text-main whitespace-pre-line">
                                                {pending.order.customer.note}
                                            </dd>
                                        </>
                                    )}
                                </dl>
                                <p className="text-sm text-text-muted">
                                    Paiement au retrait : {salesTerms.paymentMethods.join(", ")}.
                                </p>
                            </div>
                        </ConfirmOrder>
                    )}
                </div>
            </section>
        </>
    );
}
