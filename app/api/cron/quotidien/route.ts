import { createHash, timingSafeEqual } from "node:crypto";
import { runDailyTasks } from "@/lib/dailyTasks";
import { orderMailConfig } from "@/lib/orderEmail";
import { getOrderStore } from "@/lib/orderStore";

export const dynamic = "force-dynamic";

/** Comparaison en temps constant : la réponse ne trahit pas le secret, caractère par caractère. */
function sameSecret(received: string, expected: string): boolean {
    const digest = (value: string) => createHash("sha256").update(value).digest();
    return timingSafeEqual(digest(received), digest(expected));
}

/**
 * Tâche quotidienne, appelée par Vercel (vercel.json) avec l'en-tête
 * « Authorization: Bearer CRON_SECRET ». Sans ce secret : 401.
 */
export async function GET(request: Request): Promise<Response> {
    const secret = process.env.CRON_SECRET;
    const authorization = request.headers.get("authorization") ?? "";
    if (!secret || !sameSecret(authorization, `Bearer ${secret}`)) {
        return Response.json({ error: "non autorisé" }, { status: 401 });
    }

    const store = getOrderStore();
    if (!store) {
        console.error("[tâche quotidienne] Supabase n'est pas configuré.");
        return Response.json({ error: "base de données non configurée" }, { status: 503 });
    }

    const report = await runDailyTasks(store, orderMailConfig());
    // Une erreur renvoie 500 : elle apparaît dans les journaux de Vercel.
    return Response.json(report, { status: report.errors.length > 0 ? 500 : 200 });
}
