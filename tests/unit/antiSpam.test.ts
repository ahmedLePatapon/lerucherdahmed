import { describe, expect, it, vi } from "vitest";
import { RateLimiter, clientIp, containsLink, submittedTooFast, verifyTurnstile } from "@/lib/antiSpam";

describe("submittedTooFast", () => {
    const now = 1_000_000;

    it("refuse un envoi en moins de 3 secondes", () => {
        expect(submittedTooFast(String(now - 1_000), now)).toBe(true);
        expect(submittedTooFast(String(now - 5_000), now)).toBe(false);
    });

    it("refuse un formulaire sans heure d'ouverture valable", () => {
        expect(submittedTooFast(null, now)).toBe(true);
        expect(submittedTooFast("", now)).toBe(true);
        expect(submittedTooFast("abc", now)).toBe(true);
    });
});

describe("containsLink", () => {
    it.each(["https://spam.example", "voir www.promo.fr", "gagnez sur casino.xyz", "HTTP://X.RU"])(
        "détecte « %s »",
        (text) => expect(containsLink(text)).toBe(true)
    );

    it.each(["Camille Martin", "Jean-Pierre O'Neil", "Je passerai vers 9 h. Merci !", "2 pots svp"])(
        "accepte « %s »",
        (text) => expect(containsLink(text)).toBe(false)
    );
});

describe("RateLimiter", () => {
    it("bloque au-delà de la limite puis libère après la fenêtre", () => {
        const limiter = new RateLimiter(2, 60_000);
        limiter.record("ip", 0);
        expect(limiter.isLimited("ip", 1_000)).toBe(false);
        limiter.record("ip", 1_000);
        expect(limiter.isLimited("ip", 2_000)).toBe(true);
        expect(limiter.isLimited("autre-ip", 2_000)).toBe(false);
        expect(limiter.isLimited("ip", 60_500)).toBe(false);
    });
});

describe("clientIp", () => {
    const headers = (values: Record<string, string>) => ({ get: (name: string) => values[name] ?? null });

    it("prend la première adresse de x-forwarded-for", () => {
        expect(clientIp(headers({ "x-forwarded-for": "203.0.113.5, 10.0.0.1" }))).toBe("203.0.113.5");
    });

    it("se rabat sur x-real-ip", () => {
        expect(clientIp(headers({ "x-real-ip": "203.0.113.9" }))).toBe("203.0.113.9");
        expect(clientIp(headers({}))).toBe("inconnue");
    });
});

describe("verifyTurnstile", () => {
    it("valide le jeton auprès de Cloudflare", async () => {
        const fetchMock = vi.fn().mockResolvedValue(Response.json({ success: true }));
        expect(await verifyTurnstile("jeton", "secret", "203.0.113.5", fetchMock)).toBe(true);

        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe("https://challenges.cloudflare.com/turnstile/v0/siteverify");
        expect(Object.fromEntries(init.body)).toEqual({ secret: "secret", response: "jeton", remoteip: "203.0.113.5" });
    });

    it("refuse un jeton absent, rejeté ou une erreur réseau", async () => {
        expect(await verifyTurnstile("", "secret", "ip", vi.fn())).toBe(false);
        expect(await verifyTurnstile("x", "secret", "ip", vi.fn().mockResolvedValue(Response.json({ success: false })))).toBe(false);
        expect(await verifyTurnstile("x", "secret", "ip", vi.fn().mockRejectedValue(new Error("réseau")))).toBe(false);
    });
});
