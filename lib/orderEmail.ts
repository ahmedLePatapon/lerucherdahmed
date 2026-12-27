import type { ContactMessage } from "@/lib/contact";
import { contactInfo } from "@/lib/data/contact";
import { formatPickupDate, formatSlot } from "@/lib/data/pickup";
import { salesTerms } from "@/lib/data/sales";
import { amountDue, formatPrice, type Order } from "@/lib/orders";
import type { MarketPreparation } from "@/lib/admin/orders";
import { cancellationDeadline, formatDeadline } from "@/lib/orderCancellation";
import { REFUSAL_REASONS, REVIEW_LINK_DAYS, formatRating, type RefusalReason, type ReviewInput, type StoredReview } from "@/lib/reviews";
import type { WithdrawalInput } from "@/lib/orderStore/types";
import { SITE_NAME, SITE_URL } from "@/lib/seo";
import { WITHDRAWAL_LINK_LABEL, WITHDRAWAL_PATH, formatWithdrawalDate } from "@/lib/withdrawals";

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

/** Une commande enregistrée peut porter une remise ; une demande, pas encore. */
type EmailOrder = Order & { discountPercent?: number };

/** Total de la commande et, s'il y a une remise, ce qu'il reste à régler. */
function totalLines(order: EmailOrder): [label: string, amount: string][] {
    const percent = order.discountPercent ?? 0;
    const due: [string, string] = ["Total à régler au retrait", formatPrice(amountDue(order))];
    if (percent === 0) return [due];
    return [
        ["Total de la commande", formatPrice(order.total)],
        [`Remise de ${percent} %`, `- ${formatPrice(order.total - amountDue(order))}`],
        due,
    ];
}

function linesAsText(order: EmailOrder): string[] {
    return [
        ...order.lines.map(
            (line) => `- ${line.quantity} × ${line.name} (${line.weight}) : ${formatPrice(line.total)}`
        ),
        ...totalLines(order).map(([label, amount]) => `${label} : ${amount}`),
    ];
}

function linesAsHtml(order: EmailOrder): string {
    const rows = order.lines
        .map(
            (line) =>
                `<tr><td style="padding:4px 12px 4px 0">${line.quantity} × ${escapeHtml(line.name)} (${escapeHtml(line.weight)})</td>` +
                `<td style="padding:4px 0;text-align:right">${formatPrice(line.total)}</td></tr>`
        )
        .join("");
    const totals = totalLines(order)
        .map(
            ([label, amount]) =>
                `<tr><td style="padding:8px 12px 4px 0;font-weight:bold">${label}</td>` +
                `<td style="padding:8px 0 4px;text-align:right;font-weight:bold">${amount}</td></tr>`
        )
        .join("");
    return `<table style="border-collapse:collapse">${rows}${totals}</table>`;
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
export function customerOrderEmail(order: EmailOrder, replyTo: string, cancelUrl?: string): EmailMessage {
    const payment = `Paiement au retrait : ${salesTerms.paymentMethods.join(", ")}.`;
    const cancel = cancelUrl
        ? `Un empêchement ? Vous pouvez annuler votre commande en ligne jusqu'au ${formatDeadline(cancellationDeadline(order))} :`
        : null;
    const contact = `Une question, un empêchement ? Répondez à cet e-mail ou appelez-nous au ${contactInfo.phone}.`;
    const terms = `Conditions générales de vente : ${SITE_URL}/cgv`;
    const withdrawalUrl = `${SITE_URL}${WITHDRAWAL_PATH}?commande=${encodeURIComponent(order.reference)}`;
    const withdrawal = "Vous changez d'avis ? Vous avez 14 jours après le retrait pour vous rétracter.";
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
            ...(cancel && cancelUrl ? [cancel, cancelUrl, ""] : []),
            contact,
            `${withdrawal} ${WITHDRAWAL_LINK_LABEL} : ${withdrawalUrl}`,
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
            (cancel && cancelUrl
                ? `<p style="margin:16px 0 6px">${escapeHtml(cancel)} <a href="${escapeHtml(cancelUrl)}">Annuler ma commande</a></p>`
                : "") +
            `<p style="margin:16px 0 6px">${escapeHtml(contact)}</p>` +
            `<p style="margin:0 0 6px">${escapeHtml(withdrawal)} <a href="${escapeHtml(withdrawalUrl)}">${WITHDRAWAL_LINK_LABEL}</a></p>` +
            `<p style="margin:0 0 6px"><a href="${SITE_URL}/cgv">Conditions générales de vente</a></p>` +
            `<p style="margin:16px 0 0">${escapeHtml(SITE_NAME)}</p>` +
            `</div>`,
    };
}

