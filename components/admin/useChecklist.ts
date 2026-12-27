"use client";

import { useMemo, useSyncExternalStore } from "react";

const STORAGE_PREFIX = "preparation-";
const listeners = new Set<() => void>();

/**
 * Cases cochées de la journée (pots sortis, sacs prêts), gardées dans le
 * navigateur : elles survivent à un rechargement, sans rien enregistrer en base.
 */
export function useChecklist(date: string) {
    const key = `${STORAGE_PREFIX}${date}`;
    const raw = useSyncExternalStore(
        (notify) => {
            listeners.add(notify);
            window.addEventListener("storage", notify);
            return () => {
                listeners.delete(notify);
                window.removeEventListener("storage", notify);
            };
        },
        () => window.localStorage.getItem(key) ?? "",
        () => ""
    );
    const checked = useMemo(() => new Set(raw ? raw.split(",") : []), [raw]);

    function toggle(item: string) {
        const next = new Set(checked);
        if (next.has(item)) next.delete(item);
        else next.add(item);
        try {
            // Les journées passées n'ont plus d'intérêt : on les oublie.
            for (const stored of Object.keys(window.localStorage)) {
                if (stored.startsWith(STORAGE_PREFIX) && stored < key) window.localStorage.removeItem(stored);
            }
            window.localStorage.setItem(key, [...next].join(","));
        } catch {
            // Stockage indisponible (navigation privée) : la case n'est simplement pas mémorisée.
        }
        listeners.forEach((notify) => notify());
    }

    return { checked, toggle };
}

/** Case « Sac prêt » d'une commande. */
export function bagItem(orderId: string): string {
    return `sac:${orderId}`;
}
