import { afterEach, describe, expect, it, vi } from "vitest";
import { submitWithdrawal } from "@/app/(public)/retractation/actions";
import { HONEYPOT_FIELD, STARTED_AT_FIELD } from "@/lib/antiSpam";
import { getOrderStore } from "@/lib/orderStore";
import { refundDeadline, validateWithdrawal, withdrawalDeadline, withdrawalTiming } from "@/lib/withdrawals";
import type { StoredOrder } from "@/lib/orderStore/types";

vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": "203.0.113.7" }) }));

function declaration(overrides: Record<string, string> = {}): FormData {
    const form = new FormData();
    const fields = {
        name: "Camille  Martin",
        reference: "RA-000000-ZZZZ",
        email: "camille@example.fr",
        [STARTED_AT_FIELD]: String(Date.now() - 10_000),
        ...overrides,
    };
    for (const [name, value] of Object.entries(fields)) form.set(name, value);
    return form;
}

afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe("validateWithdrawal", () => {
    it("accepte une date à la place d'une référence perdue", () => {
        const { values, errors } = validateWithdrawal(declaration({ reference: "commande du 12 décembre" }));
        expect(errors).toEqual({});
        expect(values.name).toBe("Camille Martin");
    });

    it("refuse les champs vides et les liens", () => {
        const { errors } = validateWithdrawal(declaration({ name: "Gagnez sur www.arnaque.com", reference: "", email: "camille" }));
        expect(Object.keys(errors).sort()).toEqual(["email", "name", "reference"]);
    });
});

describe("délais", () => {
    const at = (date: string, status: StoredOrder["status"], createdAt: string) =>
        withdrawalTiming({ order: { status, pickup: { date } } as StoredOrder, createdAt: new Date(createdAt) });

    it("laisse 14 jours après le retrait, reportés au lundi si besoin", () => {
        expect(withdrawalDeadline("2026-12-15")).toBe("2026-12-29");
        // Retrait un samedi, puis un dimanche : le 14e jour tombe le week-end.
        expect(withdrawalDeadline("2026-12-05")).toBe("2026-12-21");
        expect(withdrawalDeadline("2026-12-06")).toBe("2026-12-21");
    });

    it("compare la déclaration à l'heure de Paris", () => {
        expect(at("2026-12-15", "retiree", "2026-12-29T22:59:00Z")).toBe("in_time");
        expect(at("2026-12-15", "retiree", "2026-12-29T23:00:00Z")).toBe("late");
        expect(at("2026-12-30", "confirmee", "2026-12-27T10:00:00Z")).toBe("before_pickup");
        expect(withdrawalTiming({ order: null, createdAt: new Date() })).toBe("unknown");
    });

    it("compte 14 jours pour rembourser", () => {
        expect(refundDeadline({ createdAt: new Date("2026-12-27T23:30:00Z") })).toBe("2027-01-11");
    });
});

describe("submitWithdrawal", () => {
    const mine = async (email: string) => (await getOrderStore()!.listWithdrawals()).filter((entry) => entry.email === email);

    /** Vrais envois simulés : chaque appel à Resend reçoit ce statut. */
    function stubResend(status: number) {
        vi.stubEnv("RESEND_API_KEY", "re_test");
        vi.stubEnv("ORDER_EMAIL_DRY_RUN", "0");
        const calls = vi.fn<(url: string, init: { body: string }) => Promise<Response>>(async () => new Response("{}", { status }));
        vi.stubGlobal("fetch", calls);
        return calls;
    }

    it("enregistre une référence inconnue et envoie les deux e-mails", async () => {
        const calls = stubResend(200);
        const state = await submitWithdrawal({ status: "idle" }, declaration({ email: "inconnue@example.fr" }));
        expect(state).toMatchObject({ status: "received", acknowledged: true });
        expect(calls.mock.calls.map(([, init]) => JSON.parse(init.body).to[0])).toContain("inconnue@example.fr");
        expect(calls).toHaveBeenCalledTimes(2);
        const [saved] = await mine("inconnue@example.fr");
        expect(saved).toMatchObject({ order: null, name: "Camille Martin" });
        expect(saved.acknowledgedAt).not.toBeNull();
    });

    it("garde la déclaration si l'accusé de réception ne part pas", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        stubResend(500);
        const state = await submitWithdrawal({ status: "idle" }, declaration({ email: "echec@example.fr" }));
        expect(state).toMatchObject({ status: "received", acknowledged: false });
        expect((await mine("echec@example.fr"))[0].acknowledgedAt).toBeNull();
    });

    it("limite les envois répétés, en donnant l'adresse e-mail à la place", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        stubResend(200);
        const send = () => submitWithdrawal({ status: "idle" }, declaration({ email: "repete@example.fr" }));
        for (let i = 0; i < 3; i++) await send();
        const last = await send();
        expect(last).toMatchObject({ status: "error", message: expect.stringContaining("contact@lerucherdahmed.fr") });
        expect((await mine("repete@example.fr")).length).toBeLessThanOrEqual(3);
    });

    it("ignore les robots", async () => {
        vi.spyOn(console, "warn").mockImplementation(() => {});
        const email = "robot@example.fr";
        expect((await submitWithdrawal({ status: "idle" }, declaration({ email, [HONEYPOT_FIELD]: "x" }))).status).toBe("error");
        expect((await submitWithdrawal({ status: "idle" }, declaration({ email, [STARTED_AT_FIELD]: String(Date.now()) }))).status).toBe("error");
        expect(await mine(email)).toEqual([]);
    });
});
