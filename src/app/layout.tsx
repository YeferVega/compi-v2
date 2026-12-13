import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next } from "next/font/google";
import { SCRIPT_PREFERENCIAS } from "@/components/preferencias";
import "./globals.css";

// Diseñada por el Braille Institute para baja visión: distingue I, l, 1, 0 y O.
const atkinson = Atkinson_Hyperlegible_Next({
  variable: "--font-atkinson",
  subsets: ["latin", "latin-ext"],
  adjustFontFallback: false,
  fallback: ["system-ui", "Arial", "sans-serif"],
});

export const metadata: Metadata = {
  title: "Compi · Orientación de justicia",
  description:
    "Cuente su problema con sus palabras y sepa a qué entidad ir, qué llevar y qué alternativas tiene. Gratis.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0026ff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a1a7a" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-tema y data-letra los pone el script antes de pintar; difieren del HTML del servidor a propósito.
    <html lang="es-CO" className={`${atkinson.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_PREFERENCIAS }} />
      </head>
      <body className="flex min-h-full flex-col">
        <a href="#contenido" className="saltar">
          Saltar al contenido
        </a>
        {children}
      </body>
    </html>
  );
}
