import { afterEach, describe, expect, it, vi } from "vitest";
import { sendContactMessage } from "@/app/(public)/contact/actions";
import { HONEYPOT_FIELD, STARTED_AT_FIELD } from "@/lib/antiSpam";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));

function contactForm(overrides: Record<string, string> = {}): FormData {
    const form = new FormData();
    const fields = {
        name: "Camille <b>Martin</b>",
        email: "camille@example.fr",
        message: "Bonjour,\nune visite est-elle possible ?",
        [STARTED_AT_FIELD]: String(Date.now() - 10_000),
        ...overrides,
    };
    for (const [name, value] of Object.entries(fields)) form.set(name, value);
    return form;
}

/** Vrais envois simulés : chaque appel à Resend reçoit ce statut. */
function stubResend(status: number) {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("ORDER_EMAIL_DRY_RUN", "0");
    const calls = vi.fn<(url: string, init: { body: string }) => Promise<Response>>(async () => new Response("{}", { status }));
    vi.stubGlobal("fetch", calls);
    return calls;
}

afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe("formulaire de contact", () => {
    it("écrit au Rucher, avec une réponse directe au visiteur", async () => {
        const calls = stubResend(200);
        expect(await sendContactMessage({ status: "idle" }, contactForm())).toEqual({ status: "sent", email: "camille@example.fr" });
        expect(calls).toHaveBeenCalledOnce();
        const sent = JSON.parse(calls.mock.calls[0][1].body);
        expect(sent).toMatchObject({ to: ["contact@lerucherdahmed.fr"], reply_to: "camille@example.fr" });
        expect(sent.text).toContain("une visite est-elle possible ?");
        expect(sent.html).toContain("Camille &lt;b&gt;Martin&lt;/b&gt;");
    });

    it("donne l'adresse e-mail si l'envoi échoue", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        stubResend(500);
        expect(await sendContactMessage({ status: "idle" }, contactForm())).toMatchObject({
            status: "error",
            message: expect.stringContaining("contact@lerucherdahmed.fr"),
        });
    });

    it("signale les champs mal remplis", async () => {
        const calls = stubResend(200);
        const state = await sendContactMessage({ status: "idle" }, contactForm({ name: "", email: "camille", message: " " }));
        expect(state.status === "invalid" && Object.keys(state.errors).sort()).toEqual(["email", "message", "name"]);
        expect(calls).not.toHaveBeenCalled();
    });

    it("ignore les robots", async () => {
        vi.spyOn(console, "warn").mockImplementation(() => {});
        const calls = stubResend(200);
        const traps: Record<string, string>[] = [{ [HONEYPOT_FIELD]: "x" }, { [STARTED_AT_FIELD]: String(Date.now()) }];
        for (const trap of traps) {
            expect((await sendContactMessage({ status: "idle" }, contactForm(trap))).status).toBe("error");
        }
        expect(calls).not.toHaveBeenCalled();
    });
});
