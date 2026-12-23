import { contactInfo } from "@/lib/data/contact";
import { formatPickupDate, formatSlot } from "@/lib/data/pickup";
import { salesTerms } from "@/lib/data/sales";
import { formatPrice, type Order } from "@/lib/orders";
import { SITE_NAME, SITE_URL } from "@/lib/seo";

export interface EmailMessage {
    to: string;
    replyTo: string;
    subject: string;
    text: string;
    html: string;
}

function escapeHtml(value: string): string {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function pickupSummary(order: Order): string[] {
    const { point, date, slot } = order.pickup;
    return [
        `Retrait : ${point.name}`,
        `Adresse : ${point.address}`,
        `Date : ${formatPickupDate(date)}, ${formatSlot(slot)}`,
    ];
}

function linesAsText(order: Order): string[] {
    return [
        ...order.lines.map(
            (line) => `- ${line.quantity} × ${line.name} (${line.weight}) : ${formatPrice(line.total)}`
        ),
        `Total à régler au retrait : ${formatPrice(order.total)}`,
    ];
}

function linesAsHtml(order: Order): string {
    const rows = order.lines
        .map(
            (line) =>
                `<tr><td style="padding:4px 12px 4px 0">${line.quantity} × ${escapeHtml(line.name)} (${escapeHtml(line.weight)})</td>` +
                `<td style="padding:4px 0;text-align:right">${formatPrice(line.total)}</td></tr>`
        )
        .join("");
    return (
        `<table style="border-collapse:collapse">${rows}` +
        `<tr><td style="padding:8px 12px 4px 0;font-weight:bold">Total à régler au retrait</td>` +
        `<td style="padding:8px 0 4px;text-align:right;font-weight:bold">${formatPrice(order.total)}</td></tr></table>`
    );
}

function paragraphs(lines: string[]): string {
    return lines.map((line) => `<p style="margin:0 0 6px">${escapeHtml(line)}</p>`).join("");
}

/** E-mail envoyé au Rucher pour chaque nouvelle commande. */
export function sellerOrderEmail(order: Order, to: string): EmailMessage {
    const { customer } = order;
    const customerLines = [
        `Client : ${customer.name}`,
        `E-mail : ${customer.email}`,
        `Téléphone : ${customer.phone}`,
    ];
    const note = customer.note ? [`Message : ${customer.note}`] : [];

    return {
        to,
        replyTo: customer.email,
        subject: `Nouvelle commande ${order.reference} — ${customer.name}`,
        text: [
            `Nouvelle commande ${order.reference}`,
            "",
            ...linesAsText(order),
            "",
            ...pickupSummary(order),
            "",
            ...customerLines,
            ...note,
        ].join("\n"),
        html:
            `<div style="font-family:sans-serif;color:#1C1C1C">` +
            `<h1 style="font-size:20px">Nouvelle commande ${order.reference}</h1>` +
            linesAsHtml(order) +
            `<h2 style="font-size:16px;margin-top:20px">Retrait</h2>${paragraphs(pickupSummary(order))}` +
            `<h2 style="font-size:16px;margin-top:20px">Client</h2>${paragraphs([...customerLines, ...note])}` +
            `</div>`,
    };
}

/**
 * E-mail qui demande au client de confirmer sa commande. Il ne reprend aucun
 * texte libre du formulaire (ni nom ni message) : un robot qui saisirait
 * l'adresse d'un inconnu ne pourrait rien y glisser.
 */
export function verificationEmail(order: Order, confirmationUrl: string, replyTo: string): EmailMessage {
    const intro =
        "Vous avez demandé à commander nos miels. Pour valider votre commande, ouvrez le lien ci-dessous et cliquez sur le bouton de confirmation.";
    const validity = "Ce lien est valable 24 heures. Sans confirmation, aucune commande n'est enregistrée.";
    const notYou = "Vous n'êtes pas à l'origine de cette demande ? Ignorez simplement cet e-mail.";

    return {
        to: order.customer.email,
        replyTo,
        subject: `Confirmez votre commande ${order.reference} — ${SITE_NAME}`,
        text: [
            "Bonjour,",
            "",
            intro,
            "",
            confirmationUrl,
            "",
            ...linesAsText(order),
            "",
            ...pickupSummary(order),
            "",
            validity,
            notYou,
            "",
            SITE_NAME,
        ].join("\n"),
        html:
            `<div style="font-family:sans-serif;color:#1C1C1C">` +
            paragraphs(["Bonjour,", intro]) +
            `<p style="margin:20px 0"><a href="${escapeHtml(confirmationUrl)}" style="display:inline-block;background:#F2B705;color:#1C1C1C;font-weight:bold;padding:12px 20px;border-radius:8px;text-decoration:none">Confirmer ma commande</a></p>` +
            `<h2 style="font-size:16px;margin-top:20px">Votre commande</h2>${linesAsHtml(order)}` +
            `<h2 style="font-size:16px;margin-top:20px">Retrait</h2>${paragraphs(pickupSummary(order))}` +
            paragraphs([validity, notYou]) +
            `<p style="margin:16px 0 0">${escapeHtml(SITE_NAME)}</p>` +
            `</div>`,
    };
}

/** Confirmation envoyée au client, une fois la commande validée. */
export function customerOrderEmail(order: Order, replyTo: string): EmailMessage {
    const payment = `Paiement au retrait : ${salesTerms.paymentMethods.join(", ")}.`;
    const contact = `Une question, un empêchement ? Répondez à cet e-mail ou appelez-nous au ${contactInfo.phone}.`;
    const terms = `Conditions générales de vente : ${SITE_URL}/cgv`;
    const greeting = `Bonjour ${order.customer.name},`;
    const intro = `Merci pour votre commande ${order.reference} ! Nous la préparons pour le retrait ci-dessous.`;

    return {
        to: order.customer.email,
        replyTo,
        subject: `Votre commande ${order.reference} — ${SITE_NAME}`,
        text: [
            greeting,
            "",
            intro,
            "",
            ...linesAsText(order),
            "",
            ...pickupSummary(order),
            "",
            payment,
            salesTerms.unclaimedOrder,
            "",
            contact,
            terms,
            "",
            SITE_NAME,
        ].join("\n"),
        html:
            `<div style="font-family:sans-serif;color:#1C1C1C">` +
            paragraphs([greeting, intro]) +
            `<h2 style="font-size:16px;margin-top:20px">Votre commande</h2>${linesAsHtml(order)}` +
            `<h2 style="font-size:16px;margin-top:20px">Retrait</h2>${paragraphs(pickupSummary(order))}` +
            paragraphs([payment, salesTerms.unclaimedOrder]) +
            `<p style="margin:16px 0 6px">${escapeHtml(contact)}</p>` +
            `<p style="margin:0 0 6px"><a href="${SITE_URL}/cgv">Conditions générales de vente</a></p>` +
            `<p style="margin:16px 0 0">${escapeHtml(SITE_NAME)}</p>` +
            `</div>`,
    };
}

/** Prévient le client que sa commande est annulée par le Rucher. */
export function cancelledOrderEmail(order: Order, replyTo: string): EmailMessage {
    const { date, slot } = order.pickup;
    const greeting = `Bonjour ${order.customer.name},`;
    const intro = `Votre commande ${order.reference}, prévue le ${formatPickupDate(date)} (${formatSlot(slot)}) au ${order.pickup.point.name}, est annulée. Vous n'avez rien à régler.`;
    const contact = `Pour toute question, répondez à cet e-mail ou appelez-nous au ${contactInfo.phone}. Vous pouvez aussi repasser commande sur ${SITE_URL}/commander.`;

    return {
        to: order.customer.email,
        replyTo,
        subject: `Commande ${order.reference} annulée — ${SITE_NAME}`,
        text: [greeting, "", intro, "", ...linesAsText(order), "", contact, "", SITE_NAME].join("\n"),
        html:
            `<div style="font-family:sans-serif;color:#1C1C1C">` +
            paragraphs([greeting, intro]) +
            `<h2 style="font-size:16px;margin-top:20px">Commande annulée</h2>${linesAsHtml(order)}` +
            `<p style="margin:16px 0 6px">${escapeHtml(contact)}</p>` +
            `<p style="margin:16px 0 0">${escapeHtml(SITE_NAME)}</p>` +
            `</div>`,
    };
}

export interface OrderMailConfig {
    apiKey?: string;
    from: string;
    sellerAddress: string;
    dryRun: boolean;
}

/** Configuration lue dans les variables d'environnement (voir .env.example). */
export function orderMailConfig(env: Record<string, string | undefined> = process.env): OrderMailConfig {
    return {
        apiKey: env.RESEND_API_KEY || undefined,
        from: env.ORDER_EMAIL_FROM || `${SITE_NAME} <commandes@lerucherdahmed.fr>`,
        sellerAddress: env.ORDER_EMAIL_TO || contactInfo.email,
        dryRun: env.ORDER_EMAIL_DRY_RUN === "1" || (!env.RESEND_API_KEY && env.NODE_ENV !== "production"),
    };
}

/**
 * Envoie un e-mail via l'API Resend. En mode « dry run » (développement, tests),
 * l'e-mail est seulement écrit dans la console.
 */
export async function sendEmail(
    message: EmailMessage,
    config: OrderMailConfig,
    fetchImpl: typeof fetch = fetch
): Promise<void> {
    if (config.dryRun) {
        console.info(`[commande] e-mail non envoyé (dry run) à ${message.to} : ${message.subject}`);
        return;
    }
    if (!config.apiKey) {
        throw new Error("RESEND_API_KEY manquante : impossible d'envoyer l'e-mail de commande.");
    }

    const response = await fetchImpl("https://api.resend.com/emails", {
        method: "POST",
        headers: {
            Authorization: `Bearer ${config.apiKey}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            from: config.from,
            to: [message.to],
            reply_to: message.replyTo,
            subject: message.subject,
            text: message.text,
            html: message.html,
        }),
    });

    if (!response.ok) {
        throw new Error(`Resend a refusé l'e-mail (${response.status}) : ${await response.text()}`);
    }
}
