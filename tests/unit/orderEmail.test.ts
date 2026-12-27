import { describe, expect, it, vi } from "vitest";
import {
    cancelledOrderEmail,
    customerOrderEmail,
    dailySummaryEmail,
    reminderEmail,
    sellerCancellationEmail,
    sellerWithdrawalEmail,
    withdrawalReceiptEmail,
    orderMailConfig, sellerOrderEmail, sendEmail, verificationEmail } from "@/lib/orderEmail";
import { amountDue, formatPrice, type Order } from "@/lib/orders";

const order: Order = {
    reference: "RA-261223-ABCD",
    lines: [
        { slug: "acacia", name: "Miel d'Acacia", weight: "500g", unitPrice: 14, quantity: 2, total: 28 },
    ],
    total: 28,
    pickup: {
        point: {
            id: "marche",
            name: "Marché du samedi",
            address: "Place du marché",
        },
        date: "2026-12-26",
        slot: "09:00-09:30",
    },
    customer: {
        name: "Camille <b>Martin</b>",
        email: "camille@example.fr",
        phone: "06 12 34 56 78",
        note: "Merci & à samedi",
    },
};

describe("sellerOrderEmail", () => {
    const email = sellerOrderEmail(order, "rucher@example.fr");

    it("s'adresse au Rucher avec une réponse directe au client", () => {
        expect(email.to).toBe("rucher@example.fr");
        expect(email.replyTo).toBe("camille@example.fr");
        expect(email.subject).toContain("RA-261223-ABCD");
    });

    it("contient la commande, le retrait et les coordonnées", () => {
        expect(email.text).toContain("2 × Miel d'Acacia (500g)");
        expect(email.text).toContain("Marché du samedi");
        expect(email.text).toContain("samedi 26 décembre 2026, 9 h – 9 h 30");
        expect(email.text).toContain("06 12 34 56 78");
        expect(email.text).toContain("Merci & à samedi");
    });

    it("échappe le HTML saisi par le client", () => {
        expect(email.html).not.toContain("<b>Martin</b>");
        expect(email.html).toContain("Camille &lt;b&gt;Martin&lt;/b&gt;");
        expect(email.html).toContain("Merci &amp; à samedi");
    });
});

describe("customerOrderEmail", () => {
    const email = customerOrderEmail(order, "rucher@example.fr");

    it("confirme la commande au client avec les modalités de retrait et de paiement", () => {
        expect(email.to).toBe("camille@example.fr");
        expect(email.replyTo).toBe("rucher@example.fr");
        expect(email.text).toContain("RA-261223-ABCD");
        expect(email.text).toMatch(/Total à régler au retrait : 28,00\s€/);
        expect(email.text).toContain("Paiement au retrait");
        expect(email.text).toContain("https://lerucherdahmed.fr/cgv");
    });
});

describe("verificationEmail", () => {
    const link = "https://lerucherdahmed.fr/commander/confirmer?t=abc";
    const email = verificationEmail(order, link, "rucher@example.fr");

    it("envoie au client le lien de confirmation et le récapitulatif", () => {
        expect(email.to).toBe("camille@example.fr");
        expect(email.subject).toContain("Confirmez votre commande RA-261223-ABCD");
        expect(email.text).toContain(link);
        expect(email.html).toContain(`href="${link}"`);
        expect(email.text).toContain("2 × Miel d'Acacia (500g)");
        expect(email.text).toContain("24 heures");
    });

    it("ne reprend aucun texte libre saisi dans le formulaire", () => {
        for (const content of [email.subject, email.text, email.html]) {
            expect(content).not.toContain("Camille");
            expect(content).not.toContain("Martin");
            expect(content).not.toContain("Merci");
            expect(content).not.toContain("06 12 34 56 78");
        }
    });
});

