import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/admin/auth";
import { adminAuthConfig } from "@/lib/admin/config";
import { SITE_NAME } from "@/lib/seo";
import { sendLoginLink } from "./actions";

export const metadata: Metadata = { title: "Connexion" };
export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
    lien: "Ce lien de connexion n'est plus valable (il sert une seule fois, pendant une heure). Demandez-en un nouveau.",
    acces: "Cette adresse n'a pas accès à l'administration.",
    config: "La connexion n'est pas configurée : renseignez NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY et ADMIN_EMAILS.",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function LoginPage({ searchParams }: { searchParams: SearchParams }) {
    if (await getAdmin()) redirect("/admin");
    const params = await searchParams;
    const error = typeof params.erreur === "string" ? ERRORS[params.erreur] : undefined;
    const configured = adminAuthConfig() !== null;

    return (
        <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-12">
            <p className="mb-2 text-sm font-semibold text-text-muted">{SITE_NAME}</p>
            <h1 className="mb-6 text-3xl font-extrabold">Administration</h1>

            {error ? (
                <p role="alert" className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-800">
                    {error}
                </p>
            ) : null}

            {!configured ? (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-800">
                    {ERRORS.config}
                </p>
            ) : params.envoye ? (
                <div role="status" className="rounded-xl border border-accent/30 bg-accent/10 p-4">
                    <p className="font-semibold">Vérifiez votre boîte mail.</p>
                    <p className="mt-2 text-sm">
                        Si cette adresse a accès à l&apos;administration, un lien de connexion vient d&apos;y être envoyé.
                        Il est valable une heure. Rien reçu après quelques minutes ? Regardez dans les indésirables, puis
                        réessayez.
                    </p>
                </div>
            ) : (
                <form action={sendLoginLink} className="flex flex-col gap-4 rounded-xl border border-border-light bg-white p-6">
                    <label className="flex flex-col gap-2 text-sm font-semibold">
                        Adresse e-mail
                        <input
                            type="email"
                            name="email"
                            required
                            autoComplete="email"
                            className="h-12 rounded-lg border border-border-light px-4 text-base focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                        />
                    </label>
                    <button
                        type="submit"
                        className="h-12 rounded-lg bg-primary px-6 font-bold text-neutral-dark hover:bg-primary-dark"
                    >
                        Recevoir un lien de connexion
                    </button>
                </form>
            )}
        </main>
    );
}
