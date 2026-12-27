import type { Metadata } from "next";
import { PickupPointForm } from "@/components/admin/PickupPointForm";
import { requireAdmin } from "@/lib/admin/auth";
import { PICKUP_LIMITS, pickupFormValues } from "@/lib/admin/pickupForm";
import { getOrderStore } from "@/lib/orderStore";

export const metadata: Metadata = { title: "Ajouter un marché" };
export const dynamic = "force-dynamic";

export default async function NewPickupPointPage() {
    await requireAdmin();

    // Le nouveau marché se place après les autres.
    let last = 0;
    try {
        const points = (await getOrderStore()?.listPickupPoints()) ?? [];
        last = Math.max(0, ...points.map((point) => point.position));
    } catch (error) {
        console.error("[admin] lecture des marchés", error);
    }

    return (
        <>
            <h1 className="mb-2 text-3xl font-extrabold">Ajouter un marché</h1>
            <p className="mb-6 max-w-2xl text-text-muted">
                Le marché reste masqué tant que « Proposer aux clients » n&apos;est pas coché. Les dates et les créneaux se
                calculent tout seuls à partir du jour et des horaires.
            </p>
            <PickupPointForm creating initial={pickupFormValues(undefined, Math.min(PICKUP_LIMITS.maxPosition, last + 10))} />
        </>
    );
}
