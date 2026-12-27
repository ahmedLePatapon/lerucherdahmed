"use client";

import { useState } from "react";
import { bagItem, useChecklist } from "@/components/admin/useChecklist";

/**
 * Case d'un miel sur un ticket : déjà cochée si « Sac prêt » l'est sur la fiche
 * de préparation (même navigateur). Cochée à l'écran, elle s'imprime cochée.
 */
export function TicketLine({ date, orderId, children }: { date: string; orderId: string; children: React.ReactNode }) {
    const bagReady = useChecklist(date).checked.has(bagItem(orderId));
    const [manual, setManual] = useState<boolean | null>(null);

    return (
        <label className="flex cursor-pointer gap-2">
            <input
                type="checkbox"
                checked={manual ?? bagReady}
                onChange={(event) => setManual(event.target.checked)}
                className="mt-1 h-4 w-4 shrink-0 accent-neutral-dark"
            />
            <span>{children}</span>
        </label>
    );
}
