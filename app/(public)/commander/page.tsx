import type { Metadata } from "next";
import { PageHeader } from "@/components/sections/PageHeader";
import { OrderForm, type PickupOption } from "@/components/order/OrderForm";
import { pickupCalendar } from "@/lib/availability";
import { contactInfo } from "@/lib/data/contact";
import { pickupSettings } from "@/lib/data/pickup";
import { salesTerms } from "@/lib/data/sales";
import { orderableProducts } from "@/lib/orders";
import { loadAvailability, visibleCatalog, visiblePickupPoints } from "@/lib/orderStore";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
    title: "Commander",
    description:
        "Commandez nos miels en ligne et retirez-les sur l'un de nos marchés, au créneau de votre choix. Paiement au retrait.",
    path: "/commander",
});

// Les dates de retrait dépendent du jour : la page est calculée à chaque visite.
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ produit?: string | string[] }> };

export default async function CommanderPage({ searchParams }: Props) {
    const { produit } = await searchParams;
    const preselected = typeof produit === "string" ? produit : undefined;

    const now = new Date();
    const [catalog, pickupPoints, availability] = await Promise.all([
        visibleCatalog(),
        visiblePickupPoints(),
        loadAvailability(now),
    ]);

    const products = orderableProducts(catalog, availability).map(({ slug, name, weight, price, image, quantity }) => ({
        slug,
        name,
        weight,
        price,
        image,
        // Stock suivi : on ne peut pas commander plus que ce qu'il reste.
        maxQuantity: Math.min(pickupSettings.maxQuantityPerProduct, quantity ?? Infinity),
        remaining: quantity,
    }));

    const pickupOptions: PickupOption[] = pickupPoints.map((point) => ({
        point,
        ...pickupCalendar(point, availability, now),
    }));

    return (
        <>
            <PageHeader
                badge="Retrait sur nos marchés"
                title="Commander nos miels"
                description="Choisissez vos pots, puis le marché et le créneau où vous viendrez les chercher. Vous réglez sur place."
            />
            <section className="py-12 lg:py-16 bg-background-light">
                <div className="max-w-7xl mx-auto px-4 lg:px-8">
                    {pickupOptions.length === 0 ? (
                        // Aucun marché proposé (tous masqués) : pas de formulaire sans point de retrait.
                        <p className="mx-auto max-w-2xl rounded-xl border border-border-light bg-white p-6 text-center">
                            Les commandes en ligne sont suspendues pour le moment. Pour réserver vos pots, appelez-nous au{" "}
                            <a href={`tel:${contactInfo.phone.replace(/\s/g, "")}`} className="font-semibold underline">
                                {contactInfo.phone}
                            </a>
                            .
                        </p>
                    ) : (
                        <OrderForm
                            products={products}
                            pickupOptions={pickupOptions}
                            paymentMethods={salesTerms.paymentMethods}
                            preselectedSlug={preselected}
                            turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
                        />
                    )}
                </div>
            </section>
        </>
    );
}