describe("orderMailConfig", () => {
    it("n'envoie rien en développement sans clé", () => {
        expect(orderMailConfig({ NODE_ENV: "development" }).dryRun).toBe(true);
    });

    it("envoie en production quand la clé est présente", () => {
        const config = orderMailConfig({ NODE_ENV: "production", RESEND_API_KEY: "re_123", ORDER_EMAIL_TO: "a@b.fr" });
        expect(config).toMatchObject({ dryRun: false, apiKey: "re_123", sellerAddress: "a@b.fr" });
    });

    it("ne passe jamais silencieusement en dry run en production", () => {
        expect(orderMailConfig({ NODE_ENV: "production" }).dryRun).toBe(false);
        expect(orderMailConfig({ NODE_ENV: "production", ORDER_EMAIL_DRY_RUN: "1" }).dryRun).toBe(true);
    });
});

describe("sendEmail", () => {
    const message = sellerOrderEmail(order, "rucher@example.fr");

    it("appelle l'API Resend", async () => {
        const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
        await sendEmail(message, { apiKey: "re_123", from: "Rucher <c@x.fr>", sellerAddress: "", dryRun: false }, fetchMock);

        expect(fetchMock).toHaveBeenCalledOnce();
        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe("https://api.resend.com/emails");
        expect(init.headers.Authorization).toBe("Bearer re_123");
        expect(JSON.parse(init.body)).toMatchObject({
            from: "Rucher <c@x.fr>",
            to: ["rucher@example.fr"],
            reply_to: "camille@example.fr",
        });
    });

    it("signale un refus de Resend", async () => {
        const fetchMock = vi.fn().mockResolvedValue(new Response("domaine non vérifié", { status: 403 }));
        await expect(
            sendEmail(message, { apiKey: "re_123", from: "x", sellerAddress: "", dryRun: false }, fetchMock)
        ).rejects.toThrow(/403/);
    });

    it("échoue sans clé hors dry run, et n'appelle rien en dry run", async () => {
        const fetchMock = vi.fn();
        await expect(sendEmail(message, { from: "x", sellerAddress: "", dryRun: false }, fetchMock)).rejects.toThrow(
            /RESEND_API_KEY/
        );
        vi.spyOn(console, "info").mockImplementation(() => {});
        await sendEmail(message, { from: "x", sellerAddress: "", dryRun: true }, fetchMock);
        expect(fetchMock).not.toHaveBeenCalled();
    });
});

describe("cancelledOrderEmail", () => {
    const email = cancelledOrderEmail(order, "rucher@example.fr");

    it("prévient le client, avec une réponse au Rucher", () => {
        expect(email.to).toBe("camille@example.fr");
        expect(email.replyTo).toBe("rucher@example.fr");
        expect(email.subject).toBe("Commande RA-261223-ABCD annulée — Le Rucher d'Ahmed");
        expect(email.text).toContain("prévue le samedi 26 décembre 2026 (9 h – 9 h 30) au Marché du samedi, est annulée");
        expect(email.text).toContain("Vous n'avez rien à régler.");
        expect(email.text).toContain("2 × Miel d'Acacia (500g)");
    });

    it("échappe le nom du client dans la version HTML", () => {
        expect(email.html).toContain("Camille &lt;b&gt;Martin&lt;/b&gt;");
        expect(email.html).not.toContain("<b>Martin</b>");
    });
});

describe("lien d'annulation dans la confirmation", () => {
    it("donne la limite et le lien quand il existe", () => {
        const email = customerOrderEmail(order, "rucher@example.fr", "https://lerucherdahmed.fr/commander/annuler?t=abc");
        expect(email.text).toContain("annuler votre commande en ligne jusqu'au vendredi 25 décembre à 9 h :");
        expect(email.text).toContain("https://lerucherdahmed.fr/commander/annuler?t=abc");
        expect(email.html).toContain('href="https://lerucherdahmed.fr/commander/annuler?t=abc"');
    });

    it("n'en parle pas sans lien", () => {
        expect(customerOrderEmail(order, "rucher@example.fr").text).not.toContain("annuler");
    });
});

describe("reminderEmail", () => {
    const email = reminderEmail(order, "rucher@example.fr");

    it("rappelle le retrait au client", () => {
        expect(email.to).toBe("camille@example.fr");
        expect(email.subject).toContain("vous attend demain");
        expect(email.text).toContain("samedi 26 décembre 2026, 9 h – 9 h 30");
        expect(email.html).toContain("Camille &lt;b&gt;Martin&lt;/b&gt;");
    });
});

