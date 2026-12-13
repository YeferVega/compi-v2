import { describe, expect, it } from "vitest";
import { MATRIZ } from "@/domain/matriz";
import { RespuestaPublicaSchema, aRespuestaPublica } from "@/domain/respuesta-publica";
import type { Resultado } from "@/domain/orientar";

const ruta = MATRIZ.porId("arriendo_vivienda");
if (!ruta) throw new Error("falta arriendo_vivienda en la matriz");

describe("aRespuestaPublica", () => {
  const resultado: Resultado = {
    tipo: "ruta",
    ruta,
    derivado: false,
    urgente: false,
    confianza: "alta",
    resumen: "Su arrendador no le devuelve el depósito.",
    modo: "ia",
    ms: 900,
  };

  it("no expone la lógica interna del clasificador", () => {
    const publica = aRespuestaPublica(resultado);
    expect(publica.tipo).toBe("ruta");
    if (publica.tipo !== "ruta") return;
    expect(publica.ruta).not.toHaveProperty("palabras_clave");
    expect(publica.ruta).not.toHaveProperty("frases_tipicas");
    expect(publica.ruta).not.toHaveProperty("datos_que_cambian_la_ruta");
  });

  it("conserva lo que necesita la tarjeta", () => {
    const publica = aRespuestaPublica(resultado);
    if (publica.tipo !== "ruta") throw new Error("se esperaba una ruta");
    expect(publica.ruta).toMatchObject({
      id: ruta.id,
      autoridad: ruta.autoridad,
      por_que: ruta.por_que,
      normas: ruta.normas,
      pasos: ruta.pasos,
      conciliacion_previa: ruta.conciliacion_previa,
      puerta: ruta.puerta,
      puertas_alternativas: ruta.puertas_alternativas,
    });
    expect(publica.ruta).not.toHaveProperty("fuentes");
    expect(publica).toMatchObject({ derivado: false, urgente: false, resumen: resultado.resumen, modo: "ia", ms: 900 });
  });

  it("deja igual una pregunta", () => {
    const pregunta: Resultado = { tipo: "pregunta", pregunta: "¿Hay contrato?", modo: "ia", ms: 10 };
    expect(aRespuestaPublica(pregunta)).toEqual(pregunta);
  });
});

describe("RespuestaPublicaSchema (lo que valida el cliente)", () => {
  const ruta2 = MATRIZ.porId("arriendo_vivienda");
  if (!ruta2) throw new Error("falta arriendo_vivienda");
  const publica = aRespuestaPublica({
    tipo: "ruta",
    ruta: ruta2,
    derivado: false,
    urgente: false,
    confianza: "alta",
    resumen: null,
    modo: "ia",
    ms: 5,
  });

  it("acepta lo que devuelve aRespuestaPublica (ruta y pregunta)", () => {
    expect(RespuestaPublicaSchema.safeParse(JSON.parse(JSON.stringify(publica))).success).toBe(true);
    const pregunta = { tipo: "pregunta", pregunta: "¿Hay contrato?", modo: "ia", ms: 1 };
    expect(RespuestaPublicaSchema.safeParse(pregunta).success).toBe(true);
  });

  it("rechaza una ruta a medias, un tipo desconocido y valores que no son objeto", () => {
    expect(RespuestaPublicaSchema.safeParse({ tipo: "ruta", ruta: { id: "x" } }).success).toBe(false);
    expect(RespuestaPublicaSchema.safeParse({ tipo: "otra" }).success).toBe(false);
    expect(RespuestaPublicaSchema.safeParse(null).success).toBe(false);
    expect(RespuestaPublicaSchema.safeParse("hola").success).toBe(false);
  });
});
