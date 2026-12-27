import { defineConfig, devices } from "@playwright/test";
import { ADMIN_TEST_EMAIL, ADMIN_TEST_NEW_EMAIL, CRON_TEST_SECRET } from "./tests/e2e/testSecrets";

const PORT = 3100;

/**
 * Tests de bout en bout sur le build de production.
 * Lancer `npm run build` avant `npm run test:e2e`.
 */
export default defineConfig({
    testDir: "tests/e2e",
    // Avec un Supabase local : application d'authentification du compte d'administration de test.
    globalSetup: "./tests/e2e/globalSetup.ts",
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 1 : 0,
    reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
    use: {
        baseURL: `http://localhost:${PORT}`,
        locale: "fr-FR",
        timezoneId: "Europe/Paris",
        trace: "retain-on-failure",
    },
    projects: [
        { name: "desktop", use: { ...devices["Desktop Chrome"] } },
        { name: "mobile", use: { ...devices["Pixel 7"] }, grep: /@mobile/ },
    ],
    webServer: {
        command: `npm run start -- --port ${PORT}`,
        url: `http://localhost:${PORT}`,
        reuseExistingServer: !process.env.CI,
        timeout: 60_000,
        env: {
            ORDER_EMAIL_DRY_RUN: "1",
            CRON_SECRET: CRON_TEST_SECRET,
            NEXT_TELEMETRY_DISABLED: "1",
            // Avec un Supabase local (npm run test:e2e:db), le site enregistre les commandes dans la base.
            ...(process.env.SUPABASE_TEST_URL && process.env.SUPABASE_TEST_SECRET_KEY
                ? {
                      NEXT_PUBLIC_SUPABASE_URL: process.env.SUPABASE_TEST_URL,
                      SUPABASE_SECRET_KEY: process.env.SUPABASE_TEST_SECRET_KEY,
                      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.SUPABASE_TEST_ANON_KEY ?? "",
                      ADMIN_EMAILS: `${ADMIN_TEST_EMAIL},${ADMIN_TEST_NEW_EMAIL}`,
                  }
                : {}),
        },
    },
});
