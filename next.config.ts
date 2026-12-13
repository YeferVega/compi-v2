import type { NextConfig } from "next";

export interface Cabecera {
  readonly key: string;
  readonly value: string;
}

/**
 * Cabeceras de seguridad de todas las rutas. Sin nonce: forzaría el render dinámico de todas las páginas,
 * así que `'unsafe-inline'` en scripts es el costo aceptado. `worker-src`/`manifest-src` cubren el service
 * worker y el manifest; `img-src data: blob:` el QR generado en el navegador. Sin `form-action`: los enlaces
 * externos (p. ej. wa.me) no son formularios y no deben bloquearse.
 */
export function construirCabeceras(desarrollo: boolean): Cabecera[] {
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${desarrollo ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "media-src 'self' blob:",
    "connect-src 'self'",
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
    // En localhost sin HTTPS forzaría las peticiones a https y rompería el desarrollo.
    ...(desarrollo ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
  return [
    { key: "Content-Security-Policy", value: csp },
    { key: "Permissions-Policy", value: "microphone=(self), geolocation=(self), camera=(), payment=(), usb=()" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    // Igual que `referrer: "no-referrer"` de la salida rápida (src/app/layout.tsx).
    { key: "Referrer-Policy", value: "no-referrer" },
    { key: "X-Frame-Options", value: "DENY" },
  ];
}

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: construirCabeceras(process.env.NODE_ENV === "development") }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
