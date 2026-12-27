import Link from "next/link";
import { Logo } from "./Logo";

const LEGAL_LINKS = [
    { href: "/contact", label: "Contact" },
    { href: "/mentions-legales", label: "Mentions légales" },
    { href: "/politique-de-confidentialite", label: "Confidentialité" },
];

/** En-tête du site en construction : le nom et le contact, rien d'autre. */
export function ConstructionHeader() {
    return (
        <header className="fixed top-0 z-50 w-full border-b border-border-light bg-background-light/90 backdrop-blur-md">
            <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-4 lg:px-8">
                <Logo />
                <Link
                    href="/contact"
                    className="flex h-10 shrink-0 items-center rounded-lg bg-primary px-4 text-sm whitespace-nowrap sm:px-6 font-bold text-neutral-dark transition-colors hover:bg-primary-dark"
                >
                    Nous contacter
                </Link>
            </div>
        </header>
    );
}

/** Pied de page du site en construction : contact et pages légales. */
export function ConstructionFooter() {
    return (
        <footer className="border-t border-border-light py-8">
            <nav aria-label="Informations" className="mx-auto max-w-7xl px-4 lg:px-8">
                <ul className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm">
                    {LEGAL_LINKS.map((link) => (
                        <li key={link.href}>
                            <Link href={link.href} className="text-text-muted underline-offset-4 hover:underline">
                                {link.label}
                            </Link>
                        </li>
                    ))}
                </ul>
            </nav>
        </footer>
    );
}
