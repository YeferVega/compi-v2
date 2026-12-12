import { describe, expect, it } from "vitest";
import rutasJson from "@/data/rutas.json";
import { MATRIZ } from "@/domain/matriz";
import { orientar, type Dependencias } from "@/domain/orientar";
import { NINGUNA, type Clasificacion, type PreguntaRespondida } from "@/domain/clasificacion";
import { RUTA_HUMANO } from "@/domain/rutas";

function clasificacion(parcial: Partial<Clasificacion>): Clasificacion {
  return {
    ruta_id: "arriendo_vivienda",
    confianza: "alta",
    urgente: false,
    pregunta_aclaratoria: null,
    resumen: "Su arrendador no le devuelve el depósito.",
    modo: "ia",
    ...parcial,
  };
}

/** Reloj fijo que avanza 120 ms entre lecturas. */
function relojFijo() {
  let t = 1_000;
  return () => {
    const actual = t;
    t += 120;
    return actual;
  };
}

function deps(c: Partial<Clasificacion>): Dependencias {
  return {
    matriz: MATRIZ,
    reloj: relojFijo(),
    clasificador: { clasificar: async () => clasificacion(c) },
  };
}

const respuestas = (n: number): PreguntaRespondida[] =>
  Array.from({ length: n }, (_, i) => ({ pregunta: `P${i}`, respuesta: `R${i}` }));

const PREGUNTA = "¿Usted es quien vive en arriendo?";

describe("orientar", () => {
  it("CA1: la autoridad y las normas salen exactamente de rutas.json", async () => {
    const r = await orientar({ texto: "no me devuelven el deposito", respuestas: [] }, deps({}));
    const original = rutasJson.find((x) => x.id === "arriendo_vivienda");
    expect(r.tipo).toBe("ruta");
    if (r.tipo !== "ruta") return;
    expect(r.ruta.autoridad).toBe(original?.autoridad);
    expect(r.ruta.normas).toEqual(original?.normas);
  });

  it("CA2: un ruta_id inexistente deriva a una persona", async () => {
    const r = await orientar({ texto: "x x x", respuestas: [] }, deps({ ruta_id: "inventada_por_el_modelo" }));
    expect(r).toMatchObject({ tipo: "ruta", derivado: true, ruta: { id: RUTA_HUMANO } });
  });

  it("CA4: urgente con pregunta pendiente responde ruta, sin preguntar", async () => {
    const r = await orientar(
      { texto: "me pegó", respuestas: [] },
      deps({ ruta_id: "violencia_familiar", urgente: true, pregunta_aclaratoria: PREGUNTA }),
    );
    expect(r).toMatchObject({ tipo: "ruta", urgente: true, derivado: false, ruta: { id: "violencia_familiar" } });
  });

  it("CA5: urgente sin ruta deriva a una persona y sigue urgente", async () => {
    const r = await orientar({ texto: "auxilio", respuestas: [] }, deps({ ruta_id: NINGUNA, urgente: true }));
    expect(r).toMatchObject({ tipo: "ruta", urgente: true, derivado: true, ruta: { id: RUTA_HUMANO } });
  });

  it("CA7: con 0 respuestas y pregunta aclaratoria, pregunta", async () => {
    const r = await orientar({ texto: "arriendo", respuestas: [] }, deps({ pregunta_aclaratoria: PREGUNTA }));
    expect(r).toMatchObject({ tipo: "pregunta", pregunta: PREGUNTA });
  });

  it("CA9: con 1 respuesta y pregunta aclaratoria, pregunta", async () => {
    const r = await orientar({ texto: "arriendo", respuestas: respuestas(1) }, deps({ pregunta_aclaratoria: PREGUNTA }));
    expect(r.tipo).toBe("pregunta");
  });

  it("CA8: con 2 respuestas ya no pregunta", async () => {
    const r = await orientar({ texto: "arriendo", respuestas: respuestas(2) }, deps({ pregunta_aclaratoria: PREGUNTA }));
    expect(r).toMatchObject({ tipo: "ruta", ruta: { id: "arriendo_vivienda" } });
  });

  it("CA10: confianza baja con ruta válida deriva a una persona", async () => {
    const r = await orientar({ texto: "algo", respuestas: [] }, deps({ confianza: "baja" }));
    expect(r).toMatchObject({ tipo: "ruta", derivado: true, ruta: { id: RUTA_HUMANO } });
  });

  it("CA11: 'ninguna' sin urgencia deriva a una persona", async () => {
    const r = await orientar({ texto: "algo", respuestas: [] }, deps({ ruta_id: NINGUNA, confianza: "media" }));
    expect(r).toMatchObject({ tipo: "ruta", derivado: true, urgente: false, ruta: { id: RUTA_HUMANO } });
  });

  it("CA12: confianza alta y ruta válida muestra la ruta elegida", async () => {
    const r = await orientar({ texto: "deposito", respuestas: [] }, deps({}));
    expect(r).toMatchObject({ tipo: "ruta", derivado: false, urgente: false, ruta: { id: "arriendo_vivienda" } });
  });

  it("si el modelo elige la ruta de derivación, se marca como derivado", async () => {
    const r = await orientar({ texto: "algo", respuestas: [] }, deps({ ruta_id: RUTA_HUMANO }));
    expect(r).toMatchObject({ tipo: "ruta", derivado: true, ruta: { id: RUTA_HUMANO } });
  });

  it("una ruta marcada urgente en la matriz sale urgente aunque el modelo no lo diga", async () => {
    const r = await orientar({ texto: "algo", respuestas: [] }, deps({ ruta_id: "violencia_familiar" }));
    expect(r).toMatchObject({ tipo: "ruta", urgente: true });
  });

  it("mide el tiempo con el reloj inyectado y conserva modo y resumen", async () => {
    const r = await orientar({ texto: "deposito", respuestas: [] }, deps({ modo: "respaldo" }));
    expect(r).toMatchObject({ ms: 120, modo: "respaldo" });
    if (r.tipo === "ruta") expect(r.resumen).toBe("Su arrendador no le devuelve el depósito.");
  });
});
