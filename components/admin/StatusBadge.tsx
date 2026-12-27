import { STATUS_LABELS } from "@/lib/admin/orders";
import type { OrderStatus } from "@/lib/orderStore/types";
import { cn } from "@/lib/utils";

const TONES: Record<OrderStatus, string> = {
    en_attente: "bg-neutral-100 text-text-muted",
    confirmee: "bg-primary/20 text-primary-ink",
    retiree: "bg-accent/10 text-[#46601a]",
    non_retiree: "bg-red-50 text-red-800",
    annulee: "bg-neutral-100 text-text-muted line-through",
    expiree: "bg-neutral-100 text-text-muted",
};

export function StatusBadge({ status }: { status: OrderStatus }) {
    return (
        <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold", TONES[status])}>
            {STATUS_LABELS[status]}
        </span>
    );
}
