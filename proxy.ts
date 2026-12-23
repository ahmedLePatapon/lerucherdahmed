import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { ADMIN_LOGIN_PATH, adminAuthConfig, isPublicAdminPath } from "@/lib/admin/config";

/**
 * Administration seulement : rafraîchit la session Supabase (les pages ne
 * peuvent pas écrire de cookies) et renvoie vers la connexion sans session.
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

        if (!data.user && !isPublicAdminPath(request.nextUrl.pathname)) {
            const login = NextResponse.redirect(new URL(ADMIN_LOGIN_PATH, request.url));
            for (const cookie of response.cookies.getAll()) login.cookies.set(cookie);
            response = login;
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
