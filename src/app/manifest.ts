import type { MetadataRoute } from "next";

// Makes Clearday installable: home-screen name, icon, and a full-screen window without browser bars.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Clearday",
    short_name: "Clearday",
    description: "Know exactly when you'll be debt-free.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#0b0d12",
    theme_color: "#0b0d12",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      // Full-bleed square: Android crops it to its own shape, and the sun sits inside the safe zone.
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
