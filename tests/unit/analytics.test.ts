import { describe, expect, it } from "vitest";
import { anonymizeVisit } from "@/lib/analytics";

describe("anonymizeVisit", () => {
    it("retire le jeton des liens reçus par e-mail", () => {
        const event = { type: "pageview", url: "https://lerucherdahmed.fr/commander/annuler?t=secret#haut" };
        expect(anonymizeVisit(event)).toEqual({ type: "pageview", url: "https://lerucherdahmed.fr/commander/annuler" });
    });

    it("ne mesure pas l'administration", () => {
        expect(anonymizeVisit({ url: "https://lerucherdahmed.fr/admin" })).toBeNull();
        expect(anonymizeVisit({ url: "https://lerucherdahmed.fr/admin/connexion/lien?token_hash=secret" })).toBeNull();
        expect(anonymizeVisit({ url: "https://lerucherdahmed.fr/administration-du-miel" })).not.toBeNull();
    });
});
