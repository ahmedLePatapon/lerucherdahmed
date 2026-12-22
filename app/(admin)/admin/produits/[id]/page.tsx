"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ExternalLink, Save, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { FormSection } from "@/components/ui/FormSection";
import { ProductGeneralInfo } from "@/components/admin/product/ProductGeneralInfo";
import { ProductDescriptions } from "@/components/admin/product/ProductDescriptions";
import { ProductMediaUpload } from "@/components/admin/product/ProductMediaUpload";
import { ProductSpecs } from "@/components/admin/product/ProductSpecs";
import { ProductNutrition } from "@/components/admin/product/ProductNutrition";
import { ProductApiNotes } from "@/components/admin/product/ProductApiNotes";
import { productSchema, ProductSchemaType } from "@/lib/schemas/productSchema";
import { Product } from "@/lib/types/product";

type PageProps = {
    params: Promise<{ id: string }>;
};

export default function ProductEditPage({ params }: PageProps) {
    const router = useRouter();
    const [productId, setProductId] = useState<string>("");
    const [publicSlug, setPublicSlug] = useState<string>("");
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [saveSuccess, setSaveSuccess] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);

    const {
        register,
        handleSubmit,
        formState: { errors, isDirty },
        setValue,
        control,
        reset,
    } = useForm<ProductSchemaType>({
        resolver: zodResolver(productSchema),
        defaultValues: {
            name: "",
            slug: "",
            price: 0,
            badge: "none",
            shortDescription: "",
            description: "",
            images: [],
            mainImageIndex: 0,
            weight: "",
            harvestYear: "",
            season: "",
            tasteProfile: "",
            energy: "",
            carbs: "",
            protein: "",
            sugars: "",
            fat: "",
            origin: "",
            bestBefore: "",
            beekeeperNote: "",
        },
    });

    const images = useWatch({ control, name: "images" });
    const mainImageIndex = useWatch({ control, name: "mainImageIndex" });
    const productName = useWatch({ control, name: "name" });

    useEffect(() => {
        async function loadProduct() {
            const { id } = await params;
            setProductId(id);

            try {
                const res = await fetch(`/api/products/${id}`);
                if (!res.ok) throw new Error("Not found");
                const data: Product = await res.json();
                setPublicSlug(data.slug || "");
                // map product to form fields
                reset({
                    name: data.name || "",
                    slug: data.slug || "",
                    price: data.price || 0,
                    badge: data.badge ?? "none",
                    shortDescription: data.shortDescription || "",
                    description: data.description || "",
                    images: data.images,
                    mainImageIndex: 0,
                    weight: data.weight || "",
                    harvestYear: data.specs?.harvestYear || "",
                    season: data.specs?.season || "",
                    tasteProfile: data.specs?.tasteProfile || "",
                    energy: data.nutrition?.energy || "",
                    carbs: data.nutrition?.carbs || "",
                    protein: data.nutrition?.protein || "",
                    sugars: data.nutrition?.sugars || "",
                    fat: data.nutrition?.fat || "",
                    origin: data.specs?.origin || "",
                    bestBefore: data.specs?.bestBefore || "",
                    beekeeperNote: data.beekeeperNote || "",
                });
            } catch (error) {
                console.error("Error loading product:", error);
            } finally {
                setIsLoading(false);
            }
        }

        loadProduct();
    }, [params, reset]);

    const generateSlug = () => {
        const slug = productName
            .toLowerCase()
            .replace(/[^a-z0-9\s-]/g, "")
            .replace(/\s+/g, "-")
            .replace(/-+/g, "-")
            .replace(/^-+|-+$/g, "");
        setValue("slug", slug, { shouldValidate: true });
    };

    const onSubmit = async (data: ProductSchemaType) => {
        setIsSaving(true);
        setSaveError(null);
        setSaveSuccess(false);

        try {
            // L'image principale passe en premier
            const mainImage = data.images[data.mainImageIndex] ?? data.images[0];
            const orderedImages = [mainImage, ...data.images.filter((src) => src !== mainImage)];
            const payload: Partial<Product> = {
                name: data.name,
                slug: data.slug,
                price: data.price,
                badge: data.badge === "none" ? null : data.badge,
                shortDescription: data.shortDescription,
                description: data.description,
                images: orderedImages,
                weight: data.weight,
                specs: {
                    origin: data.origin,
                    harvestYear: data.harvestYear,
                    season: data.season,
                    tasteProfile: data.tasteProfile,
                    bestBefore: data.bestBefore,
                },
                nutrition: {
                    energy: data.energy,
                    carbs: data.carbs,
                    protein: data.protein,
                    sugars: data.sugars,
                    fat: data.fat,
                },
                beekeeperNote: data.beekeeperNote,
            };

            const res = await fetch(`/api/products/${productId}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });

            if (!res.ok) throw new Error("Save failed");

            setPublicSlug(data.slug);
            setValue("images", orderedImages);
            setValue("mainImageIndex", 0);
            setSaveSuccess(true);
            setTimeout(() => setSaveSuccess(false), 3000);
        } catch (error) {
            console.error("Error saving product:", error);
            setSaveError("Erreur lors de l'enregistrement");
        } finally {
            setIsSaving(false);
        }
    };

    const handleCancel = () => {
        if (isDirty) {
            if (!confirm("Vous avez des modifications non sauvegardées. Voulez-vous vraiment quitter ?")) return;
        }
        router.push("/admin/produits");
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                Chargement...
            </div>
        );
    }

    return (
        <div className="flex-1 flex flex-col min-w-0">
            <header className="sticky top-0 bg-white z-10 border-b p-4 flex items-center justify-between">
                <p role="status" className={`text-sm font-medium ${saveError ? "text-red-600" : "text-green-700"}`}>
                    {saveError ?? (saveSuccess ? "Produit enregistré" : "")}
                </p>

                <div className="flex items-center gap-2">
                    <Button variant="ghost" disabled={!publicSlug} onClick={() => router.push(`/nos-miels/${publicSlug}`)}>
                        <ExternalLink className="w-4 h-4 mr-2" /> Voir le produit public
                    </Button>
                    <Button variant="outline" onClick={handleCancel}>
                        <X className="w-4 h-4 mr-2" /> Annuler
                    </Button>
                    <Button variant="primary" onClick={handleSubmit(onSubmit)} isLoading={isSaving}>
                        <Save className="w-4 h-4 mr-2" /> Enregistrer
                    </Button>
                </div>
            </header>

            <div className="p-6 lg:p-10 space-y-8 max-w-5xl mx-auto w-full">
                <h1 className="text-3xl lg:text-4xl font-black tracking-tight leading-tight">{productName}
                </h1>
                <p className="text-slate-500 dark:text-[#bcb69a]">Mettez à jour les détails, les spécifications et
                    les notes d&apos;apiculture.</p>
                <form className="space-y-8" onSubmit={(e) => e.preventDefault()}>
                    <FormSection title="Informations générales">
                        <ProductGeneralInfo register={register} errors={errors} onGenerateSlug={generateSlug} />
                    </FormSection>

                    <FormSection title="Descriptions">
                        <ProductDescriptions register={register} errors={errors} />
                    </FormSection>

                    <FormSection title="Médias">
                        <ProductMediaUpload
                            images={images}
                            mainImageIndex={mainImageIndex}
                            onImagesChange={(imgs) => setValue("images", imgs)}
                            onMainImageChange={(i) => setValue("mainImageIndex", i)}
                        />
                    </FormSection>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <FormSection title="Spécifications techniques">
                            <ProductSpecs register={register} errors={errors} />
                        </FormSection>

                        <FormSection title="Tableau nutritionnel">
                            <ProductNutrition register={register} errors={errors} />
                        </FormSection>
                    </div>

                    <FormSection title="Notes d'apiculture">
                        <ProductApiNotes register={register} errors={errors} />
                    </FormSection>
                </form>
            </div>
        </div>
    );
}
