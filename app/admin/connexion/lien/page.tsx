import type { Metadata } from "next";
import Link from "next/link";
import { ADMIN_LOGIN_PATH } from "@/lib/admin/config";
import { signInWithLink } from "../actions";

export const metadata: Metadata = { title: "Connexion" };
export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function single(value: string | string[] | undefined): string {
    return typeof value === "string" ? value : "";
}

/** Arrivée depuis le lien reçu par e-mail : un clic ouvre la session. */
export default async function LoginLinkPage({ searchParams }: { searchParams: SearchParams }) {
    const params = await searchParams;
    const tokenHash = single(params.token_hash);
    const type = single(params.type);
    const code = single(params.code);
    const usable = (tokenHash && type) || code;

    return (
        <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-12">
            <h1 className="mb-6 text-3xl font-extrabold">Connexion</h1>
            {usable ? (
                <form action={signInWithLink}>
                    <input type="hidden" name="token_hash" value={tokenHash} />
                    <input type="hidden" name="type" value={type} />
                    <input type="hidden" name="code" value={code} />
                    <button
                        type="submit"
                        className="h-12 w-full rounded-lg bg-primary px-6 font-bold text-neutral-dark hover:bg-primary-dark"
                    >
                        Se connecter à l&apos;administration
                    </button>
                </form>
            ) : (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-800">
                    Ce lien de connexion est incomplet ou n&apos;est plus valable.{" "}
                    <Link href={ADMIN_LOGIN_PATH} className="font-semibold underline">
                        Demander un nouveau lien
                    </Link>
                </p>
            )}
        </main>
    );
}
