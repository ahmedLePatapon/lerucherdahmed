import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { ADMIN_CODE_PATH, ADMIN_LOGIN_PATH, adminAuthConfig, isPublicAdminPath } from "@/lib/admin/config";

/**
 * Administration seulement : rafraîchit la session Supabase (les pages ne
 * peuvent pas écrire de cookies) et renvoie vers la connexion sans session,
 * ou vers la seconde étape (code de l'application d'authentification).
 * Chaque page et chaque action revérifient l'accès (lib/admin/auth).
 */
export async function proxy(request: NextRequest) {
    let response = NextResponse.next({ request });
    const config = adminAuthConfig();

    if (config) {
        const supabase = createServerClient(config.url, config.publishableKey, {
            cookies: {
                getAll: () => request.cookies.getAll(),
                setAll: (cookiesToSet) => {
                    for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
                    response = NextResponse.next({ request });
                    for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
                },
            },
        });
        const { data } = await supabase.auth.getUser();

        if (!isPublicAdminPath(request.nextUrl.pathname)) {
            // Sans session : la connexion. Session sans le code de l'application : la seconde étape.
            let target: string | null = data.user ? null : ADMIN_LOGIN_PATH;
            if (data.user) {
                const { data: level } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
                if (level?.currentLevel !== "aal2") target = ADMIN_CODE_PATH;
            }
            if (target) {
                const redirect = NextResponse.redirect(new URL(target, request.url));
                for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
                response = redirect;
            }
        }
    } else if (!isPublicAdminPath(request.nextUrl.pathname)) {
        response = NextResponse.redirect(new URL(ADMIN_LOGIN_PATH, request.url));
    }

    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    response.headers.set("Cache-Control", "private, no-store");
    return response;
}

export const config = {
    matcher: ["/admin", "/admin/:path*"],
};
