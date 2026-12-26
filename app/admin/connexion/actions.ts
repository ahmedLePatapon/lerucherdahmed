"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createAuthClient } from "@/lib/admin/auth";
import { ADMIN_CONFIRM_PATH, ADMIN_LOGIN_PATH, isAdminEmail } from "@/lib/admin/config";
import { field } from "@/lib/admin/forms";
import { SITE_URL } from "@/lib/seo";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Envoie un lien de connexion, seulement aux adresses autorisées. La réponse
 * est la même dans tous les cas : la page ne révèle pas qui est administrateur.
 */
export async function sendLoginLink(formData: FormData): Promise<void> {
    const supabase = await createAuthClient();
    if (!supabase) redirect(`${ADMIN_LOGIN_PATH}?erreur=config`);

    const email = field(formData, "email");
    if (EMAIL_PATTERN.test(email) && isAdminEmail(email)) {
        // Supabase n'accepte que les adresses de retour autorisées dans ses réglages.
        const origin = (await headers()).get("origin") ?? SITE_URL;
        const { error } = await supabase.auth.signInWithOtp({
            email,
            options: { shouldCreateUser: false, emailRedirectTo: `${origin}${ADMIN_CONFIRM_PATH}` },
        });
        if (error) console.error("[admin] lien de connexion non envoyé", error.message);
    }
    redirect(`${ADMIN_LOGIN_PATH}?envoye=1`);
}

/**
 * Ouvre la session depuis le lien reçu par e-mail. Il faut cliquer sur un
 * bouton : les antivirus de messagerie qui ouvrent les liens ne consomment pas le lien.
 */
export async function signInWithLink(formData: FormData): Promise<void> {
    const supabase = await createAuthClient();
    if (!supabase) redirect(`${ADMIN_LOGIN_PATH}?erreur=config`);

    const tokenHash = field(formData, "token_hash");
    const type = field(formData, "type");
    const code = field(formData, "code");

    let signedIn = false;
    if (tokenHash && (type === "email" || type === "magiclink")) {
        signedIn = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error;
    } else if (code) {
        signedIn = !(await supabase.auth.exchangeCodeForSession(code)).error;
    }
    if (!signedIn) redirect(`${ADMIN_LOGIN_PATH}?erreur=lien`);

    const { data } = await supabase.auth.getUser();
    if (!isAdminEmail(data.user?.email)) {
        await supabase.auth.signOut();
        redirect(`${ADMIN_LOGIN_PATH}?erreur=acces`);
    }
    redirect("/admin");
}

export async function signOut(): Promise<void> {
    const supabase = await createAuthClient();
    // « local » : ne déconnecte que cet appareil (le téléphone au marché ne coupe pas l'ordinateur).
    await supabase?.auth.signOut({ scope: "local" });
    redirect(ADMIN_LOGIN_PATH);
}
