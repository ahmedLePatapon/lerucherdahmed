import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/cron/quotidien/route";
import { runDailyTasks } from "@/lib/dailyTasks";
import type { EmailMessage, OrderMailConfig } from "@/lib/orderEmail";
import { MemoryOrderStore } from "@/lib/orderStore/memory";
import { sampleOrder } from "../support/fixtures";

// Vendredi 25 décembre 2026, 18 h à Paris : les rappels concernent samedi 26.
const NOW = new Date("2026-12-25T17:00:00Z");
const config: OrderMailConfig = { from: "Rucher <r@example.fr>", sellerAddress: "rucher@example.fr", dryRun: false };

async function confirmed(store: MemoryOrderStore, date: string) {
    const { order, tokenHash, ipHash } = sampleOrder({ date });
    const created = new Date(NOW.getTime() - 3_600_000);
    await store.createPendingOrder({ order, tokenHash, ipHash, now: created, tokenExpiresAt: NOW });
    await store.confirm(tokenHash, created, 10);
    return order;
}

describe("tâche quotidienne", () => {
    it("envoie un rappel par commande de demain, puis le récapitulatif au Rucher", async () => {
        const store = new MemoryOrderStore();
        const tomorrow = await confirmed(store, "2026-12-26");
        await confirmed(store, "2026-12-27");
        const sent: EmailMessage[] = [];

        const report = await runDailyTasks(store, config, NOW, async (message) => {
            sent.push(message);
        });

        expect(report).toMatchObject({ date: "2026-12-26", reminders: { sent: 1, failed: 0 }, summarySent: true, errors: [] });
        expect(sent.map((message) => message.to)).toEqual([tomorrow.customer.email, "rucher@example.fr"]);
        expect(sent[0].subject).toContain(`Rappel : votre commande ${tomorrow.reference}`);
        expect(sent[1].subject).toBe("À préparer pour samedi 26 décembre 2026 : 1 commande");
        expect(sent[1].text).toContain("https://lerucherdahmed.fr/admin/preparation?date=2026-12-26");

        // Une seconde exécution le même jour ne renvoie pas de rappel.
        const again = await runDailyTasks(store, config, NOW, async () => {});
        expect(again.reminders).toEqual({ sent: 0, failed: 0 });
    });

    it("garde le rappel pour la fois suivante si l'envoi échoue", async () => {
        const store = new MemoryOrderStore();
        await confirmed(store, "2026-12-26");

        const failed = await runDailyTasks(store, config, NOW, async (message) => {
            if (message.subject.startsWith("Rappel")) throw new Error("Resend indisponible");
        });
        expect(failed.reminders).toEqual({ sent: 0, failed: 1 });
        expect(failed.errors).toContain("envoi de rappels");

        const retried = await runDailyTasks(store, config, NOW, async () => {});
        expect(retried.reminders).toEqual({ sent: 1, failed: 0 });
    });

    it("n'envoie rien sans commande demain, mais purge quand même", async () => {
        const store = new MemoryOrderStore();
        const { order, tokenHash, ipHash } = sampleOrder();
        await store.createPendingOrder({
            order,
            tokenHash,
            ipHash,
            now: new Date(NOW.getTime() - 72 * 3_600_000),
            tokenExpiresAt: NOW,
        });
        const send = vi.fn();

        const report = await runDailyTasks(store, config, NOW, send);
        expect(send).not.toHaveBeenCalled();
        expect(report.summarySent).toBe(false);
        expect(report.purge).toEqual({ deleted: 1, ipCleared: 0, anonymized: 0, withdrawals: 0 });
    });
});

describe("route de la tâche quotidienne", () => {
    afterEach(() => vi.unstubAllEnvs());
    const call = (authorization?: string) =>
        GET(new Request("http://localhost/api/cron/quotidien", { headers: authorization ? { authorization } : {} }));

    it("refuse un appel sans le bon secret", async () => {
        vi.stubEnv("CRON_SECRET", "secret-de-test");
        expect((await call()).status).toBe(401);
        expect((await call("Bearer autre-secret")).status).toBe(401);
        expect((await call("secret-de-test")).status).toBe(401);
    });

    it("refuse tout appel si CRON_SECRET n'est pas défini", async () => {
        vi.stubEnv("CRON_SECRET", "");
        expect((await call("Bearer ")).status).toBe(401);
    });

    it("lance la tâche avec le bon secret", async () => {
        vi.stubEnv("CRON_SECRET", "secret-de-test");
        vi.stubEnv("ORDER_EMAIL_DRY_RUN", "1");
        const response = await call("Bearer secret-de-test");
        expect(response.status).toBe(200);
        expect(await response.json()).toMatchObject({ reminders: { failed: 0 }, errors: [] });
    });
});
