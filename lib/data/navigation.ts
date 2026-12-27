import { WITHDRAWAL_LINK_LABEL, WITHDRAWAL_PATH } from "@/lib/withdrawals";

export interface NavItem {
    label: string;
    href: string;
}

export const mainNavigation: NavItem[] = [
    { label: "Accueil", href: "/" },
    { label: "Nos Miels", href: "/nos-miels" },
    { label: "Nos Ruchers", href: "/nos-ruchers" },
    { label: "À propos", href: "/a-propos" },
    { label: "Contact", href: "/contact" },
];

export const footerNavigation: NavItem[] = [
    { label: "Accueil", href: "/" },
    { label: "Nos Miels", href: "/nos-miels" },
    { label: "Nos Ruchers", href: "/nos-ruchers" },
    { label: "À propos", href: "/a-propos" },
    { label: "Contact", href: "/contact" },
];

export const footerInfoLinks: NavItem[] = [
    { label: "Retrait des commandes", href: "/retrait" },
    { label: WITHDRAWAL_LINK_LABEL, href: WITHDRAWAL_PATH },
    { label: "Conditions générales de vente", href: "/cgv" },
    { label: "Politique de confidentialité", href: "/politique-de-confidentialite" },
    { label: "Mentions légales", href: "/mentions-legales" },
];
