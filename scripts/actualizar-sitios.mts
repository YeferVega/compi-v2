/**
 * Descarga de datos.gov.co los sitios de atención y arma public/datos/sitios.json.
 *
 *   npm run sitios
 *
 * Fuentes (Ministerio de Justicia y del Derecho):
 * - Caracterización de las comisarías de familia (7tuu-upb2): tiene coordenadas.
 * - Directorio de Casas de Justicia y Centros de Convivencia Ciudadana (bmcc-69wd):
 *   no tiene coordenadas. Se les calcula una ubicación aproximada (`aprox`) con las
 *   comisarías de su localidad, solo para ordenarlas por cercanía: no se muestra
 *   como distancia y "Cómo llegar" busca la dirección.
 *
 * El archivo se descarga en el teléfono solo cuando la persona pide ver los
 * sitios cercanos, y la distancia se calcula ahí: la ubicación no sale del teléfono.
 */
import { mkdir, writeFile } from "node:fs/promises";

const API = "https://www.datos.gov.co/resource";
const COMISARIAS = "7tuu-upb2";
const CASAS = "bmcc-69wd";

type Fila = Record<string, string | undefined>;

async function bajar(id: string): Promise<Fila[]> {
  const r = await fetch(`${API}/${id}.json?$limit=10000`);
  if (!r.ok) throw new Error(`datos.gov.co respondió ${r.status} para ${id}`);
  return (await r.json()) as Fila[];
}

function limpiar(t: string | undefined): string | undefined {
  const v = (t ?? "").replace(/\s+/g, " ").trim();
  return !v || /^(null|n\/a|na|no aplica|-)$/i.test(v) ? undefined : v;
}

/** Quita "No tiene" y similares, y pasa los indicativos viejos al formato de 2021: (1) 3779595 -> 601 3779595. */
function telefono(t: string | undefined): string | undefined {
  const v = limpiar(t)?.replace(/^tel[eé]fonos?:?\s*/i, "");
  if (!v || /^(no |sin |ninguno|no$)/i.test(v)) return undefined;
  return v.replace(/(^|[^\d+])\(?([1-8])\)?\s*(\d{7})\b/g, "$160$2 $3");
}

