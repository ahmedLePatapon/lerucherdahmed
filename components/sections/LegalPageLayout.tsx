import type { ReactNode } from "react";
import { HeroSectionP } from "./HeroSectionP";
import { TableOfContents } from "./TableOfContents";

interface LegalPageLayoutProps {
    title: string;
    description: string;
    lastUpdate: string;
    toc: { href: string; label: string }[];
    children: ReactNode;
}

/** Mise en page commune des pages légales : sommaire collant à gauche, contenu à droite. */
export function LegalPageLayout({ title, description, lastUpdate, toc, children }: LegalPageLayoutProps) {
    return (
        <div className="grow">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 lg:py-20">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 py-10 lg:py-20">
                    <aside className="lg:col-span-3 hidden lg:block">
                        <TableOfContents items={toc} />
                    </aside>
                    <article className="lg:col-span-9 w-full max-w-[800px] flex flex-col gap-10">
                        <HeroSectionP title={title} description={description} date={lastUpdate} />
                        {children}
                    </article>
                </div>
            </div>
        </div>
    );
}

interface LegalArticleProps {
    id: string;
    title: string;
    children: ReactNode;
}

export function LegalArticle({ id, title, children }: LegalArticleProps) {
    return (
        <section id={id} className="scroll-mt-28">
            <div className="mb-4 border-l-4 border-primary pl-4">
                <h2 className="text-2xl font-bold text-brand-black">{title}</h2>
            </div>
            <div className="space-y-4 text-gray-700 leading-relaxed [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-1 [&_strong]:text-text-main">
                {children}
            </div>
        </section>
    );
}
