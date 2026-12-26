/** Lecture et vérification des formulaires de l'administration. */

/** Champ texte d'un formulaire, sans espaces autour ; "" s'il manque. */
export function field(formData: FormData, name: string): string {
    const value = formData.get(name);
    return typeof value === "string" ? value.trim() : "";
}

/**
 * Nombre entier optionnel : "" → null (valeur par défaut, ou stock non
 * suivi) ; undefined si la saisie n'est pas un entier entre min et max.
 */
export function optionalInteger(value: string, min: number, max: number): number | null | undefined {
    if (value === "") return null;
    if (!/^\d+$/.test(value)) return undefined;
    const number = Number(value);
    return number >= min && number <= max ? number : undefined;
}

export const MAX_STOCK = 100_000;
export const MAX_SLOT_CAPACITY = 100;
export const MAX_CLOSURE_REASON = 200;

export function isUuid(value: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

/** Motif d'une fermeture : une ligne, 200 caractères au plus. */
export function closureReason(value: string): string {
    return value
        .replace(/[\u0000-\u001f\u007f]+/g, " ")
        .trim()
        .slice(0, MAX_CLOSURE_REASON);
}

/** Ajoute un message à afficher (?notice=…) à un chemin de l'administration. */
export function withNotice(path: string, notice: string): string {
    const url = new URL(path, "http://admin.local");
    url.searchParams.set("notice", notice);
    return `${url.pathname}${url.search}`;
}
