"use client";

import { useState } from "react";
import { MapPin } from "lucide-react";
import { Button } from "@/components/ui/Button";

// La carte Google dépose des cookies tiers : elle ne se charge qu'après un clic.
export function MapConsent({ src, title }: { src: string; title: string }) {
    const [accepted, setAccepted] = useState(false);

    if (accepted) {
        return <iframe src={src} width="100%" height="100%" title={title} className="border-0" />;
    }

    return (
        <div className="flex flex-col items-center justify-center gap-4 h-full p-6 text-center">
            <MapPin className="text-primary-dark" size={32} />
            <p className="text-text-muted text-sm max-w-sm">
                La carte est fournie par Google Maps, qui peut déposer des cookies sur votre appareil.
            </p>
            <Button type="button" size="sm" onClick={() => setAccepted(true)}>
                Afficher la carte
            </Button>
        </div>
    );
}
