import { describe, expect, it } from "vitest";
import {
  RADIO_KM,
  claveMunicipio,
  distanciaKm,
  enlaceBuscar,
  enlaceComoLlegar,
  enlaceTelefono,
  enlaceWaze,
  listaDeLugares,
  lugarAproximado,
  sitiosCercanos,
  textoDistancia,
  type DatosSitios,
  type Sitio,
} from "@/domain/sitios";

const BOGOTA = { lat: 4.6097, lng: -74.0817 };
const MEDELLIN = { lat: 6.2442, lng: -75.5812 };

const sitio = (s: Partial<Sitio> & Pick<Sitio, "nombre">): Sitio => ({
  tipo: "comisaria_familia",
  municipio: "Bogotá, D.C.",
  departamento: "Bogotá, D.C.",
  ...s,
});

const DATOS: DatosSitios = {
  actualizado: "2026-12-12",
  fuentes: [],
  sitios: [
    sitio({ nombre: "Comisaría lejos en Bogotá", lat: 4.75, lng: -74.08 }), // ~15,6 km al norte
    sitio({ nombre: "Comisaría cerca", lat: 4.61, lng: -74.082 }),
    sitio({ nombre: "Comisaría sin coordenadas", municipio: "Bogotá, D.C." }),
    sitio({ nombre: "Comisaría Medellín", municipio: "Medellín", departamento: "Antioquia", ...MEDELLIN }),
    sitio({ nombre: "Comisaría Bello", municipio: "Bello", departamento: "Antioquia", lat: 6.33, lng: -75.56 }),
    sitio({ tipo: "casa_justicia", nombre: "Casa de Justicia Kennedy", municipio: "Bogotá Kennedy", departamento: "Bogotá", aprox: { lat: 4.63, lng: -74.15 } }),
  ],
};

describe("distanciaKm", () => {
  it("Bogotá–Medellín en línea recta está entre 230 y 250 km", () => {
    const d = distanciaKm(BOGOTA, MEDELLIN);
    expect(d).toBeGreaterThan(230);
    expect(d).toBeLessThan(250);
  });
  it("de un punto a sí mismo es 0", () => {
    expect(distanciaKm(BOGOTA, BOGOTA)).toBe(0);
  });
});

describe("claveMunicipio", () => {
  it("quita tildes, mayúsculas y 'D.C.'", () => {
    expect(claveMunicipio("Bogotá, D.C.")).toBe("bogota");
    expect(claveMunicipio("BOGOTÁ DISTRITO CAPITAL")).toBe("bogota");
    expect(claveMunicipio("Medellín")).toBe("medellin");
  });
});

describe("sitiosCercanos", () => {
  it("con ubicación ordena por cercanía y da la distancia solo a los que tienen coordenadas exactas", () => {
    const r = sitiosCercanos(DATOS, "comisaria_familia", null, BOGOTA);
    expect(r.map((s) => s.nombre)).toEqual(["Comisaría cerca", "Comisaría lejos en Bogotá"]);
    expect(r[0]?.km).toBeLessThan(1);
  });

  it(`deja fuera lo que queda a más de ${RADIO_KM} km`, () => {
    const r = sitiosCercanos(DATOS, "comisaria_familia", null, BOGOTA);
    expect(r.some((s) => s.municipio === "Medellín")).toBe(false);
  });

  it("después de los cercanos agrega los demás del municipio, sin repetir", () => {
    const lugar = { municipio: "Bogotá, D.C.", departamento: "Bogotá, D.C." };
    const r = sitiosCercanos(DATOS, "comisaria_familia", lugar, BOGOTA);
    expect(r.map((s) => s.nombre)).toEqual(["Comisaría cerca", "Comisaría lejos en Bogotá", "Comisaría sin coordenadas"]);
  });

  it("sin ubicación, con municipio elegido, lista los del municipio por nombre y sin distancia", () => {
    const r = sitiosCercanos(DATOS, "comisaria_familia", { municipio: "Medellín", departamento: "Antioquia" }, null);
    expect(r.map((s) => s.nombre)).toEqual(["Comisaría Medellín"]);
    expect(r[0]?.km).toBeUndefined();
  });

  it("la Casa de Justicia con ubicación aproximada se ordena pero nunca muestra distancia", () => {
    const r = sitiosCercanos(DATOS, "casa_justicia", null, BOGOTA);
    expect(r.map((s) => s.nombre)).toEqual(["Casa de Justicia Kennedy"]);
    expect(r[0]?.km).toBeUndefined();
  });

  it("reconoce 'Bogotá Kennedy' como parte de Bogotá al elegir el municipio", () => {
    const r = sitiosCercanos(DATOS, "casa_justicia", { municipio: "Bogotá, D.C.", departamento: "Bogotá" }, null);
    expect(r).toHaveLength(1);
  });

  it("sin ubicación ni municipio no devuelve nada", () => {
    expect(sitiosCercanos(DATOS, "comisaria_familia", null, null)).toEqual([]);
  });
});

describe("lugarAproximado", () => {
  it("toma el municipio del sitio con coordenadas más cercano", () => {
    expect(lugarAproximado(DATOS, { lat: 6.25, lng: -75.58 })).toEqual({ municipio: "Medellín", departamento: "Antioquia" });
  });
  it("lejos de todo (más del radio) no adivina", () => {
    expect(lugarAproximado(DATOS, { lat: -4.2, lng: -69.94 })).toBeNull(); // Leticia
  });
});

describe("listaDeLugares (listas dependientes departamento → municipio)", () => {
  it("agrupa municipios por departamento, en orden alfabético y sin repetir", () => {
    const l = listaDeLugares(DATOS);
    expect([...l.keys()]).toEqual(["Antioquia", "Bogotá, D.C."]);
    expect(l.get("Antioquia")).toEqual(["Bello", "Medellín"]);
    expect(l.get("Bogotá, D.C.")).toEqual(["Bogotá, D.C."]);
  });
});

describe("textos y enlaces", () => {
  it("la distancia se dice en metros o km", () => {
    expect(textoDistancia(0.04)).toBe("A 100 metros");
    expect(textoDistancia(0.46)).toBe("A 500 metros");
    expect(textoDistancia(3.25)).toMatch(/^A 3,3 km$/);
  });

  it("solo los teléfonos limpios se vuelven enlace para llamar", () => {
    expect(enlaceTelefono("601 3779595")).toBe("tel:6013779595");
    expect(enlaceTelefono("No tiene")).toBeNull();
  });

  it("los enlaces a mapas usan el sitio, nunca la ubicación de la persona", () => {
    const s = sitio({ nombre: "X", direccion: "Calle 1", lat: 4.61, lng: -74.08 });
    expect(enlaceComoLlegar(s)).toBe("https://www.google.com/maps/dir/?api=1&destination=4.61,-74.08");
    expect(enlaceWaze(s)).toBe("https://waze.com/ul?ll=4.61,-74.08&navigate=yes");
    expect(enlaceComoLlegar(sitio({ nombre: "Y", direccion: "Calle 2" }))).toContain("maps/search");
  });

  it("sin datos propios, busca por tipo y municipio en Google Maps", () => {
    const url = enlaceBuscar("fiscalia", { municipio: "Pasto", departamento: "Nariño" });
    expect(decodeURIComponent(url)).toContain("Fiscalía denuncias Pasto, Nariño");
  });
});
