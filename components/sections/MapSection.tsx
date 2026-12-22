import Image from "next/image";
import { MapPin } from "lucide-react";
import { terroirs } from "@/lib/data/terroirs";

export function MapSection() {
    return (
        <section className="py-16 bg-white dark:bg-background-dark">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center">
                <h2 className="mb-12 text-2xl font-bold text-secondary dark:text-white">Situé au cœur de la Charente</h2>
                <div className="relative w-full h-[400px] rounded-3xl overflow-hidden shadow-inner bg-[#F5F2EB] dark:bg-white/5">
                    <Image
                        src="/images/bannier_cognac.jpg"
                        alt="Vignes et campagne charentaise en automne"
                        fill
                        sizes="(max-width: 1280px) 100vw, 1280px"
                        className="object-cover"
                    />
                    <ul className="absolute inset-x-0 bottom-6 flex flex-wrap justify-center gap-3 px-4">
                        {terroirs.map((terroir) => (
                            <li
                                key={terroir.id}
                                className="flex items-center gap-1.5 bg-white/95 px-3 py-1.5 rounded-full text-sm font-bold shadow-md"
                            >
                                <MapPin size={14} className="text-primary" aria-hidden="true" />
                                {terroir.name}
                                <span className="font-normal text-text-muted">({terroir.postalCode})</span>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        </section>
    );
}

export default MapSection;
