import { BarChart2, MapPin, ShieldCheck } from "lucide-react";

// Section « Cookies & Traceurs » : décrit les cookies réellement utilisés par le site.
export function CookiePreferences() {
    return (
        <div className="rounded-xl bg-white border border-surface-border border-gray-200 overflow-hidden">
            <div className="p-6">
                <p className="text-gray-700 mb-6">
                    Ce site n&apos;utilise ni cookies de mesure d&apos;audience, ni cookies publicitaires.
                </p>
                <div className="space-y-4">
                    <div className="flex items-start gap-4 p-4 rounded-lg bg-off-white border border-surface-border border-gray-200">
                        <ShieldCheck className="text-primary mt-1 shrink-0" aria-hidden="true" />
                        <div>
                            <h4 className="text-brand-black font-semibold">Aucun traceur par défaut</h4>
                            <p className="text-xs text-gray-600 mt-1">
                                La navigation sur le site ne dépose aucun cookie soumis à consentement.
                            </p>
                        </div>
                    </div>
                    <div className="flex items-start gap-4 p-4 rounded-lg bg-off-white border border-surface-border border-gray-200">
                        <BarChart2 className="text-primary mt-1 shrink-0" aria-hidden="true" />
                        <div>
                            <h4 className="text-brand-black font-semibold">Mesure d&apos;audience sans cookie</h4>
                            <p className="text-xs text-gray-600 mt-1">
                                Vercel Web Analytics compte les pages vues sans déposer de cookie ni identifier les
                                visiteurs : aucun consentement n&apos;est nécessaire.
                            </p>
                        </div>
                    </div>
                    <div className="flex items-start gap-4 p-4 rounded-lg bg-off-white border border-surface-border border-gray-200">
                        <MapPin className="text-primary mt-1 shrink-0" aria-hidden="true" />
                        <div>
                            <h4 className="text-brand-black font-semibold">Carte Google Maps</h4>
                            <p className="text-xs text-gray-600 mt-1">
                                La carte de la page Contact est fournie par Google, qui dépose ses propres cookies.
                                Elle ne se charge que si vous cliquez sur « Afficher la carte ».
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
