import { describe, expect, it } from "vitest";
import rutasJson from "@/data/rutas.json";
import { crearMatriz } from "./rutas";
import { AVISO_TELEFONO_COMPARTIDO, enlaceWhatsApp, textoDiscreto, textoWhatsApp } from "./texto-compartir";

const ENLACE = "https://compi.test/r/h7k";
const ruta = {
  autoridad: "AUTORIDAD-UNICA",
  puerta: "comisaria",
  pasos: ["PASO-UNO", "PASO-DOS"],
  documentos: ["DOC-UNICO"],
  costo: "COSTO-UNICO",
} as const;
const PROHIBIDAS = /violencia|protecci[óo]n|agresor|denuncia/i;

describe("texto para compartir (R6: solo datos de la ruta)", () => {
  it("el texto de WhatsApp trae solo los campos de la ruta y el enlace", () => {
    const t = textoWhatsApp(ruta, ENLACE);
    for (const parte of ["AUTORIDAD-UNICA", "COSTO-UNICO", "1. PASO-UNO", "2. PASO-DOS", "DOC-UNICO", ENLACE]) {
      expect(t).toContain(parte);
    }
    expect(t).toBe(
      [
        "Mi ruta en Compi",
        "Vaya a: AUTORIDAD-UNICA",
        "Costo: COSTO-UNICO",
        "Qué hacer:",
        "1. PASO-UNO",
        "2. PASO-DOS",
        "Qué llevar:",
        "- DOC-UNICO",
        `Vea la ruta completa: ${ENLACE}`,
      ].join("\n"),
    );
  });

  it("sin documentos no escribe la sección 'Qué llevar'", () => {
    expect(textoWhatsApp({ ...ruta, documentos: [] }, ENLACE)).not.toContain("Qué llevar");
  });

  it("el enlace de WhatsApp codifica el texto", () => {
    const url = enlaceWhatsApp("a b\nc&d");
    expect(url).toBe("https://wa.me/?text=a%20b%0Ac%26d");
  });

  it("el texto discreto solo trae la entidad, la línea 155 y el 123", () => {
    const t = textoDiscreto(ruta);
    expect(t).toContain("Datos de contacto");
    expect(t).toContain("Comisaría de Familia");
    expect(t).toContain("155");
    expect(t).toContain("123");
    expect(t).not.toContain("PASO-UNO");
    expect(t).not.toContain("AUTORIDAD-UNICA");
  });

  it("el texto discreto no dice violencia, protección, agresor ni denuncia en ninguna ruta de la matriz", () => {
    for (const r of crearMatriz(rutasJson).rutas) {
      expect(textoDiscreto(r)).not.toMatch(PROHIBIDAS);
    }
  });

  it("el texto discreto no lleva enlace en ninguna ruta de la matriz", () => {
    for (const r of crearMatriz(rutasJson).rutas) {
      const t = textoDiscreto(r);
      expect(t).not.toContain("http");
      expect(t).not.toContain("/r/");
    }
  });

  it("el aviso del teléfono compartido es el acordado", () => {
    expect(AVISO_TELEFONO_COMPARTIDO).toBe("Si alguien más usa este teléfono, puede ver lo que guarde.");
  });
});
