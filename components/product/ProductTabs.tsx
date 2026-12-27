"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface Props {
    apiculteurNote?: string;
    specs?: Record<string, string>;
    nutrition?: Record<string, string>;
}

/** Détails d'un miel, en onglets. Un onglet sans contenu n'est pas affiché ; sans aucun contenu, rien ne l'est. */
export default function ProductTabs({ apiculteurNote, specs, nutrition }: Props) {
    const [active, setActive] = useState(0);

    const tabs: { label: string; content: ReactNode }[] = [];
    if (apiculteurNote) {
        tabs.push({ label: "Mot de l'apiculteur", content: <p className="text-text-muted">{apiculteurNote}</p> });
    }
    if (specs || nutrition) {
        tabs.push({
            label: "Caractéristiques",
            content: (
                <>
                    {specs && (
                        <table className="w-full text-sm">
                            <tbody>
                                {Object.entries(specs).map(([label, value]) => (
                                    <tr key={label} className="border-b">
                                        <td className="py-3 text-text-muted w-1/3">{label}</td>
                                        <td className="py-3 font-medium">{value}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                    {nutrition && (
                        <div className="mt-6 p-4 bg-background-light rounded-md">
                            <h4 className="font-bold mb-2">Informations nutritionnelles (pour 100g)</h4>
                            <div className="grid grid-cols-2 gap-2 text-sm text-text-muted">
                                {Object.entries(nutrition).map(([label, value]) => (
                                    <div key={label}>
                                        <span className="font-medium text-text-main">{label}:</span> <span>{value}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </>
            ),
        });
    }
    if (tabs.length === 0) return null;

    return (
        <section className="py-16 bg-background-light" aria-label="Détails du miel">
            <div className="max-w-7xl mx-auto px-4 lg:px-8">
                <div className="bg-white p-6 rounded-md shadow">
                    <div className="flex flex-wrap gap-2 mb-6">
                        {tabs.map((tab, index) => (
                            <button
                                key={tab.label}
                                type="button"
                                onClick={() => setActive(index)}
                                aria-pressed={index === active}
                                className={cn(
                                    "px-4 py-2 rounded-full border",
                                    index === active
                                        ? "bg-primary text-neutral-dark border-primary"
                                        : "bg-white border-background-light"
                                )}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                    {tabs[active].content}
                </div>
            </div>
        </section>
    );
}
