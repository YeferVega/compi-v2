/* Service worker de Compi: deja abrir la app sin señal.
 * R6: nunca guarda lo que la persona cuenta ni lo que responde el servidor sobre su caso. */
const VERSION = "compi-v1";

// Rutas que NUNCA se guardan ni se sirven desde la caché (R6). Lista explícita.
const NUNCA_GUARDAR = ["/api/orientar", "/api/transcribir", "/api/voz", "/api/faq"];

// Estructura de la app que sí se guarda: la página, sus archivos de Next, íconos y manifest.
const PREFIJOS_ESTATICOS = ["/_next/static/", "/icono-"];
const EXACTAS = ["/", "/manifest.webmanifest", "/datos/sitios.json"];
// Se piden a la red primero (siempre frescos con señal) y se sirven de la caché sin señal.
// El directorio de sedes es público: no lleva nada de la persona.
const RED_PRIMERO = ["/", "/datos/sitios.json"];

function esApi(ruta) {
  return ruta === "/api" || ruta.startsWith("/api/") || NUNCA_GUARDAR.some((r) => ruta === r || ruta.startsWith(r + "/"));
}

function seGuarda(ruta) {
  return !esApi(ruta) && (EXACTAS.includes(ruta) || PREFIJOS_ESTATICOS.some((p) => ruta.startsWith(p)));
}

self.addEventListener("install", (evento) => {
  evento.waitUntil(
    caches
      .open(VERSION)
      .then((c) => c.addAll(["/", "/manifest.webmanifest", "/icono-192.png", "/icono-512.png"]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((claves) => Promise.all(claves.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (evento) => {
  const peticion = evento.request;
  if (peticion.method !== "GET") return;
  const url = new URL(peticion.url);
  if (url.origin !== self.location.origin) return;
  // Todo lo que no es estructura (incluida /api/*) pasa directo a la red, sin tocar la caché.
  if (!seGuarda(url.pathname)) return;

  // Red primero para la página (siempre fresca con señal); caché si no hay red. Archivos con hash: caché primero.
  const esPagina = peticion.mode === "navigate" || RED_PRIMERO.includes(url.pathname);
  evento.respondWith(
    esPagina
      ? fetch(peticion)
          .then((r) => {
            if (r.ok) {
              const copia = r.clone();
              caches.open(VERSION).then((c) => c.put(peticion, copia));
            }
            return r;
          })
          .catch(() =>
            caches
              .match(peticion)
              .then((r) => r ?? (url.pathname === "/datos/sitios.json" ? Response.error() : caches.match("/"))),
          )
      : caches.match(peticion).then(
          (r) =>
            r ??
            fetch(peticion).then((n) => {
              if (n.ok) {
                const copia = n.clone();
                caches.open(VERSION).then((c) => c.put(peticion, copia));
              }
              return n;
            }),
        ),
  );
});