describe("rétractation", () => {
    const declaration = {
        name: "Camille <b>Martin</b>",
        reference: "RA-261223-ABCD",
        email: "camille@example.fr",
        now: new Date("2026-12-27T13:05:00Z"),
    };

    it("accuse réception avec le contenu, la date et l'heure de Paris", () => {
        const email = withdrawalReceiptEmail(declaration, "rucher@example.fr");
        expect(email.to).toBe("camille@example.fr");
        expect(email.replyTo).toBe("rucher@example.fr");
        expect(email.text).toContain("Commande : RA-261223-ABCD");
        expect(email.text).toMatch(/dimanche 27 décembre 2026 à 14:05/);
        expect(email.html).toContain("Camille &lt;b&gt;Martin&lt;/b&gt;");
    });

    it("prévient le Rucher, avec une réponse directe au client", () => {
        const email = sellerWithdrawalEmail(declaration, "rucher@example.fr");
        expect(email.to).toBe("rucher@example.fr");
        expect(email.replyTo).toBe("camille@example.fr");
        expect(email.text).toContain("/admin/retractations");
    });

    it("donne le lien de rétractation dans la confirmation de commande", () => {
        const email = customerOrderEmail(order, "rucher@example.fr");
        const link = "https://lerucherdahmed.fr/retractation?commande=RA-261223-ABCD";
        expect(email.text).toContain(`Renoncer au contrat ici : ${link}`);
        expect(email.html).toContain(`href="${link}"`);
    });
});

describe("remise", () => {
    const total = formatPrice(order.total);
    const due = formatPrice(amountDue({ total: order.total, discountPercent: 10 }));

    it("annonce au client le montant remisé, dans le texte et en HTML", () => {
        const email = reminderEmail({ ...order, discountPercent: 10 }, "rucher@example.fr");
        expect(due).not.toBe(total);
        expect(email.text).toContain(`Total de la commande : ${total}`);
        expect(email.text).toContain("Remise de 10 % : - ");
        expect(email.text).toContain(`Total à régler au retrait : ${due}`);
        expect(email.html).toContain(due);
    });

    it("n'en parle pas sans remise", () => {
        const email = reminderEmail({ ...order, discountPercent: 0 }, "rucher@example.fr");
        expect(email.text).toContain(`Total à régler au retrait : ${total}`);
        expect(email.text).not.toContain("Remise");
    });
});

describe("sellerCancellationEmail", () => {
    it("prévient le Rucher, avec une réponse directe au client", () => {
        const email = sellerCancellationEmail(order, "rucher@example.fr");
        expect(email.to).toBe("rucher@example.fr");
        expect(email.replyTo).toBe("camille@example.fr");
        expect(email.subject).toContain("RA-261223-ABCD annulée par le client");
        expect(email.html).not.toContain("<b>Martin</b>");
    });
});

describe("dailySummaryEmail", () => {
    it("liste les pots à préparer et les commandes par créneau", () => {
        const stored = { ...order, id: "1", status: "confirmee" as const, createdAt: new Date(), confirmedAt: null, tokenExpiresAt: null, reminderSentAt: null, reviewRequestedAt: null, discountPercent: 0 };
        const email = dailySummaryEmail(
            "2026-12-26",
            [
                {
                    point: order.pickup.point,
                    totals: [{ slug: "acacia", name: "Miel d'Acacia", weight: "500g", quantity: 2 }],
                    jars: 2,
                    amount: 28,
                    slots: [{ slot: "09:00-09:30", orders: [stored] }],
                },
            ],
            "rucher@example.fr",
            "https://lerucherdahmed.fr/admin/preparation?date=2026-12-26"
        );
        expect(email.subject).toBe("À préparer pour samedi 26 décembre 2026 : 1 commande");
        expect(email.text).toContain("- 2 × Miel d'Acacia (500g)");
        expect(email.text).toContain("RA-261223-ABCD · Camille <b>Martin</b> · 06 12 34 56 78");
        expect(email.html).toContain("Camille &lt;b&gt;Martin&lt;/b&gt;");
    });
});

