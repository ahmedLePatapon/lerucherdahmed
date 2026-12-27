import { contactInfo } from "@/lib/data/contact";
import {
    REFUSAL_REASONS,
    REVIEW_PUBLICATION_DAYS,
    REVIEW_RETENTION_YEARS,
} from "@/lib/reviews";

/**
 * Informations à donner aux visiteurs sur les avis (articles D111-17 et D111-18
 * du Code de la consommation) : contrôle, contrepartie, délais, modification, refus.
 */
export function ReviewRules() {
    return (
        <details className="rounded-xl border border-border-light bg-white px-5 py-3 text-sm text-text-muted">
            <summary className="cursor-pointer font-semibold text-text-main">Comment ces avis sont-ils recueillis et contrôlés ?</summary>
            <ul className="mt-3 flex list-disc flex-col gap-2 pl-5">
                <li>
                    Seuls les clients qui ont retiré une commande peuvent donner un avis, avec un lien personnel que nous leur
                    envoyons par e-mail. Chaque avis porte sur un miel de leur commande.
                </li>
                <li>Aucune contrepartie (remise, cadeau) n&apos;est offerte en échange d&apos;un avis.</li>
                <li>
                    Nous relisons chaque avis avant de le publier, au plus tard {REVIEW_PUBLICATION_DAYS} jours après l&apos;avoir
                    reçu. Les avis sont publiés sans modification, qu&apos;ils soient bons ou mauvais. Nous pouvons contacter leur
                    auteur par e-mail.
                </li>
                <li>
                    Un avis n&apos;est refusé que pour l&apos;une de ces raisons, que nous indiquons à son auteur :{" "}
                    {Object.values(REFUSAL_REASONS).join(" ; ")}.
                </li>
                <li>
                    Un avis envoyé ne se modifie pas en ligne. Son auteur peut demander son retrait à{" "}
                    <a href={`mailto:${contactInfo.email}`} className="underline">
                        {contactInfo.email}
                    </a>
                    .
                </li>
                <li>Les avis sont supprimés {REVIEW_RETENTION_YEARS} ans après le retrait de la commande.</li>
            </ul>
        </details>
    );
}
