'use client';
import React from 'react';
import HeaderAdmin from './HeaderAdmin';
import Sidebar from './Sidebar';
import { usePathname } from 'next/navigation';

export default function AdminShell({ children }: { children: React.ReactNode }) {
    const [mobileOpen, setMobileOpen] = React.useState(false);

    const pathname = usePathname();

    return (
        <>
            <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
            <div className="min-h-screen md:pl-64 bg-background">
                <HeaderAdmin onOpenMobile={() => setMobileOpen(true)} pathname={pathname} />
                <main className="p-6">
                    {children}
                </main>
            </div>
        </>
    );
}
