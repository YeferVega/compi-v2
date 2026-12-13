import { TIPOS_SITIO, type TipoSitio } from "@/domain/tipos-sitio";

/**
 * Sitios de atención cercanos. Lógica pura: la distancia se calcula en el teléfono y la
 * ubicación de la persona nunca se envía al servidor (R6). Datos: public/datos/sitios.json,
 * que arma `npm run sitios` desde datos.gov.co.
 */

/** Tipos que tienen datos propios; los demás se buscan en Google Maps. */
export const TIPOS_CON_DATOS: ReadonlyArray<TipoSitio> = ["comisaria_familia", "casa_justicia"];

export interface Punto {
  readonly lat: number;
  readonly lng: number;
}

export interface Sitio {
  readonly tipo: TipoSitio;
  readonly nombre: string;
  readonly direccion?: string;
  readonly telefono?: string;
  readonly horario?: string;
  readonly municipio: string;
  readonly departamento: string;
  readonly lat?: number;
  readonly lng?: number;
  /** Ubicación aproximada (Casas de Justicia): solo para ordenar, nunca para mostrar ni para navegar. */
  readonly aprox?: Punto;
}

export interface DatosSitios {
  readonly actualizado: string;
  readonly fuentes: ReadonlyArray<{ readonly nombre: string; readonly url: string }>;
  readonly sitios: ReadonlyArray<Sitio>;
}

export interface Lugar {
  readonly municipio: string;
  readonly departamento: string;
}

export interface SitioCercano extends Sitio {
  /** Distancia en línea recta; solo si el sitio tiene coordenadas exactas. */
  readonly km?: number;
}

/** Más de esto, ya no es "cerca". */
export const RADIO_KM = 40;

/** 'Bogotá, D.C.' -> 'bogota'. Sirve para cruzar municipios entre conjuntos de datos. */
export function claveMunicipio(t: string): string {
  return t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\b(d\.?\s*c\.?|distrito capital)(?=\s|$|[^a-z])/g, "")
    .replace(/[^a-z ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** El directorio de Casas de Justicia escribe "Bogotá Kennedy" o "Armenia (Quindio)". */
function esDelMunicipio(sitio: Sitio, lugar: Lugar): boolean {
  const s = claveMunicipio(sitio.municipio);
  const m = claveMunicipio(lugar.municipio);
  return s === m || s.startsWith(`${m} `);
}

/** Distancia en línea recta (fórmula del semiverseno), en km. */
export function distanciaKm(a: Punto, b: Punto): number {
  const rad = (g: number) => (g * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

function coordenadas(s: Sitio): Punto | null {
  return typeof s.lat === "number" && typeof s.lng === "number" ? { lat: s.lat, lng: s.lng } : null;
}

/** Municipio aproximado: el del sitio con coordenadas más cercano, si queda a menos de RADIO_KM. */
export function lugarAproximado(datos: DatosSitios, punto: Punto): Lugar | null {
  let mejor: Sitio | null = null;
  let menor = Infinity;
  for (const s of datos.sitios) {
    const c = coordenadas(s);
    if (!c) continue;
    const d = distanciaKm(punto, c);
    if (d < menor) {
      menor = d;
      mejor = s;
    }
  }
  return mejor && menor <= RADIO_KM ? { municipio: mejor.municipio, departamento: mejor.departamento } : null;
}

/**
 * Sitios de un tipo, del más cercano al más lejano. Con ubicación: los que quedan a menos
 * de RADIO_KM (exacta o aproximada), y después los demás del municipio. Sin ubicación:
 * los del municipio elegido, por nombre.
 */
export function sitiosCercanos(
  datos: DatosSitios,
  tipo: TipoSitio,
  lugar: Lugar | null,
  punto: Punto | null,
): SitioCercano[] {
  const delTipo = datos.sitios.filter((s) => s.tipo === tipo);
  const cercanos: { sitio: SitioCercano; orden: number }[] = [];
  if (punto) {
    for (const s of delTipo) {
      const exacta = coordenadas(s);
      const donde = exacta ?? s.aprox;
      if (!donde) continue;
      const km = distanciaKm(punto, donde);
      if (km <= RADIO_KM) cercanos.push({ sitio: exacta ? { ...s, km } : s, orden: km });
    }
    cercanos.sort((a, b) => a.orden - b.orden);
  }
  const clave = (s: Sitio) => `${s.nombre}|${s.municipio}`;
  const yaEstan = new Set(cercanos.map((c) => clave(c.sitio)));
  const delMunicipio = lugar
    ? delTipo
        .filter((s) => esDelMunicipio(s, lugar) && !yaEstan.has(clave(s)))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
    : [];
  return [...cercanos.map((c) => c.sitio), ...delMunicipio];
}

/** Departamentos y sus municipios con datos, en orden alfabético, para elegir a mano. */
export function listaDeLugares(datos: DatosSitios): Map<string, string[]> {
  const mapa = new Map<string, Set<string>>();
  for (const s of datos.sitios) {
    if (s.tipo !== "comisaria_familia") continue; // el directorio de comisarías trae el nombre limpio del municipio
    const municipios = mapa.get(s.departamento) ?? new Set<string>();
    municipios.add(s.municipio);
    mapa.set(s.departamento, municipios);
  }
  return new Map(
    [...mapa.entries()]
      .sort(([a], [b]) => a.localeCompare(b, "es"))
      .map(([d, ms]) => [d, [...ms].sort((a, b) => a.localeCompare(b, "es"))]),
  );
}

export function textoDistancia(km: number): string {
  if (km < 1) return `A ${Math.max(100, Math.round(km * 10) * 100)} metros`;
  return `A ${km.toLocaleString("es-CO", { maximumFractionDigits: 1 })} km`;
}

/** Solo números de teléfono limpios se vuelven enlace para llamar. */
export function enlaceTelefono(t: string): string | null {
  const digitos = t.replace(/[\s()-]/g, "");
  return /^\+?\d{7,13}$/.test(digitos) ? `tel:${digitos}` : null;
}

/* Enlaces a mapas. Para "Cómo llegar" no se envía la ubicación de la persona:
   la app de mapas la toma del teléfono. */

export function enlaceComoLlegar(s: Sitio): string {
  const c = coordenadas(s);
  if (c) return `https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}`;
  const consulta = [s.nombre, s.direccion, s.municipio, s.departamento].filter(Boolean).join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(consulta)}`;
}

export function enlaceWaze(s: Sitio): string {
  const c = coordenadas(s);
  if (c) return `https://waze.com/ul?ll=${c.lat},${c.lng}&navigate=yes`;
  return `https://waze.com/ul?q=${encodeURIComponent([s.direccion, s.municipio].filter(Boolean).join(", "))}`;
}

/** Búsqueda en Google Maps por municipio, nunca por coordenadas de la persona. */
export function enlaceBuscar(tipo: TipoSitio, lugar: Lugar | null): string {
  const donde = lugar ? `${lugar.municipio}, ${lugar.departamento}` : "cerca de mí";
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${TIPOS_SITIO[tipo].busqueda} ${donde}`)}`;
}
