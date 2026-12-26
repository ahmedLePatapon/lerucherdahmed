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

const nextConfig: NextConfig = {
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
