import { AdminNav } from "@/components/admin/AdminNav";
import { requireAdmin } from "@/lib/admin/auth";
import { SITE_NAME } from "@/lib/seo";
import { signOut } from "../connexion/actions";

/** Toutes les pages de l'administration exigent d'être connecté. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
    const admin = await requireAdmin();

    return (
        <>
            <header className="border-b border-border-light bg-white print:hidden">
                <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
                    <p className="font-bold">{SITE_NAME} · Administration</p>
                    <AdminNav />
                    <div className="ml-auto flex items-center gap-3 text-sm text-text-muted">
                        <span>{admin.email}</span>
                        <form action={signOut}>
                            <button type="submit" className="h-10 rounded-lg px-3 font-semibold text-text-main hover:bg-primary/10">
                                Se déconnecter
                            </button>
                        </form>
                    </div>
                </div>
            </header>
            <main className="mx-auto max-w-6xl px-4 py-8 print:max-w-none print:p-0">{children}</main>
        </>
    );
}
