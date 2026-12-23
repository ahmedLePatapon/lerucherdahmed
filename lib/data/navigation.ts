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
    { label: "Conditions générales de vente", href: "/cgv" },
    { label: "Politique de confidentialité", href: "/politique-de-confidentialite" },
    { label: "Mentions légales", href: "/mentions-legales" },
];
