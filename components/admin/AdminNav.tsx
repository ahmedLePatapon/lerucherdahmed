"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS = [
    { href: "/admin", label: "Commandes" },
    { href: "/admin/preparation", label: "Préparation" },
    { href: "/admin/clients", label: "Clients" },
    { href: "/admin/avis", label: "Avis" },
    { href: "/admin/retractations", label: "Rétractations" },
    { href: "/admin/produits", label: "Produits" },
    { href: "/admin/stock", label: "Stock" },
    { href: "/admin/marches", label: "Marchés" },
    { href: "/admin/carte", label: "Carte de visite" },
];

export function AdminNav() {
    const pathname = usePathname();
    return (
        <nav aria-label="Administration">
            <ul className="flex flex-wrap gap-1">
                {LINKS.map((link) => {
                    const current = link.href === "/admin" ? pathname === link.href : pathname.startsWith(link.href);
                    return (
                        <li key={link.href}>
                            <Link
                                href={link.href}
                                aria-current={current ? "page" : undefined}
                                className={cn(
                                    "inline-flex h-10 items-center rounded-lg px-3 text-sm font-semibold",
                                    current ? "bg-primary text-neutral-dark" : "hover:bg-primary/10"
                                )}
                            >
                                {link.label}
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}
