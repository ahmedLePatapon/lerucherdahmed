import { describe, expect, it } from "vitest";
import { seedProducts } from "@/lib/data/products";
import { refusedReviewEmail, reviewRequestEmail, sellerReviewEmail } from "@/lib/orderEmail";
import { averageRating, canReview, formatRating, publicAuthor, validateReviews, type StoredReview } from "@/lib/reviews";
import { productJsonLd } from "@/lib/structuredData";
import { sampleOrder } from "../support/fixtures";

const LINES = [
    { slug: "acacia", name: "Miel d'Acacia" },
    { slug: "colza", name: "Miel de Colza" },
];

function form(values: Record<string, string>): FormData {
    const data = new FormData();
    for (const [name, value] of Object.entries({ author: "Camille M.", ...values })) data.set(name, value);
    return data;
}

const review: StoredReview = {
    id: "1",
    productSlug: "acacia",
    productName: "Miel d'Acacia",
    rating: 4,
    comment: "Doux <b>et</b> parfumé",
    author: "Camille M.",
    status: "publiee",
    refusalReason: null,
    pickupDate: "2026-12-26",
    createdAt: new Date("2026-12-27T09:00:00Z"),
    publishedAt: new Date("2026-12-28T09:00:00Z"),
    order: { reference: "RA-261223-ABCD", customerName: "Camille Martin", customerEmail: "camille@example.fr" },
};

describe("validateReviews", () => {
    it("ne garde que les miels notés", () => {
        expect(validateReviews(form({ "rating-acacia": "2", "comment-acacia": " Trop liquide. " }), LINES)).toEqual({
            ok: true,
            reviews: [
                { productSlug: "acacia", productName: "Miel d'Acacia", rating: 2, comment: "Trop liquide.", author: "Camille M." },
            ],
        });
    });

    it("ignore un miel qui n'est pas dans la commande", () => {
        expect(validateReviews(form({ "rating-autre": "5" }), LINES)).toEqual({
            ok: false,
            errors: { form: "Donnez une note à au moins un miel." },
        });
    });

    it.each(["0", "6", "4.5", "abc", ""])("refuse la note « %s »", (rating) => {
        const result = validateReviews(form({ "rating-acacia": rating, "comment-acacia": "Bon" }), LINES);
        expect(result).toMatchObject({ ok: false, errors: { "rating-acacia": expect.any(String) } });
    });

    it("refuse un lien, un commentaire trop long ou un nom vide", () => {
        const result = validateReviews(
            form({
                author: " ",
                "rating-acacia": "5",
                "comment-acacia": "Voir https://spam.example",
                "rating-colza": "5",
                "comment-colza": "a".repeat(1001),
            }),
            LINES
        );
        expect(result.ok).toBe(false);
        expect(!result.ok && Object.keys(result.errors).sort()).toEqual(["author", "comment-acacia", "comment-colza"]);
    });
});

describe("lien d'avis", () => {
    const requested = new Date("2026-12-27T09:00:00Z");
    const after = (days: number) => new Date(requested.getTime() + days * 86_400_000);

    it("sert 90 jours, tant que la commande reste retirée", () => {
        const order = { status: "retiree" as const, reviewRequestedAt: requested };
        expect(canReview(order, after(89))).toBe(true);
        expect(canReview(order, after(90))).toBe(false);
        expect(canReview({ ...order, status: "confirmee" }, after(1))).toBe(false);
        expect(canReview({ ...order, reviewRequestedAt: null }, after(1))).toBe(false);
    });
});

describe("affichage", () => {
    it("propose le prénom et l'initiale du nom", () => {
        expect(publicAuthor("Camille Martin")).toBe("Camille M.");
        expect(publicAuthor("  Jean-Pierre de la Tour ")).toBe("Jean-Pierre T.");
        expect(publicAuthor("Zoé")).toBe("Zoé");
    });

    it("calcule la moyenne au dixième", () => {
        expect(averageRating([])).toBeNull();
        expect(formatRating(averageRating([{ rating: 5 }, { rating: 4 }, { rating: 4 }])!)).toBe("4,3");
    });

    it("donne la note aux moteurs de recherche seulement s'il y a des avis", () => {
        expect(productJsonLd(seedProducts[0] as never)).not.toHaveProperty("aggregateRating");
        const data = productJsonLd(seedProducts[0] as never, [review]);
        expect(data).toMatchObject({ aggregateRating: { ratingValue: 4, reviewCount: 1 } });
        expect(JSON.stringify(data)).not.toContain("camille@example.fr");
    });
});

describe("e-mails d'avis", () => {
    const { order } = sampleOrder();

    it("envoie le lien personnel au client", () => {
        const email = reviewRequestEmail(order, "https://exemple.fr/avis?t=abc", "rucher@example.fr");
        expect(email.to).toBe(order.customer.email);
        expect(email.text).toContain("https://exemple.fr/avis?t=abc");
        expect(email.html).toContain('href="https://exemple.fr/avis?t=abc"');
        expect(email.text).toContain("bon ou mauvais");
    });

    it("prévient le Rucher, en échappant le texte du client", () => {
        const email = sellerReviewEmail(order, [review], "rucher@example.fr", "https://exemple.fr/admin/avis");
        expect(email.text).toContain("Miel d'Acacia : 4/5");
        expect(email.html).not.toContain("<b>et</b>");
    });

    it("donne au client le motif d'un refus", () => {
        const email = refusedReviewEmail(review, "publicite", "rucher@example.fr");
        expect(email.to).toBe("camille@example.fr");
        expect(email.text).toContain("il contient de la publicité");
    });
});
