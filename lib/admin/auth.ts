import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createServerClient } from "@supabase/ssr";
import { ADMIN_CODE_PATH, ADMIN_LOGIN_PATH, adminAuthConfig, isAdminEmail } from "./config";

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

/**
 * Session d'administration : adresse autorisée, et si la seconde étape (le code
 * de l'application d'authentification) a été passée. null sans session valable.
 */
export const getAdminSession = cache(async (): Promise<{ email: string; verified: boolean } | null> => {
    const supabase = await createAuthClient();
    if (!supabase) return null;
    const { data, error } = await supabase.auth.getUser();
    if (error || !isAdminEmail(data.user?.email)) return null;
    // Le niveau (« aal2 » après le code) est lu dans le jeton que getUser vient de faire vérifier par Supabase.
    const { data: level } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    return { email: data.user!.email!, verified: level?.currentLevel === "aal2" };
});

/** L'administrateur connecté, ses deux étapes passées, ou null. */
export const getAdmin = cache(async (): Promise<{ email: string } | null> => {
    const session = await getAdminSession();
    return session?.verified ? { email: session.email } : null;
});

/**
 * À appeler en tête de chaque page et de chaque action de l'administration :
 * sans session, retour à la connexion ; sans le code, retour à la seconde étape.
 */
export async function requireAdmin(): Promise<{ email: string }> {
    const session = await getAdminSession();
    if (!session) redirect(ADMIN_LOGIN_PATH);
    if (!session.verified) redirect(ADMIN_CODE_PATH);
    return { email: session.email };
}
