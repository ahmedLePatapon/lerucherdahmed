import type { CatalogProduct } from "@/lib/data/products";

/** Ordre d'affichage du catalogue et des marchés : position, puis nom. */
export function sortCatalog<T extends Pick<CatalogProduct, "position" | "name">>(products: T[]): T[] {
    return [...products].sort((a, b) => a.position - b.position || a.name.localeCompare(b.name, "fr"));
}
