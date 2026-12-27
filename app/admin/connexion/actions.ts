"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createAuthClient, getAdminSession } from "@/lib/admin/auth";
import { ADMIN_CODE_PATH, ADMIN_CONFIRM_PATH, ADMIN_LOGIN_PATH, isAdminEmail, readAuthenticatorCode } from "@/lib/admin/config";
import { field } from "@/lib/admin/forms";
import { SITE_NAME, SITE_URL } from "@/lib/seo";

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
    // Seconde étape : le code de l'application d'authentification.
    redirect(ADMIN_CODE_PATH);
}

export async function signOut(): Promise<void> {
    const supabase = await createAuthClient();
    // « local » : ne déconnecte que cet appareil (le téléphone au marché ne coupe pas l'ordinateur).
    await supabase?.auth.signOut({ scope: "local" });
    redirect(ADMIN_LOGIN_PATH);
}

/** QR code et clé à ajouter dans l'application d'authentification, le temps de la première configuration. */
export type EnrollmentState = { factorId: string; qrCode: string; secret: string; uri: string } | { error: string } | null;

/**
 * Première connexion : crée la clé de l'application d'authentification. Possible
 * seulement tant qu'aucune application n'est validée pour ce compte (Supabase
 * exige ensuite le code pour en ajouter une autre).
 */
export async function startAuthenticatorSetup(): Promise<EnrollmentState> {
    const supabase = await createAuthClient();
    if (!supabase || !(await getAdminSession())) redirect(ADMIN_LOGIN_PATH);

    const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
    if (listError) return { error: "Supabase n'a pas répondu. Réessayez." };
    if (factors.totp.length > 0) redirect(ADMIN_CODE_PATH);
    // Une configuration commencée puis abandonnée : on repart de zéro.
    for (const factor of factors.all.filter((f) => f.factor_type === "totp" && f.status !== "verified")) {
        await supabase.auth.mfa.unenroll({ factorId: factor.id });
    }

    const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "Administration", issuer: SITE_NAME });
    if (error) {
        console.error("[admin] configuration de l'application d'authentification", error.message);
        return { error: "La configuration n'a pas pu démarrer. Réessayez." };
    }
    return { factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret, uri: data.totp.uri };
}

export type CodeState = { error: string } | null;

/** Vérifie le code à 6 chiffres ; la session passe alors au niveau « deux étapes ». */
export async function verifyAuthenticatorCode(_prev: CodeState, formData: FormData): Promise<CodeState> {
    const supabase = await createAuthClient();
    if (!supabase || !(await getAdminSession())) redirect(ADMIN_LOGIN_PATH);

    const code = readAuthenticatorCode(formData.get("code"));
    if (!code) return { error: "Le code se compose de 6 chiffres." };
    const factorId = field(formData, "factorId");
    if (!factorId) return { error: "Rechargez la page et réessayez." };

    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
    if (error) return { error: "Code incorrect ou expiré. Saisissez le code affiché en ce moment dans l'application." };
    redirect("/admin");
}
