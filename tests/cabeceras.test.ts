import { describe, expect, it } from "vitest";
import nextConfig, { construirCabeceras } from "../next.config";

async function cabecerasDe(ruta: string): Promise<Map<string, string>> {
  const reglas = (await nextConfig.headers?.()) ?? [];
  const mapa = new Map<string, string>();
  for (const regla of reglas) {
    // Solo la regla global ("/:path*") aplica a todas las rutas.
    if (regla.source === ruta) for (const { key: nombre, value } of regla.headers) mapa.set(nombre.toLowerCase(), value);
  }
  return mapa;
}

describe("cabeceras de seguridad (CA65)", () => {
  it("todas las rutas reciben CSP con frame-ancestors 'none' y object-src 'none'", async () => {
    const csp = (await cabecerasDe("/:path*")).get("content-security-policy") ?? "";
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("base-uri 'self'");
  });

  it("la CSP admite service worker, manifest, imágenes data:/blob: (QR) y no bloquea enlaces a wa.me", async () => {
    const csp = (await cabecerasDe("/:path*")).get("content-security-policy") ?? "";
    expect(csp).toContain("worker-src 'self'");
    expect(csp).toContain("manifest-src 'self'");
    expect(csp).toMatch(/img-src 'self' data: blob:/);
    expect(csp).not.toContain("form-action");
  });

  it("Permissions-Policy: micrófono solo propio y cámara cerrada", async () => {
    const permisos = (await cabecerasDe("/:path*")).get("permissions-policy") ?? "";
    expect(permisos).toContain("microphone=(self)");
    expect(permisos).toContain("camera=()");
  });

  it("nosniff, Referrer-Policy no-referrer (igual que la salida rápida) y X-Frame-Options DENY", async () => {
    const h = await cabecerasDe("/:path*");
    expect(h.get("x-content-type-options")).toBe("nosniff");
    expect(h.get("referrer-policy")).toBe("no-referrer");
    expect(h.get("x-frame-options")).toBe("DENY");
  });

  it("'unsafe-eval' solo en desarrollo", () => {
    const texto = (desarrollo: boolean) =>
      construirCabeceras(desarrollo).find((h) => h.key === "Content-Security-Policy")?.value ?? "";
    expect(texto(true)).toContain("'unsafe-eval'");
    expect(texto(false)).not.toContain("'unsafe-eval'");
  });
});
