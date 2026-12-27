import { Award } from "lucide-react";
import { LOYAL_PICKUPS } from "@/lib/admin/preparation";
import { formatPrice } from "@/lib/orders";
import { cn } from "@/lib/utils";

/**
 * Commandes déjà retirées par le client : de quoi penser à un pot offert ou à
 * une remise. Mis en avant à partir de LOYAL_PICKUPS ; rien pour un nouveau client.
 */
export function LoyaltyBadge({ count, className }: { count: number; className?: string }) {
    if (count <= 0) return null;
    const loyal = count >= LOYAL_PICKUPS;
    return (
        <span
            className={cn(
                "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold",
                loyal ? "bg-primary text-neutral-dark" : "bg-accent/15 text-neutral-dark",
                className
            )}
        >
            {loyal ? <Award className="h-3.5 w-3.5" aria-hidden="true" /> : null}
            {loyal ? "Client fidèle · " : ""}
            {count} commande{count > 1 ? "s" : ""} déjà retirée{count > 1 ? "s" : ""}
        </span>
    );
}

/** Montant à encaisser, avec le total d'origine barré s'il y a une remise. */
export function DueAmount({ total, discountPercent, amountDue }: { total: number; discountPercent: number; amountDue: number }) {
    if (discountPercent <= 0) return <>{formatPrice(total)}</>;
    return (
        <>
            {formatPrice(amountDue)}{" "}
            <span className="text-xs font-semibold whitespace-nowrap text-text-muted">
                (<s>{formatPrice(total)}</s> − {discountPercent} %)
            </span>
        </>
    );
}
