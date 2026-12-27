import { cache } from "react";
import { NO_RESTRICTIONS, availabilityWindow, withStock, type Availability } from "@/lib/availability";
import { seedPickupPoints, type StoredPickupPoint } from "@/lib/data/pickup";
import { seedProducts, type CatalogProduct, type Product } from "@/lib/data/products";
import type { StoredReview } from "@/lib/reviews";
import { sortCatalog } from "./catalogOrder";
import { MemoryOrderStore } from "./memory";
import { SupabaseOrderStore } from "./supabase";
import type { OrderStore } from "./types";

type Env = Record<string, string | undefined>;

const globalStores = globalThis as typeof globalThis & {
    __memoryOrderStore?: MemoryOrderStore;
    __supabaseOrderStore?: SupabaseOrderStore;
};

/**
 * Où sont enregistrées les commandes :
 * - Supabase dès que NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SECRET_KEY sont définies ;
 * - sinon en mémoire, en développement et dans les tests (ORDER_EMAIL_DRY_RUN=1) ;
 * - sinon nulle part : en production sans base, les commandes en ligne sont indisponibles.
 *
 * L'instance est gardée d'une requête à l'autre. En développement, si le code
 * du magasin a changé depuis, elle est recréée : sinon `next dev` garderait
 * l'ancienne, sans les fonctions ajoutées depuis.
 */
export function getOrderStore(env: Env = process.env): OrderStore | null {
    const url = env.NEXT_PUBLIC_SUPABASE_URL;
    const secretKey = env.SUPABASE_SECRET_KEY;
    if (url && secretKey) {
        if (!(globalStores.__supabaseOrderStore instanceof SupabaseOrderStore)) {
            globalStores.__supabaseOrderStore = SupabaseOrderStore.fromCredentials(url, secretKey);
        }
        return globalStores.__supabaseOrderStore;
    }
    if (env.ORDER_EMAIL_DRY_RUN === "1" || env.NODE_ENV !== "production") {
        if (!(globalStores.__memoryOrderStore instanceof MemoryOrderStore)) {
            globalStores.__memoryOrderStore = new MemoryOrderStore();
        }
        return globalStores.__memoryOrderStore;
    }
    return null;
}

/** Clé qui brouille les adresses IP enregistrées. */
export function ipHashSecret(env: Env = process.env): string {
    return env.SUPABASE_SECRET_KEY || "dev-only-ip-hash-secret";
}

/**
 * Disponibilités du moment (dates fermées, créneaux pris, stock). Sans base,
 * ou si elle ne répond pas, aucune restriction : la confirmation, elle,
 * revérifie tout dans la base.
 */
export async function loadAvailability(now: Date = new Date()): Promise<Availability> {
    const store = getOrderStore();
    if (!store) return NO_RESTRICTIONS;
    try {
        return await store.getAvailability(availabilityWindow(now));
    } catch (error) {
        console.error("[commande] lecture des disponibilités impossible", error);
        return NO_RESTRICTIONS;
    }
}

/**
 * Tout le catalogue, miels masqués compris : celui de la base, sinon le
 * catalogue de départ. Lu une seule fois par requête. Si la base ne répond
 * pas, l'erreur remonte : les pages publiques gardent alors leur dernière
 * version, plutôt que d'afficher des prix périmés.
 */
const loadCatalog = cache(async (): Promise<CatalogProduct[]> => {
    const store = getOrderStore();
    return store ? store.listProducts() : sortCatalog(seedProducts);
});

/** Les miels affichés sur le site, sans tenir compte du stock. */
export async function visibleCatalog(): Promise<Product[]> {
    return (await loadCatalog()).filter((product) => product.visible).map((product) => ({ ...product, inStock: true }));
}

/** Un miel affiché sur le site, sans tenir compte du stock. */
export async function findVisibleProduct(slug: string): Promise<Product | undefined> {
    return (await visibleCatalog()).find((product) => product.slug === slug);
}

/** Avis publiés d'un miel, du plus récent au plus ancien. Sans base, ou si elle ne répond pas : aucun. */
export async function publishedReviews(productSlug: string): Promise<StoredReview[]> {
    try {
        return (await getOrderStore()?.listReviews({ status: "publiee", productSlug })) ?? [];
    } catch (error) {
        console.error("[avis] lecture des avis impossible", error);
        return [];
    }
}

/** Tous les marchés, masqués compris : ceux de la base, sinon les marchés de départ. Lus une fois par requête. */
export const loadPickupPoints = cache(async (): Promise<StoredPickupPoint[]> => {
    const store = getOrderStore();
    return store ? store.listPickupPoints() : sortCatalog(seedPickupPoints);
});

/** Les marchés proposés aux clients. */
export async function visiblePickupPoints(): Promise<StoredPickupPoint[]> {
    return (await loadPickupPoints()).filter((point) => point.visible);
}

/** Le catalogue avec le stock réel : un miel suivi à zéro pot apparaît épuisé. */
export async function catalogWithStock(): Promise<Product[]> {
    const [products, availability] = await Promise.all([visibleCatalog(), loadAvailability()]);
    return products.map((product) => withStock(product, availability));
}
