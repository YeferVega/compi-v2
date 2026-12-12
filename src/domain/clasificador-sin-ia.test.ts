import { describe, expect, it } from "vitest";
import { MATRIZ } from "@/domain/matriz";
import { clasificadorSinIA, clasificarSinIA, normalizar } from "@/domain/clasificador-sin-ia";
import { NINGUNA } from "@/domain/clasificacion";

describe("normalizar", () => {
  it("CA15: quita tildes, mayúsculas y espacios de más", () => {
    expect(normalizar("  ARRIÉNDO   del  Depósito ")).toBe(normalizar("arriendo del deposito"));
    expect(normalizar("ARRIÉNDO")).toBe("arriendo");
  });

  it("conserva la ñ como n sin romper la palabra", () => {
    expect(normalizar("Niño")).toBe("nino");
  });
});

describe("clasificarSinIA", () => {
  it("CA6: 'mi pareja me pegó anoche' es violencia familiar urgente", () => {
    const c = clasificarSinIA(MATRIZ, "mi pareja me pegó anoche");
    expect(c).toMatchObject({ ruta_id: "violencia_familiar", urgente: true, confianza: "alta", modo: "sin_ia" });
  });

  it("la violencia gana aunque otra ruta tenga más palabras", () => {
    const c = clasificarSinIA(MATRIZ, "el arrendador del apartamento me pega y no devuelve el deposito");
    expect(c.ruta_id).toBe("violencia_familiar");
    expect(c.urgente).toBe(true);
  });

  it("CA14: un empate entre dos rutas da confianza baja", () => {
    const c = clasificarSinIA(MATRIZ, "el arriendo y el ruido");
    expect(c.confianza).toBe("baja");
    expect(c.urgente).toBe(false);
  });

  it("sin coincidencias devuelve 'ninguna' con confianza baja", () => {
    const c = clasificarSinIA(MATRIZ, "quiero saber el clima de mañana");
    expect(c).toMatchObject({ ruta_id: NINGUNA, confianza: "baja", urgente: false });
  });

  it("una sola palabra da confianza media; dos o más, alta", () => {
    expect(clasificarSinIA(MATRIZ, "tengo un problema con el inquilino").confianza).toBe("media");
    const alta = clasificarSinIA(MATRIZ, "el arrendador no me devuelve el deposito del apartamento");
    expect(alta).toMatchObject({ ruta_id: "arriendo_vivienda", confianza: "alta" });
  });

  it("marca el modo indicado (respaldo)", () => {
    expect(clasificarSinIA(MATRIZ, "ruido del vecino", "respaldo").modo).toBe("respaldo");
  });

  it("nunca hace preguntas aclaratorias", () => {
    expect(clasificarSinIA(MATRIZ, "ruido del vecino").pregunta_aclaratoria).toBeNull();
  });
});

describe("clasificadorSinIA (puerto)", () => {
  it("junta el relato y las respuestas para buscar palabras clave", async () => {
    const c = await clasificadorSinIA(MATRIZ).clasificar("tengo un problema", [
      { pregunta: "¿Con quién?", respuesta: "con el vecino por el ruido" },
    ]);
    expect(c.ruta_id).toBe("convivencia_vecinos");
  });
});
