import { describe, expect, it } from "vitest";
import { MAX_CONSULTA, consultaRelacionadas } from "@/components/consulta-relacionadas";
import { respuestaPregunta, respuestaRuta } from "../../tests/respuestas-falsas";

describe("consultaRelacionadas (R6, R11: nunca el relato)", () => {
  it("es el problema de la ruta", () => {
    expect(consultaRelacionadas(respuestaRuta())).toBe("PROBLEMA-UNICO de prueba");
  });

  it("se recorta a 200 caracteres (200 se conserva, 201 se recorta)", () => {
    expect(consultaRelacionadas(respuestaRuta({ ruta: { problema: "a".repeat(MAX_CONSULTA) } }))).toHaveLength(200);
    expect(consultaRelacionadas(respuestaRuta({ ruta: { problema: "a".repeat(MAX_CONSULTA + 1) } }))).toHaveLength(200);
  });

  it("es null con urgente, con derivado y con una pregunta", () => {
    expect(consultaRelacionadas(respuestaRuta({ urgente: true }))).toBeNull();
    expect(consultaRelacionadas(respuestaRuta({ derivado: true }))).toBeNull();
    expect(consultaRelacionadas(respuestaRuta({ ruta: { urgente: true } }))).toBeNull();
    expect(consultaRelacionadas(respuestaPregunta())).toBeNull();
  });
});
