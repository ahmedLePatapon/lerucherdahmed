"use client";

import { Analytics } from "@vercel/analytics/next";
import { anonymizeVisit } from "@/lib/analytics";

/** Mesure d'audience sans cookie, sans l'administration ni les jetons des liens reçus par e-mail. */
export function SiteAnalytics() {
    return <Analytics beforeSend={anonymizeVisit} />;
}
