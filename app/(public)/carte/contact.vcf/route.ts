import { businessVCard } from "@/lib/businessCard";

/** Fiche contact à enregistrer dans le téléphone (bouton « Enregistrer le contact » de /carte). */
export function GET() {
    return new Response(businessVCard(), {
        headers: {
            "Content-Type": "text/vcard; charset=utf-8",
            "Content-Disposition": 'attachment; filename="le-rucher-d-ahmed.vcf"',
            "Cache-Control": "public, max-age=3600",
        },
    });
}
