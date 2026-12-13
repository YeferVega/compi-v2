import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next } from "next/font/google";
import { RegistrarSW } from "@/components/RegistrarSW";
import "./globals.css";

// Diseñada por el Braille Institute para baja visión: distingue I, l, 1, 0 y O.
const atkinson = Atkinson_Hyperlegible_Next({
  variable: "--font-atkinson",
  subsets: ["latin", "latin-ext"],
  display: "swap",
  adjustFontFallback: false,
  fallback: ["system-ui", "Arial", "sans-serif"],
});

export const metadata: Metadata = {
  title: "Compi",
  // Salir rápido lleva a otro sitio: el destino no debe saber que la persona venía de Compi.
  referrer: "no-referrer",
  description:
    "Cuente su problema con sus palabras y sepa a qué entidad ir y qué llevar. Gratis.",
  // Android (Chrome): respeta el tamaño de letra que la persona eligió en su teléfono.
  other: { "text-scale": "scale" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1f4fd1",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-CO" className={`${atkinson.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <a href="#contenido" className="saltar">
          Saltar al contenido
        </a>
        <RegistrarSW />
        {children}
      </body>
    </html>
  );
}
