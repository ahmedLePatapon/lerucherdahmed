import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createServerClient } from "@supabase/ssr";
import { ADMIN_LOGIN_PATH, adminAuthConfig, isAdminEmail } from "./config";

/**
 * Client Supabase lié aux cookies de la requête, pour la connexion seulement :
 * les données passent par la clé secrète, côté serveur (lib/orderStore).
 */
export async function createAuthClient() {
    const config = adminAuthConfig();
    if (!config) return null;
    const cookieStore = await cookies();
    return createServerClient(config.url, config.publishableKey, {
        cookies: {
            getAll: () => cookieStore.getAll(),
            setAll: (cookiesToSet) => {
                try {
                    for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
                } catch {
                    // Dans une page (lecture seule) : le proxy a déjà rafraîchi la session.
                }
            },
        },
    });
}

/** L'administrateur connecté, ou null. La session est vérifiée auprès de Supabase. */
export const getAdmin = cache(async (): Promise<{ email: string } | null> => {
    const supabase = await createAuthClient();
    if (!supabase) return null;
    const { data, error } = await supabase.auth.getUser();
    if (error || !isAdminEmail(data.user?.email)) return null;
    return { email: data.user!.email! };
});

/** À appeler en tête de chaque page et de chaque action de l'administration. */
export async function requireAdmin(): Promise<{ email: string }> {
    const admin = await getAdmin();
    if (!admin) redirect(ADMIN_LOGIN_PATH);
    return admin;
}