/** 'Bogotá, D.C.' -> 'bogota'. Igual que en src/domain/sitios.ts. */
function clave(t: string): string {
  return t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\b(d\.?\s*c\.?|distrito capital)\b/g, "")
    .replace(/[^a-z ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function titulo(t: string): string {
  return t
    .toLowerCase()
    .replace(/(^|[\s(-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase())
    .replace(/\bD\.c\./g, "D.C.")
    .replace(/\b(De|Del|La|Las|Los|Y|En)\b(?!$)/g, (m) => m.toLowerCase());
}

/** Pone en tipo título los nombres escritos todo en mayúsculas. */
function nombrePropio(t: string): string {
  const letras = t.replace(/[^\p{L}]/gu, "");
  return letras && letras === letras.toUpperCase() ? titulo(t) : t;
}

/** Convierte 6°18'27.0"N 75°33'06.0"W a [6.3075, -75.5517]. Las columnas decimales del conjunto vienen dañadas. */
function coordenadas(t: string | undefined): [number, number] | undefined {
  const partes = [...(t ?? "").matchAll(/(\d+)\s*°\s*(\d+)\s*'\s*([\d.,]+)\s*"?\s*([NSEWO])/g)];
  if (partes.length !== 2) return undefined;
  const [lat, lng] = partes.map(([, g, m, s = "", h = ""]) => {
    const v = Number(g) + Number(m) / 60 + Number(s.replace(",", ".")) / 3600;
    return "SWO".includes(h) ? -v : v;
  });
  // Dentro de Colombia, o el dato está mal.
  if (lat === undefined || lng === undefined) return undefined;
  if (lat < -4.3 || lat > 13.6 || lng < -82 || lng > -66) return undefined;
  return [Math.round(lat * 1e5) / 1e5, Math.round(lng * 1e5) / 1e5];
}

interface Sitio {
  tipo: string;
  nombre: string;
  direccion?: string;
  telefono?: string;
  horario?: string;
  municipio: string;
  departamento: string;
  lat?: number;
  lng?: number;
  aprox?: { lat: number; lng: number };
}

const VACIAS = new Set(["casa", "justicia", "centro", "convivencia", "ciudadana", "comisaria", "familia", "sur", "norte", "del", "las", "los"]);

function distanciaKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (g: number) => (g * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

function centro(puntos: { lat: number; lng: number }[]) {
  const r = (n: number) => Math.round(n * 1e4) / 1e4;
  return {
    lat: r(puntos.reduce((s, p) => s + p.lat, 0) / puntos.length),
    lng: r(puntos.reduce((s, p) => s + p.lng, 0) / puntos.length),
  };
}

/**
 * Ubicación aproximada de cada Casa de Justicia: el centro de las comisarías
 * de su localidad (nombre en común, como "Kennedy"), o del municipio si es
 * pequeño (todas sus comisarías a menos de 5 km entre sí).
 */
function ubicarCasas(sitios: Sitio[]) {
  const comisarias = sitios.filter(
    (s): s is Sitio & { lat: number; lng: number } => s.tipo === "comisaria_familia" && typeof s.lat === "number",
  );
  for (const casa of sitios) {
    if (casa.tipo !== "casa_justicia") continue;
    const mun = clave(casa.municipio);
    const delMunicipio = comisarias.filter((c) => {
      const m = clave(c.municipio);
      return mun === m || mun.startsWith(`${m} `);
    });
    const primera = delMunicipio[0];
    if (!primera) continue;
    const base = clave(primera.municipio).split(" ");
    const palabras = clave(casa.nombre)
      .split(" ")
      .filter((p) => p.length >= 4 && !VACIAS.has(p) && !base.includes(p));
    // La primera palabra que coincide: "Suba Ciudad Jardín" es de Suba, no de Ciudad Bolívar.
    const coincide = (c: Sitio, p: string) => clave(c.nombre).split(" ").includes(p);
    const palabra = palabras.find((p) => delMunicipio.some((c) => coincide(c, p)));
    const parecidas = palabra ? delMunicipio.filter((c) => coincide(c, palabra)) : [];
    const pequeno = delMunicipio.every((a) => delMunicipio.every((b) => distanciaKm(a, b) < 5));
    const grupo = parecidas.length ? parecidas : pequeno ? delMunicipio : [];
    if (grupo.length) casa.aprox = centro(grupo);
  }
}

const [comisarias, casas] = await Promise.all([bajar(COMISARIAS), bajar(CASAS)]);

const sitios: Sitio[] = [
  ...comisarias.map((f): Sitio => {
    const c = coordenadas(f.coordenadas_de_ubicaci_n);
    const municipio = titulo(limpiar(f.nombre_1) ?? "");
    const crudo = limpiar(f.nombre_comisaria);
    const nombre = crudo && nombrePropio(crudo);
    return {
      tipo: "comisaria_familia",
      nombre: nombre && /comisar/i.test(nombre) ? nombre : `Comisaría de Familia ${nombre ?? ""}`.trim(),
      direccion: limpiar(f.direcci_n_comisara),
      telefono: telefono(f.telefono_de_contacto),
      horario: limpiar(f.horario_de_atenci_n),
      municipio,
      departamento: titulo(limpiar(f.nombre) ?? ""),
      lat: c?.[0],
      lng: c?.[1],
    };
  }),
  ...casas.map((f): Sitio => ({
    tipo: "casa_justicia",
    nombre: nombrePropio(limpiar(f.casa_de_justicia) ?? "Casa de Justicia").replace(/^Casa de justicia/i, "Casa de Justicia"),
    direccion: limpiar(f.direcci_n),
    telefono: telefono(f.numero_fijo),
    horario: limpiar(f.horario_de_atencion),
    municipio: titulo(limpiar(f.municipio) ?? ""),
    departamento: titulo(limpiar(f.departamento) ?? ""),
  })),
].filter((s) => s.municipio && (s.direccion || typeof s.lat === "number"));

ubicarCasas(sitios);
const conCoordenadas = sitios.filter((s) => typeof s.lat === "number").length;
const aproximadas = sitios.filter((s) => s.aprox).length;
const salida = {
  actualizado: new Date().toISOString().slice(0, 10),
  fuentes: [
    { nombre: "Caracterización de las comisarías de familia (MinJusticia)", url: `https://www.datos.gov.co/d/${COMISARIAS}` },
    { nombre: "Directorio de Casas de Justicia y Centros de Convivencia Ciudadana (MinJusticia)", url: `https://www.datos.gov.co/d/${CASAS}` },
  ],
  sitios,
};

await mkdir("public/datos", { recursive: true });
await writeFile("public/datos/sitios.json", JSON.stringify(salida));
console.log(
  `${sitios.length} sitios (${conCoordenadas} con coordenadas, ${aproximadas} con ubicación aproximada) -> public/datos/sitios.json`,
);
