import { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/sections/PageHeader";
import { withStock } from "@/lib/availability";
import { findVisibleProduct, loadAvailability, publishedReviews, visibleCatalog } from "@/lib/orderStore";
import { pageMetadata } from "@/lib/seo";
import { breadcrumbJsonLd, productJsonLd } from "@/lib/structuredData";
import { JsonLd } from "@/components/seo/JsonLd";
import ProductGallery from "@/components/product/ProductGallery";
import ProductInfo from "@/components/product/ProductInfo";
import ProductTabs from "@/components/product/ProductTabs";
import { ProductReviews } from "@/components/product/ProductReviews";
import { ProductsGrid } from "@/components/sections/ProductsGrid";

type Params = { params: Promise<{ slug: string }> };

// Stock réel relu au plus toutes les minutes ; un miel ajouté depuis
// l'administration a sa fiche dès sa première visite.
export const revalidate = 60;

export async function generateStaticParams() {
    return (await visibleCatalog()).map((product) => ({ slug: product.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
    const { slug } = await params;
    const product = await findVisibleProduct(slug);

    if (!product) {
        return { title: "Produit introuvable" };
    }

    return pageMetadata({
        title: product.name,
        description: product.shortDescription,
        path: `/nos-miels/${product.slug}`,
        image: { url: product.image, width: 1024, height: 1024, alt: product.name },
    });
}

export default async function ProductPage({ params }: Params) {
    const { slug } = await params;
    const catalogProduct = await findVisibleProduct(slug);

    if (!catalogProduct) notFound();
    const [availability, reviews] = await Promise.all([loadAvailability(), publishedReviews(slug)]);
    const product = withStock(catalogProduct, availability);

    const images = product.image ? [product.image] : [];

    return (
        <>
            <JsonLd data={productJsonLd(product, reviews)} />
            <JsonLd
                data={breadcrumbJsonLd([
                    { name: "Accueil", path: "/" },
                    { name: "Nos miels", path: "/nos-miels" },
                    { name: product.name, path: `/nos-miels/${product.slug}` },
                ])}
            />
            <PageHeader badge="Produit" title={product.name} description={product.shortDescription} />

            <section className="py-16 bg-white">
                <div className="max-w-7xl mx-auto px-4 lg:px-8">
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                        <div className="lg:col-span-2">
                            <ProductGallery images={images} alt={product.name} />
                        </div>

                        <aside className="lg:col-span-1">
                            <div className="sticky top-24 bg-white p-6 rounded-md shadow">
                                <ProductInfo product={product} />
                            </div>
                        </aside>
                    </div>
                </div>
            </section>

            <ProductTabs apiculteurNote={product.apiculteurNote} specs={product.specs} nutrition={product.nutrition} />

            <ProductReviews reviews={reviews} />

            <ProductsGrid title="Vous aimerez aussi" subtitle="D'autres miels sélectionnés pour vous" showViewAll={false} limit={3} />
        </>
    );
}
