import { preparationSheet } from "@/lib/admin/orders";
import { dailySummaryEmail, reminderEmail, sendEmail, type EmailMessage, type OrderMailConfig } from "@/lib/orderEmail";
import type { OrderStore, PurgeResult } from "@/lib/orderStore/types";
import { addDays, parisToday } from "@/lib/parisTime";
import { SITE_URL } from "@/lib/seo";

export interface DailyReport {
    /** Date de retrait concernée par les rappels : demain. */
    date: string;
    reminders: { sent: number; failed: number };
    /** Récapitulatif envoyé au Rucher (false s'il n'y a pas de commande demain). */
    summarySent: boolean;
    purge: PurgeResult | null;
    errors: string[];
}

/**
 * Tâche quotidienne (cron Vercel, en fin d'après-midi) :
 * 1. rappel aux clients qui retirent leur commande demain ;
 * 2. récapitulatif de préparation au Rucher ;
 * 3. purge des données personnelles.
 * Chaque étape continue même si la précédente a échoué. L'appel régulier à
 * la base empêche aussi le projet Supabase gratuit d'être mis en pause.
 */
export async function runDailyTasks(
    store: OrderStore,
    config: OrderMailConfig,
    now: Date = new Date(),
    send: (message: EmailMessage, config: OrderMailConfig) => Promise<void> = sendEmail
): Promise<DailyReport> {
    const date = addDays(parisToday(now), 1);
    const report: DailyReport = { date, reminders: { sent: 0, failed: 0 }, summarySent: false, purge: null, errors: [] };

    try {
        const orders = await store.listOrders({ from: date, to: date, statuses: ["confirmee"] });

        for (const order of orders) {
            // Réserver l'envoi d'abord : si la tâche tourne deux fois, un seul rappel part.
            if (order.reminderSentAt || !(await store.setReminderSent(order.id, now))) continue;
            try {
                await send(reminderEmail(order, config.sellerAddress), config);
                report.reminders.sent += 1;
            } catch (error) {
                report.reminders.failed += 1;
                console.error(`[tâche quotidienne] rappel de ${order.reference} non envoyé`, error);
                await store.setReminderSent(order.id, null);
            }
        }

        if (orders.length > 0) {
            const sheetUrl = `${SITE_URL}/admin/preparation?date=${date}`;
            await send(dailySummaryEmail(date, preparationSheet(orders), config.sellerAddress, sheetUrl), config);
            report.summarySent = true;
        }
    } catch (error) {
        console.error("[tâche quotidienne] rappels et récapitulatif", error);
        report.errors.push("rappels");
    }

    try {
        report.purge = await store.purge(now);
    } catch (error) {
        console.error("[tâche quotidienne] purge", error);
        report.errors.push("purge");
    }

    if (report.reminders.failed > 0) report.errors.push("envoi de rappels");
    return report;
}
