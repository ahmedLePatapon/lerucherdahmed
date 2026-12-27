import { Star } from "lucide-react";
import { formatRating } from "@/lib/reviews";
import { cn } from "@/lib/utils";

/** Note en étoiles, arrondie à l'étoile ; la note exacte est lue par les lecteurs d'écran. */
export function Stars({ rating, size = 18 }: { rating: number; size?: number }) {
    return (
        <span role="img" aria-label={`${formatRating(rating)} sur 5`} className="inline-flex gap-0.5">
            {[1, 2, 3, 4, 5].map((value) => (
                <Star
                    key={value}
                    size={size}
                    aria-hidden="true"
                    className={cn(value <= Math.round(rating) ? "fill-primary text-primary-dark" : "text-neutral-400")}
                />
            ))}
        </span>
    );
}
