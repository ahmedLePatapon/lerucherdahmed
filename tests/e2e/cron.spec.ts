import { expect, test } from "@playwright/test";
import { CRON_TEST_SECRET } from "./testSecrets";

test.describe("tâche quotidienne", () => {
    test("refuse un appel sans le secret", async ({ request }) => {
        expect((await request.get("/api/cron/quotidien")).status()).toBe(401);
        const wrong = await request.get("/api/cron/quotidien", { headers: { authorization: "Bearer mauvais" } });
        expect(wrong.status()).toBe(401);
    });

    test("s'exécute avec le secret de Vercel", async ({ request }) => {
        const response = await request.get("/api/cron/quotidien", {
            headers: { authorization: `Bearer ${CRON_TEST_SECRET}` },
        });
        expect(response.status()).toBe(200);
        expect(await response.json()).toMatchObject({ reminders: { failed: 0 }, errors: [] });
    });
});
