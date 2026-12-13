import type { MetadataRoute } from "next";

/** Nombre neutro a propósito: en la pantalla del teléfono no debe decir de qué trata (discreción). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Compi",
    short_name: "Compi",
    description: "Cuente su problema con sus palabras y sepa a qué entidad ir. Gratis.",
    lang: "es-CO",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#1f4fd1",
    icons: [
      { src: "/icono-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icono-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icono-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
