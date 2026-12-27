import { createClient } from "@supabase/supabase-js";
import { ADMIN_TEST_EMAIL } from "./testSecrets";
import { adminClient, ensureAdminUser, removeAuthenticators, supabaseTestSecretKey, supabaseTestUrl } from "./adminSession";
import { authenticatorCode } from "./totp";

/**
 * Avec un Supabase local (npm run test:e2e:db) : le compte d'administration de
 * test reçoit une application d'authentification neuve, dont la clé est passée
 * aux tests (ADMIN_TEST_TOTP_SECRET) pour calculer les codes.
 */
export default async function globalSetup() {
    const publishableKey = process.env.SUPABASE_TEST_ANON_KEY;
    if (!supabaseTestUrl || !supabaseTestSecretKey || !publishableKey) return;

    await ensureAdminUser();
    await removeAuthenticators(ADMIN_TEST_EMAIL);

    // Une session ordinaire (première étape), comme après le lien reçu par e-mail.
    const { data: link, error: linkError } = await adminClient().auth.admin.generateLink({ type: "magiclink", email: ADMIN_TEST_EMAIL });
    if (linkError || !link.properties) throw linkError ?? new Error("lien de connexion non généré");
    const user = createClient(supabaseTestUrl, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { error: signInError } = await user.auth.verifyOtp({ token_hash: link.properties.hashed_token, type: "magiclink" });
    if (signInError) throw signInError;

    const { data: factor, error: enrollError } = await user.auth.mfa.enroll({ factorType: "totp", friendlyName: "Tests e2e" });
    if (enrollError) throw enrollError;
    const { error: verifyError } = await user.auth.mfa.challengeAndVerify({ factorId: factor.id, code: authenticatorCode(factor.totp.secret) });
    if (verifyError) throw verifyError;

    process.env.ADMIN_TEST_TOTP_SECRET = factor.totp.secret;
}
