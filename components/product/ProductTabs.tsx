"use client";

import { useState } from "react";
import type { Product } from "@/lib/types/product";
import ProductTestimonials from "@/components/product/ProductTestimonials";

type SpecsData = NonNullable<Product["specs"]>;
type NutritionData = NonNullable<Product["nutrition"]>;

const specLabels: [keyof SpecsData, string][] = [
    ["origin", "Origine"],
    ["harvestYear", "Année de récolte"],
    ["season", "Saison"],
    ["tasteProfile", "Goût"],
    ["bestBefore", "Conservation"],
];

const nutritionLabels: [keyof NutritionData, string, string][] = [
    ["energy", "Énergie", "kcal"],
    ["fat", "Lipides", "g"],
    ["carbs", "Glucides", "g"],
    ["sugars", "dont sucres", "g"],
    ["protein", "Protéines", "g"],
];

interface Props {
    beekeeperNote?: string;
    specs?: SpecsData;
    nutrition?: NutritionData;
    productName?: string;
}

export default function ProductTabs({ beekeeperNote, specs, nutrition, productName }: Props) {
    const tabs = ["Mot de l'apiculteur", "Caractéristiques", "Avis clients"];
    const [active, setActive] = useState(0);
    const hasSpecs = specs && Object.values(specs).some(Boolean);
    const hasNutrition = nutrition && Object.values(nutrition).some(Boolean);

    return (
        <div>
            <div className="flex gap-2 mb-6">
                {tabs.map((t, i) => (
                    <button
                        key={t}
                        onClick={() => setActive(i)}
                        className={`px-4 py-2 rounded-full border ${i === active ? "bg-primary text-white border-primary" : "bg-white border-background-light"}`}
                    >
                        {t}
                    </button>
                ))}
            </div>

            <div className="prose">
                {active === 0 && (
                    <div>
                        <p className="text-text-muted">{beekeeperNote || "Aucune note fournie."}</p>
                    </div>
                )}

                {active === 1 && (
                    <div>
                        {hasSpecs ? (
                            <table className="w-full text-sm">
                                <tbody>
                                    {specLabels.filter(([key]) => specs[key]).map(([key, label]) => (
                                        <tr key={key} className="border-b">
                                            <td className="py-3 text-text-muted w-1/3">{label}</td>
                                            <td className="py-3 font-medium">{specs[key]}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        ) : (
                            <p className="text-text-muted">Pas de caractéristiques disponibles.</p>
                        )}

                        {hasNutrition && (
                            <div className="mt-6 p-4 bg-background-light rounded-md">
                                <h4 className="font-bold mb-2">Informations nutritionnelles (pour 100g)</h4>
                                <div className="grid grid-cols-2 gap-2 text-sm text-text-muted">
                                    {nutritionLabels.filter(([key]) => nutrition[key]).map(([key, label, unit]) => (
                                        <div key={key}>
                                            <span className="font-medium text-text-main">{label} :</span>{" "}
                                            <span>{nutrition[key]} {unit}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {active === 2 && (
                    <div>
                        <ProductTestimonials productName={productName} />
                    </div>
                )}
            </div>
        </div>
    );
}
