import AxeBuilder from "@axe-core/playwright";
import { createClient } from "@supabase/supabase-js";
import { expect, type Page } from "@playwright/test";
import { ADMIN_TEST_EMAIL } from "./testSecrets";

export const supabaseTestUrl = process.env.SUPABASE_TEST_URL;
export const supabaseTestSecretKey = process.env.SUPABASE_TEST_SECRET_KEY;

function adminClient() {
    return createClient(supabaseTestUrl!, supabaseTestSecretKey!, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Crée le compte d'administration de test ; il existe déjà si les tests ont tourné sur cette base. */
export async function ensureAdminUser() {
    const { error } = await adminClient().auth.admin.createUser({ email: ADMIN_TEST_EMAIL, email_confirm: true });
    if (error && !/already/i.test(error.message)) throw error;
}

/** Lien de connexion à usage unique, comme celui de l'e-mail, généré par Supabase. */
export async function loginLink() {
    const { data, error } = await adminClient().auth.admin.generateLink({ type: "magiclink", email: ADMIN_TEST_EMAIL });
    if (error || !data.properties) throw error ?? new Error("lien de connexion non généré");
    return `/admin/connexion/lien?token_hash=${data.properties.hashed_token}&type=magiclink`;
}

/**
 * Se connecte à l'administration ; la page arrive sur la liste des commandes.
 * Supabase ne garde qu'un lien valable par compte : si un autre fichier de
 * tests, en parallèle, en a demandé un entre-temps, on recommence.
 */
export async function signIn(page: Page) {
    for (let attempt = 1; ; attempt++) {
        await page.goto(await loginLink());
        await page.getByRole("button", { name: "Se connecter à l'administration" }).click();
        await page.waitForURL(/\/admin(\/connexion\?erreur=lien)?$/);
        if (!page.url().includes("erreur=lien") || attempt === 5) break;
    }
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Commandes");
}

/** Aucune erreur d'accessibilité grave ou critique (WCAG 2.1 AA). */
export async function expectAccessible(page: Page) {
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical")).toEqual([]);
}
