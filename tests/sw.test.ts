import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** Carga public/sw.js con un `self` falso y devuelve el manejador de `fetch`. */
function cargar() {
  const oyentes: Record<string, (e: unknown) => void> = {};
  const guardado: string[] = [];
  const cache = { put: async (p: { url: string }) => void guardado.push(p.url), addAll: async () => {} };
  const falso = {
    location: { origin: "https://compi.test" },
    addEventListener: (t: string, f: (e: unknown) => void) => void (oyentes[t] = f),
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
  };
  const caches = { open: async () => cache, match: async () => undefined, keys: async () => [], delete: async () => true };
  new Function("self", "caches", "fetch", readFileSync("public/sw.js", "utf8"))(
    falso,
    caches,
    async () => new Response("ok"),
  );
  return { oyentes, guardado };
}

function pedir(ruta: string, metodo = "GET") {
  const { oyentes, guardado } = cargar();
  let respondio = false;
  oyentes.fetch?.({
    request: { method: metodo, url: `https://compi.test${ruta}`, mode: "cors" },
    respondWith: () => void (respondio = true),
  });
  return { respondio, guardado };
}

describe("service worker (R6)", () => {
  it.each(["/api/orientar", "/api/transcribir", "/api/voz", "/api/voz?ruta=x", "/api/faq", "/api/faq/loquesea", "/api/otra"])(
    "%s nunca pasa por la caché",
    (ruta) => {
      expect(pedir(ruta).respondio).toBe(false);
    },
  );

  it("las peticiones que no son GET nunca se interceptan", () => {
    expect(pedir("/", "POST").respondio).toBe(false);
  });

  it("la estructura de la app sí se atiende", () => {
    for (const ruta of ["/", "/_next/static/chunks/a.js", "/icono-192.png", "/manifest.webmanifest"]) {
      expect(pedir(ruta).respondio).toBe(true);
    }
  });

  it("el directorio público de sedes se guarda para verlo sin señal (red primero: se actualiza con señal)", () => {
    expect(pedir("/datos/sitios.json").respondio).toBe(true);
    const fuente = readFileSync("public/sw.js", "utf8");
    expect(fuente).toMatch(/RED_PRIMERO = \[[^\]]*"\/datos\/sitios\.json"/);
  });

  it("una ruta cualquiera (que podría llevar un caso) no se guarda", () => {
    expect(pedir("/caso/123").respondio).toBe(false);
  });

  it("el fuente lista explícitamente las cuatro rutas de /api que no se guardan", () => {
    const fuente = readFileSync("public/sw.js", "utf8");
    for (const r of ["/api/orientar", "/api/transcribir", "/api/voz", "/api/faq"]) expect(fuente).toContain(`"${r}"`);
  });
});
