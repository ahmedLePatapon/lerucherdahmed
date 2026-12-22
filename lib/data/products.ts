import type { Product } from "@/lib/types/product";
import raw from "./products.json";

export const products: Product[] = raw.products as Product[];

export const featuredProducts = products.filter((p) => p.featured);

export function getProductBySlug(slug: string): Product | undefined {
    return products.find((p) => p.slug === slug);
}

export function getProductsByFilter(filters: {
    season?: Product["season"];
    taste?: Product["taste"];
}): Product[] {
    return products.filter((product) => {
        if (filters.season && product.season !== filters.season) return false;
        if (filters.taste && product.taste !== filters.taste) return false;
        return true;
    });
}
