import type { NextConfig } from "next";

/**
 * Images autorisées : celles de /public, et les photos des produits envoyées
 * depuis l'administration (dossier public « produits » de Supabase Storage).
 */
function productPhotos(): { remotePatterns: URL[]; dangerouslyAllowLocalIP: boolean } {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl) return { remotePatterns: [], dangerouslyAllowLocalIP: false };
  const url = new URL(supabaseUrl);
  return {
    remotePatterns: [new URL("/storage/v1/object/public/produits/**", url)],
    // Le Supabase local (tests, développement) tourne sur 127.0.0.1.
    dangerouslyAllowLocalIP: ["127.0.0.1", "localhost"].includes(url.hostname),
  };
}

/**
 * Origines autorisées. Les pages sont pré-rendues : sans jeton par requête, les
 * scripts intégrés de Next.js demandent 'unsafe-inline'. En développement,
 * Next.js a aussi besoin de 'unsafe-eval' et de sa connexion WebSocket.
 */
function contentSecurityPolicy(): string {
  const dev = process.env.NODE_ENV === "development";
  const turnstile = "https://challenges.cloudflare.com";
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline' ${turnstile}${dev ? " 'unsafe-eval' https://va.vercel-scripts.com" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${dev ? " ws:" : ""}`,
    `frame-src ${turnstile} https://www.google.com`,
    "frame-ancestors 'none'",
    "form-action 'self'",
    "base-uri 'self'",
    "object-src 'none'",
  ].join("; ");
}

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy() },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  images: productPhotos(),
  experimental: {
    serverActions: {
      // Une photo de produit fait 4 Mo au plus (réduite avant l'envoi par le navigateur).
      bodySizeLimit: "5mb",
    },
  },
  async redirects() {
    return [
      // Ancienne page « Livraison & retours », remplacée par le retrait sur les marchés.
      { source: "/livraison", destination: "/retrait", permanent: true },
    ];
  },
};

export default nextConfig;
