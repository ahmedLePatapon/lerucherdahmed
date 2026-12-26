import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Notice } from "@/components/admin/Notice";
import { PickupPointForm } from "@/components/admin/PickupPointForm";
import { requireAdmin } from "@/lib/admin/auth";
import { pickupFormValues } from "@/lib/admin/pickupForm";
import type { StoredPickupPoint } from "@/lib/data/pickup";
import { getOrderStore } from "@/lib/orderStore";
import { deletePickupPoint } from "../actions";

export const metadata: Metadata = { title: "Modifier un marché" };
export const dynamic = "force-dynamic";

type Props = {
    params: Promise<{ id: string }>;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function EditPickupPointPage({ params, searchParams }: Props) {
    await requireAdmin();
    const [{ id }, query] = await Promise.all([params, searchParams]);

    let point: StoredPickupPoint | undefined;
    try {
        point = (await getOrderStore()?.listPickupPoints())?.find((candidate) => candidate.id === id);
    } catch (error) {
        console.error("[admin] lecture d'un marché", error);
        return (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-800">
                Impossible de lire ce marché : la base de données n&apos;a pas répondu.
            </p>
        );
    }
    if (!point) notFound();

    return (
        <>
            <h1 className="mb-6 text-3xl font-extrabold">{point.name}</h1>
            <Notice code={query.notice} />

            <PickupPointForm initial={pickupFormValues(point)} creating={false} />

            <details className="mt-10 rounded-xl border border-red-200 bg-white p-5">
                <summary className="cursor-pointer font-bold text-red-800">Supprimer ce marché</summary>
                <div className="mt-3 flex flex-col gap-3 text-sm">
                    <p>
                        Seul un marché qui n&apos;a jamais eu de commande peut être supprimé. Pour ne plus le proposer aux
                        clients, décochez « Proposer aux clients ».
                    </p>
                    <form action={deletePickupPoint}>
                        <input type="hidden" name="id" value={point.id} />
                        <button type="submit" className="h-10 rounded-lg bg-red-700 px-4 font-bold text-white hover:bg-red-800">
                            Supprimer définitivement {point.name}
                        </button>
                    </form>
                </div>
            </details>
        </>
    );
}
