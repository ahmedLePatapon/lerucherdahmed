import type { ProductImage } from "@/lib/orderStore/types";

/** Taille maximale d'une photo envoyée (le navigateur la réduit avant l'envoi). */
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

/** Formats acceptés, pour l'attribut accept du champ. */
export const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp";

/** Le format se lit dans les premiers octets du fichier, jamais dans son nom. */
export function detectImageType(bytes: Uint8Array): ProductImage["contentType"] | null {
    const starts = (signature: number[], offset = 0) => signature.every((byte, index) => bytes[offset + index] === byte);
    if (starts([0xff, 0xd8, 0xff])) return "image/jpeg";
    if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
    // « RIFF » … « WEBP »
    if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
    return null;
}

export type ImageCheck = { kind: "none" } | { kind: "ok"; image: ProductImage } | { kind: "error"; message: string };

/** Lit la photo envoyée par le formulaire ; « none » si aucun fichier n'a été choisi. */
export async function readProductImage(file: FormDataEntryValue | null): Promise<ImageCheck> {
    if (!(file instanceof File) || file.size === 0) return { kind: "none" };
    if (file.size > MAX_IMAGE_BYTES) {
        return { kind: "error", message: "Photo trop lourde : 4 Mo au plus." };
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const contentType = detectImageType(bytes);
    if (!contentType) return { kind: "error", message: "Format non reconnu : envoyez une photo JPEG, PNG ou WebP." };
    return { kind: "ok", image: { bytes, contentType } };
}