/** Prévient le client que sa commande est annulée par le Rucher. */
export function cancelledOrderEmail(order: EmailOrder, replyTo: string): EmailMessage {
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

/** Rappel envoyé au client la veille du retrait. */
export function reminderEmail(order: EmailOrder, replyTo: string): EmailMessage {
    const payment = `Paiement au retrait : ${salesTerms.paymentMethods.join(", ")}.`;
    const contact = `Un empêchement ? Prévenez-nous en répondant à cet e-mail ou au ${contactInfo.phone}.`;
    const greeting = `Bonjour ${order.customer.name},`;
    const intro = `Petit rappel : votre commande ${order.reference} vous attend demain.`;

    return {
        to: order.customer.email,
        replyTo,
        subject: `Rappel : votre commande ${order.reference} vous attend demain — ${SITE_NAME}`,
        text: [greeting, "", intro, "", ...pickupSummary(order), "", ...linesAsText(order), "", payment, contact, "", SITE_NAME].join(
            "\n"
        ),
        html:
            `<div style="font-family:sans-serif;color:#1C1C1C">` +
            paragraphs([greeting, intro]) +
            `<h2 style="font-size:16px;margin-top:20px">Retrait</h2>${paragraphs(pickupSummary(order))}` +
            `<h2 style="font-size:16px;margin-top:20px">Votre commande</h2>${linesAsHtml(order)}` +
            paragraphs([payment, contact]) +
            `<p style="margin:16px 0 0">${escapeHtml(SITE_NAME)}</p>` +
            `</div>`,
    };
}

/** Prévient le Rucher qu'un client a annulé sa commande depuis le lien de l'e-mail. */
export function sellerCancellationEmail(order: EmailOrder, to: string): EmailMessage {
    const intro = `${order.customer.name} a annulé sa commande ${order.reference}. Les pots suivis sont revenus dans le stock.`;
    return {
        to,
        replyTo: order.customer.email,
        subject: `Commande ${order.reference} annulée par le client — ${order.customer.name}`,
        text: [intro, "", ...linesAsText(order), "", ...pickupSummary(order)].join("\n"),
        html:
            `<div style="font-family:sans-serif;color:#1C1C1C">` +
            paragraphs([intro]) +
            linesAsHtml(order) +
            `<h2 style="font-size:16px;margin-top:20px">Retrait prévu</h2>${paragraphs(pickupSummary(order))}` +
            `</div>`,
    };
}

/** Demande d'avis, envoyée par l'apiculteur une fois la commande retirée. */
export function reviewRequestEmail(order: Order, reviewUrl: string, replyTo: string): EmailMessage {
    const greeting = `Bonjour ${order.customer.name},`;
    const intro = `Merci pour votre commande ${order.reference}, retirée le ${formatPickupDate(order.pickup.date)} au ${order.pickup.point.name}. Qu'avez-vous pensé de nos miels ?`;
    const ask = "Votre avis, bon ou mauvais, aide les prochains clients à choisir. Cela prend une minute.";
    const validity = `Ce lien est personnel et valable ${REVIEW_LINK_DAYS} jours. Nous ne vous enverrons pas d'autre demande pour cette commande.`;

    return {
        to: order.customer.email,
        replyTo,
        subject: `Votre avis sur nos miels — ${SITE_NAME}`,
        text: [greeting, "", intro, ask, "", reviewUrl, "", validity, "", SITE_NAME].join("\n"),
        html:
            `<div style="font-family:sans-serif;color:#1C1C1C">` +
            paragraphs([greeting, intro, ask]) +
            `<p style="margin:20px 0"><a href="${escapeHtml(reviewUrl)}" style="display:inline-block;background:#F2B705;color:#1C1C1C;font-weight:bold;padding:12px 20px;border-radius:8px;text-decoration:none">Donner mon avis</a></p>` +
            paragraphs([validity]) +
            `<p style="margin:16px 0 0">${escapeHtml(SITE_NAME)}</p>` +
            `</div>`,
    };
}

type WithdrawalDeclaration = Pick<WithdrawalInput, "name" | "reference" | "email" | "now">;

/** Contenu de la déclaration, avec sa date et son heure : la preuve à garder par le client et le Rucher. */
function withdrawalSummary({ name, reference, email, now }: WithdrawalDeclaration): string[] {
    return [
        `Nom : ${name}`,
        `Commande : ${reference}`,
        `E-mail : ${email}`,
        `Déclaration reçue le : ${formatWithdrawalDate(now)} (heure de Paris)`,
    ];
}

/** Accusé de réception envoyé au client dès sa rétractation. */
export function withdrawalReceiptEmail(withdrawal: WithdrawalDeclaration, replyTo: string): EmailMessage {
    const greeting = "Bonjour,";
    const intro = "Nous avons bien reçu votre déclaration de rétractation du contrat de vente indiqué ci-dessous.";
    const next = [
        "Si vous avez déjà retiré vos pots, rapportez-les non ouverts sur l'un de nos marchés, ou renvoyez-les à vos frais, dans les 14 jours.",
        "Nous vous remboursons les sommes versées au plus tard 14 jours après cette déclaration, dès que nous avons récupéré les pots ou la preuve de leur envoi.",
    ];
    const contact = `Une question ? Répondez à cet e-mail ou appelez-nous au ${contactInfo.phone}.`;
    return {
        to: withdrawal.email,
        replyTo,
        subject: `Accusé de réception de votre rétractation — ${SITE_NAME}`,
        text: [greeting, "", intro, "", ...withdrawalSummary(withdrawal), "", ...next, "", contact, "", SITE_NAME].join("\n"),
        html:
            `<div style="font-family:sans-serif;color:#1C1C1C">` +
            paragraphs([greeting, intro]) +
            `<h2 style="font-size:16px;margin-top:20px">Votre déclaration</h2>${paragraphs(withdrawalSummary(withdrawal))}` +
            `<h2 style="font-size:16px;margin-top:20px">Et maintenant ?</h2>${paragraphs([...next, contact])}` +
            `<p style="margin:16px 0 0">${escapeHtml(SITE_NAME)}</p>` +
            `</div>`,
    };
}

/** Prévient le Rucher que des avis attendent d'être relus. */
export function sellerReviewEmail(order: Order, reviews: ReviewInput[], to: string, adminUrl: string): EmailMessage {
    const intro = `${order.customer.name} a donné son avis sur la commande ${order.reference}. Relisez-le pour le publier.`;
    const lines = reviews.map(
        (review) => `${review.productName} : ${formatRating(review.rating)}/5${review.comment ? ` — « ${review.comment} »` : ""}`
    );
    return {
        to,
        replyTo: order.customer.email,
        subject: `Nouvel avis à relire — ${order.customer.name}`,
        text: [intro, "", ...lines, "", adminUrl].join("\n"),
        html:
            `<div style="font-family:sans-serif;color:#1C1C1C">` +
            paragraphs([intro, ...lines]) +
            `<p style="margin:16px 0 0"><a href="${escapeHtml(adminUrl)}">Relire les avis</a></p>` +
            `</div>`,
    };
}

/** Informe le client que son avis n'est pas publié, et pourquoi. */
export function refusedReviewEmail(review: StoredReview, reason: RefusalReason, replyTo: string): EmailMessage {
    const greeting = `Bonjour ${review.order.customerName},`;
    const intro = `Votre avis sur « ${review.productName} » n'est pas affiché sur notre site, pour la raison suivante : ${REFUSAL_REASONS[reason]}.`;
    const contact = "Une question, ou une nouvelle version à nous proposer ? Répondez simplement à cet e-mail.";
    return {
        to: review.order.customerEmail,
        replyTo,
        subject: `Votre avis sur « ${review.productName} » — ${SITE_NAME}`,
        text: [greeting, "", intro, "", contact, "", SITE_NAME].join("\n"),
        html:
            `<div style="font-family:sans-serif;color:#1C1C1C">` +
            paragraphs([greeting, intro, contact]) +
            `<p style="margin:16px 0 0">${escapeHtml(SITE_NAME)}</p>` +
            `</div>`,
    };
}

/** Prévient le Rucher qu'un client s'est rétracté. */
export function sellerWithdrawalEmail(withdrawal: WithdrawalDeclaration, to: string): EmailMessage {
    const intro = "Un client a déclaré une rétractation sur le site. Vérifiez la commande et remboursez-la sous 14 jours.";
    const adminUrl = `${SITE_URL}/admin/retractations`;
    return {
        to,
        replyTo: withdrawal.email,
        subject: `Rétractation : ${withdrawal.reference} — ${withdrawal.name}`,
        text: [intro, "", ...withdrawalSummary(withdrawal), "", adminUrl].join("\n"),
        html:
            `<div style="font-family:sans-serif;color:#1C1C1C">` +
            paragraphs([intro, ...withdrawalSummary(withdrawal)]) +
            `<p style="margin:16px 0 0"><a href="${adminUrl}">Ouvrir les rétractations</a></p>` +
            `</div>`,
    };
}

/** Message du formulaire de contact, envoyé au Rucher. */
export function contactEmail({ name, email, message }: ContactMessage, to: string): EmailMessage {
    const sender = [`Nom : ${name}`, `E-mail : ${email}`];
    return {
        to,
        replyTo: email,
        subject: `Message de ${name} depuis le site`,
        text: [...sender, "", message].join("\n"),
        html:
            `<div style="font-family:sans-serif;color:#1C1C1C">` +
            paragraphs(sender) +
            `<p style="margin:16px 0 0;white-space:pre-wrap">${escapeHtml(message)}</p>` +
            `</div>`,
    };
}

/** Montant à encaisser d'une commande, avec la remise s'il y en a une. */
function dueLabel(order: { total: number; discountPercent: number }): string {
    return order.discountPercent > 0 ? `${formatPrice(amountDue(order))} (remise ${order.discountPercent} %)` : formatPrice(order.total);
}

/** Récapitulatif envoyé au Rucher la veille d'un marché : quoi préparer, pour qui. */
export function dailySummaryEmail(date: string, markets: MarketPreparation[], to: string, sheetUrl: string): EmailMessage {
    const orderCount = markets.reduce((sum, market) => sum + market.slots.reduce((count, slot) => count + slot.orders.length, 0), 0);
    const title = `À préparer pour ${formatPickupDate(date)}`;
    const marketText = markets.flatMap((market) => [
        `${market.point.name} : ${market.slots.reduce((count, slot) => count + slot.orders.length, 0)} commande(s), ${formatPrice(market.amount)} à encaisser`,
        ...market.totals.map((total) => `- ${total.quantity} × ${total.name} (${total.weight})`),
        ...market.slots.flatMap(({ slot, orders }) => [
            `  ${formatSlot(slot)}`,
            ...orders.map((order) => `    ${order.reference} · ${order.customer.name} · ${order.customer.phone} · ${dueLabel(order)}`),
        ]),
        "",
    ]);
    const marketHtml = markets
        .map(
            (market) =>
                `<h2 style="font-size:16px;margin-top:20px">${escapeHtml(market.point.name)}</h2>` +
                `<p style="margin:0 0 6px">${escapeHtml(formatPrice(market.amount))} à encaisser</p>` +
                `<table style="border-collapse:collapse">` +
                market.totals
                    .map(
                        (total) =>
                            `<tr><td style="padding:2px 12px 2px 0">${escapeHtml(total.name)} (${escapeHtml(total.weight)})</td>` +
                            `<td style="padding:2px 0;text-align:right;font-weight:bold">${total.quantity}</td></tr>`
                    )
                    .join("") +
                `</table>` +
                market.slots
                    .map(
                        ({ slot, orders }) =>
                            `<p style="margin:12px 0 4px;font-weight:bold">${escapeHtml(formatSlot(slot))}</p>` +
                            paragraphs(
                                orders.map(
                                    (order) =>
                                        `${order.reference} · ${order.customer.name} · ${order.customer.phone} · ${dueLabel(order)}`
                                )
                            )
                    )
                    .join("")
        )
        .join("");

    return {
        to,
        replyTo: to,
        subject: `${title} : ${orderCount} commande${orderCount > 1 ? "s" : ""}`,
        text: [title, "", ...marketText, `Fiche à imprimer : ${sheetUrl}`].join("\n"),
        html:
            `<div style="font-family:sans-serif;color:#1C1C1C">` +
            `<h1 style="font-size:20px">${escapeHtml(title)}</h1>` +
            marketHtml +
            `<p style="margin:20px 0 0"><a href="${escapeHtml(sheetUrl)}">Ouvrir la fiche à imprimer</a></p>` +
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
        console.info(`[e-mail] non envoyé (dry run) à ${message.to} : ${message.subject}`);
        return;
    }
    if (!config.apiKey) {
        throw new Error("RESEND_API_KEY manquante : impossible d'envoyer l'e-mail.");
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
