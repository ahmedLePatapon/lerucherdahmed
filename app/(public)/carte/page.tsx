import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CalendarDays, Facebook, Globe, Instagram, Mail, MapPin, Phone, ShoppingBasket, UserPlus } from "lucide-react";
import { ownerName, upcomingMarkets } from "@/lib/businessCard";
import { contactInfo } from "@/lib/data/contact";
import { formatPickupDate, formatTime } from "@/lib/data/pickup";
import { loadAvailability, visiblePickupPoints } from "@/lib/orderStore";
import { parisClock, parisToday } from "@/lib/parisTime";
import { pageMetadata, SITE_NAME } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
    title: "Carte de visite",
    description: "Le Rucher d'Ahmed, apiculteur en Charente : téléphone, e-mail et prochains marchés où nous retrouver.",
    path: "/carte",
});

export const revalidate = 60;

const action =
    "inline-flex h-12 items-center justify-center gap-2 rounded-lg px-4 font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2";

/** Page ouverte par le QR code de la carte de visite : coordonnées, contact à enregistrer, prochains marchés. */
export default async function BusinessCardPage() {
    const { first, last } = ownerName();
    const { phone, email, social } = contactInfo;
    const now = new Date();
    const [points, availability] = await Promise.all([visiblePickupPoints(), loadAvailability(now)]);
    const markets = upcomingMarkets(points, availability.closures, { date: parisToday(now), time: parisClock(now) });

    return (
        <div className="mx-auto max-w-md px-4 pt-28 pb-16">
            <section aria-labelledby="carte-nom" className="rounded-2xl border border-border-light bg-white p-6 text-center shadow-sm">
                <Image
                    src="/images/rucher/ahmed-inspection.jpg"
                    alt={`${first} au rucher`}
                    width={112}
                    height={112}
                    priority
                    className="mx-auto mb-4 h-28 w-28 rounded-full border-4 border-primary object-cover"
                />
                <h1 id="carte-nom" className="text-2xl font-extrabold">
                    {SITE_NAME}
                </h1>
                <p className="mt-1 text-text-muted">
                    {first} {last} · Apiculteur en Charente
                </p>

                <a href="/carte/contact.vcf" download className={`${action} mt-6 w-full bg-primary text-neutral-dark hover:bg-primary-dark`}>
                    <UserPlus className="h-5 w-5" aria-hidden="true" />
                    Enregistrer le contact
                </a>
                <div className="mt-3 grid grid-cols-2 gap-3">
                    <a
                        href={`tel:${phone.replace(/\s/g, "")}`}
                        className={`${action} border-2 border-border-light hover:border-primary`}
                        aria-label={`Appeler le ${phone}`}
                    >
                        <Phone className="h-5 w-5 text-primary-ink" aria-hidden="true" />
                        Appeler
                    </a>
                    <a href={`mailto:${email}`} className={`${action} border-2 border-border-light hover:border-primary`} aria-label={`E-mail : ${email}`}>
                        <Mail className="h-5 w-5 text-primary-ink" aria-hidden="true" />
                        E-mail
                    </a>
                </div>

                <dl className="mt-6 space-y-2 text-left text-sm">
                    <div className="flex items-center gap-3">
                        <dt>
                            <Phone className="h-4 w-4 text-primary-ink" aria-hidden="true" />
                            <span className="sr-only">Téléphone</span>
                        </dt>
                        <dd className="font-semibold">{phone}</dd>
                    </div>
                    <div className="flex items-center gap-3">
                        <dt>
                            <Mail className="h-4 w-4 text-primary-ink" aria-hidden="true" />
                            <span className="sr-only">E-mail</span>
                        </dt>
                        <dd className="font-semibold break-all">{email}</dd>
                    </div>
                    <div className="flex items-center gap-3">
                        <dt>
                            <Globe className="h-4 w-4 text-primary-ink" aria-hidden="true" />
                            <span className="sr-only">Site</span>
                        </dt>
                        <dd className="font-semibold">lerucherdahmed.fr</dd>
                    </div>
                </dl>
            </section>

            <section aria-labelledby="carte-marches" className="mt-6 rounded-2xl border border-border-light bg-white p-6">
                <h2 id="carte-marches" className="mb-4 flex items-center gap-2 text-lg font-bold">
                    <CalendarDays className="h-5 w-5 text-primary-ink" aria-hidden="true" />
                    Où me retrouver
                </h2>
                {markets.length === 0 ? (
                    <p className="text-text-muted">Pas de marché prévu pour le moment : appelez-moi pour passer au rucher.</p>
                ) : (
                    <ol className="divide-y divide-border-light">
                        {markets.map(({ date, point }) => (
                            <li key={`${date}-${point.id}`} className="py-3 first:pt-0 last:pb-0">
                                <p className="font-bold first-letter:uppercase">{formatPickupDate(date).replace(/ \d{4}$/, "")}</p>
                                <p className="text-sm">
                                    {point.name} · {formatTime(point.opens)} – {formatTime(point.closes)}
                                </p>
                                <p className="mt-0.5 flex items-start gap-1 text-sm text-text-muted">
                                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                    {point.address}
                                </p>
                            </li>
                        ))}
                    </ol>
                )}
                <Link href="/commander" className={`${action} mt-5 w-full bg-neutral-dark text-white hover:bg-neutral-dark/90`}>
                    <ShoppingBasket className="h-5 w-5" aria-hidden="true" />
                    Commander en ligne
                </Link>
            </section>

            {social.facebook || social.instagram ? (
                <nav aria-label="Réseaux sociaux" className="mt-6 flex justify-center gap-4">
                    {social.facebook ? (
                        <a href={social.facebook} className="inline-flex items-center gap-2 text-sm font-semibold underline">
                            <Facebook className="h-4 w-4" aria-hidden="true" />
                            Facebook
                        </a>
                    ) : null}
                    {social.instagram ? (
                        <a href={social.instagram} className="inline-flex items-center gap-2 text-sm font-semibold underline">
                            <Instagram className="h-4 w-4" aria-hidden="true" />
                            Instagram
                        </a>
                    ) : null}
                </nav>
            ) : null}
        </div>
    );
}
