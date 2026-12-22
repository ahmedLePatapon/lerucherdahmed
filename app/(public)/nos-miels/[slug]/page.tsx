import { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/sections/PageHeader";
import { getProductBySlug, products } from "@/lib/data/products";
import { pageMetadata, SITE_NAME, SITE_URL } from "@/lib/seo";
import ProductGallery from "@/components/product/ProductGallery";
import ProductInfo from "@/components/product/ProductInfo";
import ProductTabs from "@/components/product/ProductTabs";
import { ProductsGrid } from "@/components/sections/ProductsGrid";

type Params = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
    return products.map((product) => ({ slug: product.slug }));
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
        image: { url: product.image, width: 1024, height: 1024, alt: product.name },
    });
}

export default async function ProductPage({ params }: Params) {
    const { slug } = await params;
    const product = getProductBySlug(slug);

    if (!product) notFound();

    const productJsonLd = {
        "@context": "https://schema.org",
        "@type": "Product",
        name: product.name,
        description: product.description,
        image: `${SITE_URL}${product.image}`,
        brand: { "@type": "Brand", name: SITE_NAME },
        offers: {
            "@type": "Offer",
            price: product.price.toFixed(2),
            priceCurrency: "EUR",
            availability: product.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
            url: `${SITE_URL}/nos-miels/${product.slug}`,
        },
    };

    const images = product.image ? [product.image] : [];

    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd).replace(/</g, "\\u003c") }}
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

            <section className="py-16 bg-background-light">
                <div className="max-w-7xl mx-auto px-4 lg:px-8">
                    <div className="bg-white p-6 rounded-md shadow">
                        <ProductTabs apiculteurNote={product.apiculteurNote} specs={product.specs} nutrition={product.nutrition} productName={product.name} />
                    </div>
                </div>
            </section>

            <ProductsGrid title="Vous aimerez aussi" subtitle="D'autres miels sélectionnés pour vous" showViewAll={false} limit={3} />
        </>
    );
}
