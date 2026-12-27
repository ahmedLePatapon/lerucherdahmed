import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthenticatorSetup, CodeForm } from "@/components/admin/TwoFactor";
import { createAuthClient, getAdminSession } from "@/lib/admin/auth";
import { ADMIN_LOGIN_PATH } from "@/lib/admin/config";
import { SITE_NAME } from "@/lib/seo";
import { signOut } from "../actions";

export const metadata: Metadata = { title: "Code de vérification" };
export const dynamic = "force-dynamic";

/** Seconde étape de la connexion : le code de Google Authenticator (ou sa configuration, la première fois). */
export default async function CodePage() {
    const session = await getAdminSession();
    if (!session) redirect(ADMIN_LOGIN_PATH);
    if (session.verified) redirect("/admin");

    const supabase = await createAuthClient();
    const { data, error } = (await supabase?.auth.mfa.listFactors()) ?? { data: null, error: true };
    const factor = data?.totp[0];

    return (
        <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-12">
            <p className="mb-2 text-sm font-semibold text-text-muted">{SITE_NAME}</p>
            <h1 className="mb-2 text-3xl font-extrabold">{factor || error ? "Code de vérification" : "Sécuriser l'accès"}</h1>
            <p className="mb-6 text-text-muted">
                {factor
                    ? "Ouvrez Google Authenticator et saisissez le code affiché pour l'administration."
                    : "Une seconde vérification protège l'administration : à chaque connexion, après le lien reçu par e-mail, on vous demandera le code de Google Authenticator."}
            </p>

            <div className="rounded-xl border border-border-light bg-white p-6">
                {error ? (
                    <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-800">
                        Supabase n&apos;a pas répondu. Rechargez la page.
                    </p>
                ) : factor ? (
                    <CodeForm factorId={factor.id} />
                ) : (
                    <AuthenticatorSetup />
                )}
            </div>

            <form action={signOut} className="mt-6 text-center">
                <p className="mb-1 text-sm text-text-muted">Connecté avec {session.email}</p>
                <button type="submit" className="text-sm font-semibold underline">
                    Se déconnecter
                </button>
            </form>
        </main>
    );
}
