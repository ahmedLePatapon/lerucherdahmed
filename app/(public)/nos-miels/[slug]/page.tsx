import { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/sections/PageHeader";
import { jsonLd, pageMetadata, siteUrl } from "@/lib/seo";
import { getProductBySlug, products } from "@/lib/data/products";
import ProductGallery from "@/components/product/ProductGallery";
import ProductInfo from "@/components/product/ProductInfo";
import ProductTabs from "@/components/product/ProductTabs";
import { ProductsGrid } from "@/components/sections/ProductsGrid";

type Params = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
    return products.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
    const { slug } = await params;
    const product = getProductBySlug(slug);

    if (!product) {
        return { title: "Produit introuvable" };
    }

    return pageMetadata({
        title: product.name,
        description: product.shortDescription,
        path: `/nos-miels/${product.slug}`,
        image: { url: product.images[0], alt: product.name },
    });
}

export default async function ProductPage({ params }: Params) {
    const { slug } = await params;
    const product = getProductBySlug(slug);

    if (!product) notFound();

    // Pas de note ici : Google exige qu'elle vienne de vrais avis clients
    const productData = {
        "@context": "https://schema.org",
        "@type": "Product",
        name: product.name,
        description: product.description,
        image: product.images.map((src) => new URL(src, siteUrl).href),
        offers: {
            "@type": "Offer",
            url: `${siteUrl}/nos-miels/${product.slug}`,
            price: product.price.toFixed(2),
            priceCurrency: "EUR",
            availability: `https://schema.org/${product.inStock ? "InStock" : "OutOfStock"}`,
        },
    };

    return (
        <>
            <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(productData)} />
            <PageHeader badge="Produit" title={product.name} description={product.shortDescription} />

            <section className="py-16 bg-white">
                <div className="max-w-7xl mx-auto px-4 lg:px-8">
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                        <div className="lg:col-span-2">
                            <ProductGallery images={product.images} alt={product.name} />
                        </div>

                        <aside className="lg:col-span-1">
                            <div className="sticky top-24 bg-white p-6 rounded-md shadow">
                                <ProductInfo product={product} />
                            </div>
                        </aside>
                    </div>
                </div>
            </section>

            <section className="py-16 bg-background-light">
                <div className="max-w-7xl mx-auto px-4 lg:px-8">
                    <div className="bg-white p-6 rounded-md shadow">
                        <ProductTabs beekeeperNote={product.beekeeperNote} specs={product.specs} nutrition={product.nutrition} productName={product.name} />
                    </div>
                </div>
            </section>

            <ProductsGrid title="Vous aimerez aussi" subtitle="D'autres miels sélectionnés pour vous" showViewAll={false} limit={3} />
        </>
    );
}
