import { randomUUID } from "node:crypto";
import type { StoredPickupPoint } from "@/lib/data/pickup";
import type { CatalogProduct } from "@/lib/data/products";
import type { Order } from "@/lib/orders";

/** Données d'exemple des tests (Vitest et Playwright). */

/** Clients d'exemple variés, pour que l'admin locale reste lisible après les tests. */
const CUSTOMERS = [
    ["Camille", "Martin"], ["Lucas", "Bernard"], ["Chloé", "Dubois"], ["Hugo", "Thomas"], ["Léa", "Robert"],
    ["Nathan", "Richard"], ["Manon", "Petit"], ["Louis", "Durand"], ["Inès", "Leroy"], ["Gabriel", "Moreau"],
    ["Jade", "Simon"], ["Arthur", "Laurent"], ["Zoé", "Lefèvre"], ["Jules", "Michel"], ["Sarah", "Garcia"],
    ["Mathis", "David"], ["Emma", "Bertrand"], ["Yanis", "Roux"], ["Lina", "Vincent"], ["Paul", "Fournier"],
    ["Nicole", "Girard"], ["Bernard", "Bonnet"], ["Fatima", "Benali"], ["Jean-Pierre", "Lambert"], ["Monique", "Faure"],
] as const;

/** Un client d'exemple tiré au hasard : prénom, nom et prénom sans accents (pour l'e-mail). */
export function sampleCustomer() {
    const [first, last] = CUSTOMERS[Math.floor(Math.random() * CUSTOMERS.length)];
    return { name: `${first} ${last}`, first: first.normalize("NFD").replace(/[\u0300-\u036f]/g, "") };
}

/**
 * Commande d'exemple. La base de test n'est pas vidée entre les tests : la
 * référence, l'e-mail, le jeton, le marché et les miels sont uniques à chaque
 * appel, pour que les créneaux et les stocks d'un test n'en gênent pas un autre.
 */
export function sampleOrder(shared: { pointId?: string; slugs?: [string, string]; slot?: string; date?: string } = {}) {
    const unique = randomUUID().replace(/-/g, "").toUpperCase();
    const digits = String(parseInt(unique.slice(0, 8), 16) % 1_000_000).padStart(6, "0");
    const customer = sampleCustomer();
    const [chataignier, acacia] = shared.slugs ?? [`chataignier-${unique}`, `acacia-${unique}`];
    const order: Order = {
        reference: `RA-${digits}-${unique.slice(8, 12)}`,
        lines: [
            { slug: chataignier, name: "Miel de Châtaignier", weight: "500g", unitPrice: 11.1, quantity: 1, total: 11.1 },
            { slug: acacia, name: "Miel d'Acacia", weight: "500g", unitPrice: 14, quantity: 2, total: 28 },
        ],
        total: 39.1,
        pickup: {
            point: { id: shared.pointId ?? `marche-${unique}`, name: "Marché du samedi", address: "Place du marché, 16330 Village" },
            date: shared.date ?? "2026-12-26",
            slot: shared.slot ?? "09:00-09:30",
        },
        customer: {
            name: customer.name,
            email: `${customer.first}.${unique.slice(0, 8)}@Example.fr`,
            phone: "06 12 34 56 78",
            note: "Je passerai vers 9 h.",
        },
    };
    return { order, tokenHash: `hash-${unique}`, ipHash: `ip-${unique}` };
}

/** Miel d'exemple, masqué : il n'apparaît jamais sur le site pendant les tests. */
export function sampleProduct(overrides: Partial<CatalogProduct> = {}): CatalogProduct {
    return {
        slug: `test-${randomUUID().slice(0, 8)}`,
        name: "Miel de test",
        price: 9.5,
        weight: "250g",
        shortDescription: "Un miel créé par les tests automatisés.",
        description: "Un miel créé par les tests automatisés, jamais affiché sur le site.",
        image: "/images/products/miel-acacia.jpg",
        harvest: "Juillet",
        season: "été",
        taste: "moyen",
        specs: { Origine: "Charente", "Poids net": "250g" },
        featured: false,
        visible: false,
        position: 999,
        ...overrides,
    };
}

/** PNG de 1 × 1 pixel. */
export const TINY_PNG = Uint8Array.from(
    Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
        "base64"
    )
);

/** Marché d'exemple, masqué : il n'est jamais proposé aux clients pendant les tests. */
export function samplePickupPoint(overrides: Partial<StoredPickupPoint> = {}): StoredPickupPoint {
    return {
        id: `test-${randomUUID().slice(0, 8)}`,
        name: "Marché de test",
        address: "Place du test, 16000 Angoulême",
        weekday: 3,
        opens: "16:00",
        closes: "19:00",
        slotMinutes: 20,
        details: "Stand des tests",
        visible: false,
        position: 999,
        ...overrides,
    };
}
