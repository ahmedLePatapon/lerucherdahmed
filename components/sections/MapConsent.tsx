"use client";

import { useState } from "react";
import { MapPin } from "lucide-react";

interface MapConsentProps {
    src: string;
    title: string;
}

/**
 * Carte Google Maps chargée uniquement après un clic du visiteur :
 * l'iframe dépose des cookies tiers, qui demandent un consentement préalable (RGPD / ePrivacy).
 */
export function MapConsent({ src, title }: MapConsentProps) {
    const [accepted, setAccepted] = useState(false);

    if (accepted) {
        return (
            <iframe
                src={src}
                width="100%"
                height="100%"
                loading="lazy"
                title={title}
                className="border-0"
                referrerPolicy="no-referrer-when-downgrade"
            />
        );
    }

    return (
        <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
            <MapPin className="text-primary" size={28} aria-hidden="true" />
            <p className="text-sm text-text-muted max-w-sm">
                La carte est fournie par Google Maps, qui dépose des cookies sur votre appareil.
            </p>
            <button
                type="button"
                onClick={() => setAccepted(true)}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-bold text-neutral-dark hover:bg-primary-dark transition-colors"
            >
                Afficher la carte
            </button>
        </div>
    );
}
