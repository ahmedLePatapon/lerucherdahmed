import { Mail } from "lucide-react";
import { sellerInfo } from "@/lib/data/sales";

/** Responsable du traitement et adresse pour exercer ses droits (RGPD). */
export function ContactPrivacy() {
    return (
        <div className="rounded-2xl border border-surface-border border-gray-200 p-8 bg-white">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 mb-8">
                <div>
                    <h2 className="text-2xl font-bold text-brand-main mb-2">Une question sur vos données ?</h2>
                    <p className="text-gray-600 text-sm max-w-md">
                        Écrivez-nous pour consulter, corriger ou faire effacer vos données, ou pour toute question sur leur utilisation.
                    </p>
                </div>
                <a
                    className="flex items-center justify-center rounded-lg h-12 bg-primary px-6 text-background-dark text-sm font-bold hover:bg-[#ffe04d] transition-all transform hover:-translate-y-0.5"
                    href={`mailto:${sellerInfo.email}`}
                >
                    <Mail className="mr-2" />
                    Nous écrire
                </a>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 border-t border-surface-border border-gray-200 pt-6">
                <div className="flex flex-col gap-1 py-2 pr-2 border-r border-transparent md:border-surface-border md:border-gray-200">
                    <p className="text-primary-ink text-xs font-bold uppercase tracking-wider mb-1">Responsable du traitement</p>
                    <p className="text-brand-main text-base font-bold">{sellerInfo.name} · {sellerInfo.owner}</p>
                    <p className="text-gray-500 text-sm">{sellerInfo.address}</p>
                </div>
                <div className="flex flex-col gap-1 py-2 md:pl-8">
                    <p className="text-primary-ink text-xs font-bold uppercase tracking-wider mb-1">E-mail</p>
                    <p className="text-brand-main text-base font-bold">{sellerInfo.email}</p>
                    <p className="text-gray-500 text-sm">Réponse sous un mois au plus tard</p>
                </div>
            </div>
        </div>
    );
}
