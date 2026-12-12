import { describe, expect, it } from "vitest";
import { MATRIZ } from "@/domain/matriz";
import { aRespuestaPublica } from "@/domain/respuesta-publica";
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
    });
    expect(publica).toMatchObject({ derivado: false, urgente: false, resumen: resultado.resumen, modo: "ia", ms: 900 });
  });

  it("deja igual una pregunta", () => {
    const pregunta: Resultado = { tipo: "pregunta", pregunta: "¿Hay contrato?", modo: "ia", ms: 10 };
    expect(aRespuestaPublica(pregunta)).toEqual(pregunta);
  });
});
