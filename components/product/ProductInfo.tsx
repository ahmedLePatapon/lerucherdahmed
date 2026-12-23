import Link from "next/link";
import { Star } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import type { Product } from "@/lib/data/products";

interface Props {
    product: Product;
}

export default function ProductInfo({ product }: Props) {
    const formattedPrice = new Intl.NumberFormat("fr-FR", {
        style: "currency",
        currency: "EUR",
    }).format(product.price);

    return (
        <div>
            <div className="flex items-center justify-between mb-4">
                <h2 className="text-2xl font-bold">{product.name}</h2>
                {product.badge && (
                    <Badge variant={product.badge === "best-seller" ? "primary" : product.badge === "intense" ? "intense" : "accent"}>
                        {product.badge}
                    </Badge>
                )}
            </div>

            <p className="text-text-muted mb-4">{product.shortDescription}</p>

            <div className="flex items-center gap-3 mb-4">
                <div className="flex items-center text-primary-ink">
                    <Star size={16} />
                    <span className="ml-1 font-medium">{product.rating.toFixed(1)}</span>
                </div>
                {product.weight && <span className="text-text-muted">• {product.weight}</span>}
            </div>

            <div className="text-2xl font-bold mb-4">{formattedPrice}</div>

            <div className="grid grid-cols-2 gap-2 text-sm text-text-muted mb-4">
                {product.harvest && <div>Récolte: <span className="font-medium text-text-main">{product.harvest}</span></div>}
                {product.usage && <div>Usage: <span className="font-medium text-text-main">{product.usage}</span></div>}
            </div>

            <div className="mb-4">
                {product.inStock ? (
                    <span className="text-sm text-green-700 font-medium">
                        {product.quantity !== undefined && product.quantity <= 5
                            ? `En stock : plus que ${product.quantity} pot${product.quantity > 1 ? "s" : ""}`
                            : "En stock"}
                    </span>
                ) : (
                    <span className="text-sm text-red-600 font-medium">Rupture de stock</span>
                )}
            </div>

            {product.inStock ? (
                <>
                    <Link
                        href={`/commander?produit=${product.slug}`}
                        className="block w-full text-center bg-primary text-neutral-dark font-bold py-3 rounded-md text-lg hover:bg-primary-dark transition-colors"
                    >
                        Commander
                    </Link>
                    <p className="text-sm text-text-muted mt-2 text-center">
                        Retrait sur nos marchés, paiement sur place.
                    </p>
                </>
            ) : (
                <Link
                    href="/contact"
                    className="block w-full text-center border-2 border-border-light text-text-main font-bold py-3 rounded-md text-lg hover:border-primary transition-colors"
                >
                    Être prévenu du retour en stock
                </Link>
            )}
        </div>
    );
}
