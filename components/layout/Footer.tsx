import Link from "next/link";
import { Phone, Mail, MapPin } from "lucide-react";
import { Logo } from "./Logo";
import { footerInfoLinks, footerNavigation } from "@/lib/data/navigation";
import { contactInfo } from "@/lib/data/contact";

export function Footer() {
    return (
        <footer className="bg-[#151515] pt-20 pb-10 border-t border-white/10">
            <div className="max-w-7xl mx-auto px-4 lg:px-8">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-12 mb-16">
                    <div className="flex flex-col gap-4">
                        <Logo variant="light" size="sm" />
                        <p className="text-text-muted-light text-sm leading-relaxed">
                            Miel artisanal 100% naturel, produit avec passion en Charente.
                            Découvrez l&apos;authenticité de nos saveurs.
                        </p>
                        <div className="flex flex-col gap-3 mt-4">
                            <a
                                href={`tel:${contactInfo.phone.replace(/\s/g, "")}`}
                                className="flex items-center gap-2 text-text-muted-light hover:text-primary text-sm transition-colors"
                            >
                                <Phone size={16} aria-hidden="true" />
                                {contactInfo.phone}
                            </a>
                            <a
                                href={`mailto:${contactInfo.email}`}
                                className="flex items-center gap-2 text-text-muted-light hover:text-primary text-sm transition-colors"
                            >
                                <Mail size={16} aria-hidden="true" />
                                {contactInfo.email}
                            </a>
                            <div className="flex items-start gap-2 text-text-muted-light text-sm">
                                <MapPin size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                                <span>Charente, France</span>
                            </div>
                        </div>
                    </div>

                    <nav aria-label="Navigation du pied de page">
                        <h3 className="text-white font-bold mb-6">Navigation</h3>
                        <ul className="space-y-3">
                            {footerNavigation.map((link) => (
                                <li key={link.href}>
                                    <Link
                                        href={link.href}
                                        className="text-text-muted-light hover:text-primary text-sm transition-colors"
                                    >
                                        {link.label}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </nav>

                    <nav aria-label="Informations légales">
                        <h3 className="text-white font-bold mb-6">Informations</h3>
                        <ul className="space-y-3">
                            {footerInfoLinks.map((link) => (
                                <li key={link.href}>
                                    <Link
                                        href={link.href}
                                        className="text-text-muted-light hover:text-primary text-sm transition-colors"
                                    >
                                        {link.label}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </nav>
                </div>

                <div className="border-t border-white/10 pt-8 flex flex-col md:flex-row justify-between items-center gap-4">
                    <p className="text-text-muted-light text-xs">
                        © {new Date().getFullYear()} Le Rucher d&apos;Ahmed. Tous droits réservés.
                    </p>
                    <p className="text-text-muted-light text-xs">Fait avec ❤️ en Charente</p>
                </div>
            </div>
        </footer>
    );
}
