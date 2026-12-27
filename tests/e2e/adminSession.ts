import AxeBuilder from "@axe-core/playwright";
import { createClient } from "@supabase/supabase-js";
import { expect, type Page } from "@playwright/test";
import { ADMIN_TEST_EMAIL } from "./testSecrets";
import { authenticatorCode } from "./totp";

export const supabaseTestUrl = process.env.SUPABASE_TEST_URL;
export const supabaseTestSecretKey = process.env.SUPABASE_TEST_SECRET_KEY;

export function adminClient() {
    return createClient(supabaseTestUrl!, supabaseTestSecretKey!, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Crée un compte d'administration de test ; il existe déjà si les tests ont tourné sur cette base. */
export async function createAdminUser(email: string) {
    const { error } = await adminClient().auth.admin.createUser({ email, email_confirm: true });
    if (error && !/already/i.test(error.message)) throw error;
}

/** Le compte d'administration de test (son application d'authentification est enregistrée par globalSetup). */
export async function ensureAdminUser() {
    await createAdminUser(ADMIN_TEST_EMAIL);
}

/** Lien de connexion à usage unique, comme celui de l'e-mail, généré par Supabase. */
export async function loginLink(email = ADMIN_TEST_EMAIL) {
    const { data, error } = await adminClient().auth.admin.generateLink({ type: "magiclink", email });
    if (error || !data.properties) throw error ?? new Error("lien de connexion non généré");
    return `/admin/connexion/lien?token_hash=${data.properties.hashed_token}&type=magiclink`;
}

/** Retire les applications d'authentification d'un compte (comme depuis le tableau de bord Supabase). */
export async function removeAuthenticators(email: string) {
    const db = adminClient();
    const { data } = await db.auth.admin.listUsers({ perPage: 1000 });
    const user = data.users.find((candidate) => candidate.email === email);
    if (!user) return;
    const { data: factors } = await db.auth.admin.mfa.listFactors({ userId: user.id });
    for (const factor of factors?.factors ?? []) await db.auth.admin.mfa.deleteFactor({ userId: user.id, id: factor.id });
}

/** Clé de l'application d'authentification du compte de test, enregistrée par globalSetup. */
function testAuthenticatorCode() {
    const secret = process.env.ADMIN_TEST_TOTP_SECRET;
    if (!secret) throw new Error("ADMIN_TEST_TOTP_SECRET manquant : globalSetup n'a pas tourné.");
    return authenticatorCode(secret);
}

/** Ouvre le lien de connexion (première étape) ; la page arrive sur la saisie du code. */
export async function openLoginLink(page: Page, email = ADMIN_TEST_EMAIL) {
    // Supabase ne garde qu'un lien valable par compte : si un autre fichier de
    // tests, en parallèle, en a demandé un entre-temps, on recommence.
    for (let attempt = 1; ; attempt++) {
        await page.goto(await loginLink(email));
        await page.getByRole("button", { name: "Se connecter à l'administration" }).click();
        await page.waitForURL(/\/admin\/connexion\/code$|erreur=lien$/);
        if (!page.url().includes("erreur=lien") || attempt === 5) break;
        // Attente au hasard : deux fichiers de tests ne recommencent pas au même instant.
        await page.waitForTimeout(200 + Math.random() * 800);
    }
    await expect(page).toHaveURL(/\/admin\/connexion\/code$/);
}

/**
 * Se connecte à l'administration (lien puis code) ; la page arrive sur la liste
 * des commandes. Quand une session valide son code, Supabase ferme les sessions
 * du même compte restées à la première étape : si un autre fichier de tests, en
 * parallèle, vient de le faire, on recommence.
 */
export async function signIn(page: Page) {
    for (let attempt = 1; attempt <= 5; attempt++) {
        await openLoginLink(page);
        await page.getByLabel("Code à 6 chiffres").fill(testAuthenticatorCode(), { timeout: 5_000 }).catch(() => undefined);
        if (page.url().endsWith("/admin/connexion/code")) {
            await page.getByRole("button", { name: "Valider" }).click();
            await page.waitForURL(/\/admin(\/connexion(\?.*)?)?$/).catch(() => undefined);
        }
        if (new URL(page.url()).pathname === "/admin") break;
    }
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Commandes");
}

/** Aucune erreur d'accessibilité grave ou critique (WCAG 2.1 AA). */
export async function expectAccessible(page: Page) {
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical")).toEqual([]);
}
