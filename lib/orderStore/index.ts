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
 */
export function getOrderStore(env: Env = process.env): OrderStore | null {
    const url = env.NEXT_PUBLIC_SUPABASE_URL;
    const secretKey = env.SUPABASE_SECRET_KEY;
    if (url && secretKey) {
        globalStores.__supabaseOrderStore ??= SupabaseOrderStore.fromCredentials(url, secretKey);
        return globalStores.__supabaseOrderStore;
    }
    if (env.ORDER_EMAIL_DRY_RUN === "1" || env.NODE_ENV !== "production") {
        globalStores.__memoryOrderStore ??= new MemoryOrderStore();
        return globalStores.__memoryOrderStore;
    }
    return null;
}

/** Clé qui brouille les adresses IP enregistrées. */
export function ipHashSecret(env: Env = process.env): string {
    return env.SUPABASE_SECRET_KEY || "dev-only-ip-hash-secret";
}
