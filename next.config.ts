import type { NextConfig } from "next";

// Toutes les images sont servies depuis /public : aucun domaine externe n'est autorisé.
const nextConfig: NextConfig = {
  async redirects() {
    return [
      // Ancienne page « Livraison & retours », remplacée par le retrait sur les marchés.
      { source: "/livraison", destination: "/retrait", permanent: true },
    ];
  },
};

export default nextConfig;
