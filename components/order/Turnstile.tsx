"use client";

import { useEffect, useRef } from "react";
import Script from "next/script";

interface TurnstileApi {
    render(container: HTMLElement, options: Record<string, unknown>): string;
    reset(widgetId: string): void;
    remove(widgetId: string): void;
}

declare global {
    interface Window {
        turnstile?: TurnstileApi;
    }
}

const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

/**
 * Captcha Cloudflare Turnstile (sans cookie, le plus souvent invisible).
 * Il ajoute au formulaire un champ « cf-turnstile-response » vérifié par le serveur.
 * `resetKey` change après chaque envoi : un jeton ne sert qu'une fois.
 */
export function Turnstile({ siteKey, resetKey }: { siteKey: string; resetKey: unknown }) {
    const containerRef = useRef<HTMLDivElement>(null);
    const widgetRef = useRef<string | null>(null);

    const render = () => {
        if (!window.turnstile || !containerRef.current || widgetRef.current) return;
        widgetRef.current = window.turnstile.render(containerRef.current, {
            sitekey: siteKey,
            language: "fr",
            appearance: "interaction-only",
        });
    };

    useEffect(() => {
        render();
        return () => {
            if (widgetRef.current) window.turnstile?.remove(widgetRef.current);
            widgetRef.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [siteKey]);

    useEffect(() => {
        if (widgetRef.current) window.turnstile?.reset(widgetRef.current);
    }, [resetKey]);

    return (
        <>
            <Script src={SCRIPT_URL} strategy="afterInteractive" onReady={render} />
            <div ref={containerRef} />
        </>
    );
}
