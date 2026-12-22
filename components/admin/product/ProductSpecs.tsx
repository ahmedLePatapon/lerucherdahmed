"use client";

import { Input } from "@/components/ui/Input";
import { UseFormRegister, FieldErrors } from "react-hook-form";
import { ProductSchemaType } from "@/lib/schemas/productSchema";

interface ProductSpecsProps {
    register: UseFormRegister<ProductSchemaType>;
    errors: FieldErrors<ProductSchemaType>;
}

export function ProductSpecs({ register, errors }: ProductSpecsProps) {
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
                <Input
                    label="Poids"
                    placeholder="500g"
                    {...register("weight")}
                    error={errors.weight?.message}
                />
            </div>

            <div>
                <Input
                    label="Année de récolte"
                    {...register("harvestYear")}
                    error={errors.harvestYear?.message as string | undefined}
                />
            </div>

            <div>
                <Input
                    label="Saison"
                    {...register("season")}
                    error={errors.season?.message as string | undefined}
                />
            </div>

            <div>
                <Input
                    label="Profil de goût"
                    {...register("tasteProfile")}
                    error={errors.tasteProfile?.message as string | undefined}
                />
            </div>

            <div>
                <Input
                    label="Durée de conservation"
                    placeholder="24 mois"
                    {...register("bestBefore")}
                    error={errors.bestBefore?.message}
                />
            </div>
        </div>
    );
}
