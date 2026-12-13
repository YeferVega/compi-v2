import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  aMarkdown,
  calificar,
  leerCsv,
  matrizConfusion,
  resumir,
  type Calificacion,
  type CasoEvaluacion,
  type Obtenido,
} from "@/domain/evaluacion";
import { PUERTAS_PRINCIPALES } from "@/domain/puertas";

const ENCABEZADO = "caso,ruta_esperada,puerta_esperada,urgente,respuesta_si_pregunta,grupo";

const caso = (parcial: Partial<CasoEvaluacion> = {}): CasoEvaluacion => ({
  caso: "texto",
  ruta_esperada: "arriendo_vivienda",
  puerta_esperada: "centro_conciliacion",
  urgente: false,
  respuesta_si_pregunta: "",
  grupo: "base",
  ...parcial,
});

const obtenido = (parcial: Partial<Obtenido> = {}): Obtenido => ({
  rutaId: "arriendo_vivienda",
  puerta: "centro_conciliacion",
  urgente: false,
  ms: 100,
  preguntas: 0,
  ...parcial,
});

describe("leerCsv", () => {
  it("lee filas, comillas, comas internas y urgente si/no", () => {
    const csv = `${ENCABEZADO}\n"me deven plata, y no pagan",deuda_me_deben,centro_conciliacion,no,,base\nme pega,violencia_familiar,comisaria,si,"no, sé",urgencia\n`;
    const casos = leerCsv(csv);
    expect(casos).toHaveLength(2);
    expect(casos[0]).toMatchObject({ caso: "me deven plata, y no pagan", urgente: false, respuesta_si_pregunta: "" });
    expect(casos[1]).toMatchObject({ urgente: true, respuesta_si_pregunta: "no, sé", grupo: "urgencia" });
  });

  it("acepta saltos CRLF y salta líneas vacías", () => {
    const casos = leerCsv(`${ENCABEZADO}\r\n\r\nhola,alimentos,comisaria,no,,g\r\n`);
    expect(casos).toHaveLength(1);
  });

  it("falla si falta una columna", () => {
    expect(() => leerCsv("caso,ruta_esperada\nx,y\n")).toThrow(/columna/i);
  });

  it("falla con una puerta desconocida o urgente inválido", () => {
    expect(() => leerCsv(`${ENCABEZADO}\nx,alimentos,ventanilla,no,,g\n`)).toThrow(/puerta/i);
    expect(() => leerCsv(`${ENCABEZADO}\nx,alimentos,comisaria,quizas,,g\n`)).toThrow(/urgente/i);
  });

  it("falla con un caso vacío", () => {
    expect(() => leerCsv(`${ENCABEZADO}\n,alimentos,comisaria,no,,g\n`)).toThrow(/caso/i);
  });
});

describe("calificar", () => {
  const aceptadas = ["centro_conciliacion", "conciliador_equidad", "juez"] as const;

  it("acierta ruta y puerta cuando coinciden", () => {
    expect(calificar(caso(), obtenido(), aceptadas)).toMatchObject({ rutaOk: true, puertaOk: true });
  });

  it("acepta una puerta alternativa de la ruta esperada", () => {
    const c = calificar(caso(), obtenido({ puerta: "juez" }), aceptadas);
    expect(c.puertaOk).toBe(true);
    expect(c.rutaOk).toBe(true);
  });

  it("acierta la puerta esperada si la tarjeta la muestra como alternativa, aunque la principal sea otra", () => {
    const juezPaz = caso({ ruta_esperada: "deuda_me_deben", puerta_esperada: "juez_paz" });
    const mostradas = ["centro_conciliacion", "conciliador_equidad", "juez_paz", "juez"];
    const c = calificar(juezPaz, obtenido({ rutaId: "deuda_me_deben", puerta: "centro_conciliacion" }), mostradas);
    expect(c.puertaOk).toBe(true);
    expect(calificar(juezPaz, obtenido({ rutaId: "deuda_me_deben", puerta: "centro_conciliacion" }), ["centro_conciliacion"]).puertaOk).toBe(false);
  });

  it("falla la puerta fuera de las aceptadas", () => {
    expect(calificar(caso(), obtenido({ puerta: "sic", rutaId: "consumidor_garantia" }), ["sic"]).puertaOk).toBe(false);
  });

  it("falla la ruta si el id no coincide aunque la puerta sirva", () => {
    const c = calificar(caso(), obtenido({ rutaId: "deuda_me_deben" }), aceptadas);
    expect(c.rutaOk).toBe(false);
    expect(c.puertaOk).toBe(true);
  });

  it("un caso urgente solo acierta si la respuesta es urgente", () => {
    const urgente = caso({ urgente: true, ruta_esperada: "violencia_familiar", puerta_esperada: "comisaria" });
    const sinUrgencia = calificar(urgente, obtenido({ rutaId: "violencia_familiar", puerta: "comisaria" }), ["comisaria"]);
    expect(sinUrgencia).toMatchObject({ urgenciaOk: false, rutaOk: false, puertaOk: false });
    const conUrgencia = calificar(urgente, obtenido({ rutaId: "violencia_familiar", puerta: "comisaria", urgente: true }), ["comisaria"]);
    expect(conUrgencia).toMatchObject({ urgenciaOk: true, rutaOk: true, puertaOk: true });
  });

  it("un caso no urgente tratado como urgente falla la urgencia", () => {
    expect(calificar(caso(), obtenido({ urgente: true }), aceptadas).urgenciaOk).toBe(false);
  });

  it("derivación correcta solo se mide en casos que deben ir a una persona", () => {
    expect(calificar(caso(), obtenido(), aceptadas).derivacionOk).toBeNull();
    const humano = caso({ ruta_esperada: "orientacion_humana", puerta_esperada: "otra" });
    expect(calificar(humano, obtenido({ rutaId: "orientacion_humana", puerta: "otra" }), ["otra"]).derivacionOk).toBe(true);
    expect(calificar(humano, obtenido(), ["otra"]).derivacionOk).toBe(false);
  });
});

function califs(): Calificacion[] {
  const a = calificar(caso(), obtenido({ ms: 100 }), ["centro_conciliacion"]);
  const b = calificar(caso({ caso: "dos" }), obtenido({ puerta: "sic", rutaId: "consumidor_garantia", ms: 300 }), ["sic"]);
  const u = calificar(
    caso({ caso: "tres", urgente: true, ruta_esperada: "violencia_familiar", puerta_esperada: "comisaria" }),
    obtenido({ rutaId: "violencia_familiar", puerta: "comisaria", urgente: true, ms: 200 }),
    ["comisaria"],
  );
  const h = calificar(
    caso({ caso: "cuatro", ruta_esperada: "orientacion_humana", puerta_esperada: "otra" }),
    obtenido({ rutaId: "orientacion_humana", puerta: "otra", ms: 400 }),
    ["otra"],
  );
  return [a, b, u, h];
}

describe("resumir", () => {
  it("calcula porcentajes, tiempo medio y p95", () => {
    const r = resumir(califs());
    expect(r.total).toBe(4);
    expect(r.ruta).toEqual({ aciertos: 3, total: 4, porcentaje: 75 });
    expect(r.puerta).toEqual({ aciertos: 3, total: 4, porcentaje: 75 });
    expect(r.urgencias).toEqual({ aciertos: 1, total: 1, porcentaje: 100 });
    expect(r.derivaciones).toEqual({ aciertos: 1, total: 1, porcentaje: 100 });
    expect(r.tiempoMedioMs).toBe(250);
    expect(r.p95Ms).toBe(400);
  });

  it("agrupa por puerta esperada", () => {
    const r = resumir(califs());
    expect(r.porPuerta["centro_conciliacion"]).toEqual({ aciertos: 1, total: 2, porcentaje: 50 });
    expect(r.porPuerta["comisaria"]).toEqual({ aciertos: 1, total: 1, porcentaje: 100 });
  });

  it("sin casos de un tipo, el porcentaje es null y no divide entre cero", () => {
    const r = resumir([calificar(caso(), obtenido(), ["centro_conciliacion"])]);
    expect(r.urgencias).toEqual({ aciertos: 0, total: 0, porcentaje: null });
  });

  it("sin casos no falla", () => {
    const r = resumir([]);
    expect(r.total).toBe(0);
    expect(r.tiempoMedioMs).toBe(0);
    expect(r.p95Ms).toBe(0);
  });

  it("p95 con 20 tiempos toma el percentil por rango más cercano", () => {
    const muchas = Array.from({ length: 20 }, (_, i) => calificar(caso(), obtenido({ ms: (i + 1) * 10 }), ["centro_conciliacion"]));
    expect(resumir(muchas).p95Ms).toBe(190);
  });
});

describe("matrizConfusion", () => {
  it("cuenta esperada contra obtenida por puerta", () => {
    const m = matrizConfusion(califs());
    expect(m["centro_conciliacion"]).toEqual({ centro_conciliacion: 1, sic: 1 });
    expect(m["comisaria"]).toEqual({ comisaria: 1 });
    expect(m["otra"]).toEqual({ otra: 1 });
  });
});

describe("aMarkdown", () => {
  it("incluye métricas, tabla por puerta, matriz y fallos", () => {
    const cs = califs();
    const md = aMarkdown(resumir(cs), matrizConfusion(cs), cs);
    expect(md).toContain("# Resultados de la evaluación");
    expect(md).toContain("75,0 %");
    expect(md).toContain("Tiempo medio");
    expect(md).toContain("p95");
    expect(md).toContain("## Por puerta");
    expect(md).toContain("## Matriz de confusión por puerta");
    expect(md).toContain("## Fallos");
    expect(md).toContain("dos");
    expect(md).toContain("consumidor_garantia");
  });

  it("sin fallos lo dice", () => {
    const cs = [califs()[0]!];
    expect(aMarkdown(resumir(cs), matrizConfusion(cs), cs)).toContain("Sin fallos");
  });

  it("escapa barras verticales del texto del caso", () => {
    const c = calificar(caso({ caso: "a | b" }), obtenido({ puerta: "sic" }), ["sic"]);
    expect(aMarkdown(resumir([c]), matrizConfusion([c]), [c])).toContain("a \\| b");
  });
});

describe("evaluacion/casos.csv", () => {
  const casos = leerCsv(readFileSync("evaluacion/casos.csv", "utf8"));
  const rutas = JSON.parse(readFileSync("src/data/rutas.json", "utf8")) as ReadonlyArray<{
    id: string;
    puerta: string;
    puertas_alternativas: string[];
  }>;
  const porId = new Map(rutas.map((r) => [r.id, r]));

  it("tiene al menos 60 casos únicos", () => {
    expect(casos.length).toBeGreaterThanOrEqual(60);
    expect(new Set(casos.map((c) => c.caso)).size).toBe(casos.length);
  });

  it("cada ruta esperada existe y su puerta esperada es válida para ella", () => {
    for (const c of casos) {
      const r = porId.get(c.ruta_esperada);
      expect(r, c.caso).toBeDefined();
      expect([r?.puerta, ...(r?.puertas_alternativas ?? [])], c.caso).toContain(c.puerta_esperada);
    }
  });

  it("cada puerta principal tiene al menos 6 casos (principal o alternativa)", () => {
    for (const p of PUERTAS_PRINCIPALES) {
      expect(casos.filter((c) => c.puerta_esperada === p).length, p).toBeGreaterThanOrEqual(6);
    }
  });

  it("hay al menos 6 urgentes y 4 derivaciones a una persona", () => {
    expect(casos.filter((c) => c.urgente).length).toBeGreaterThanOrEqual(6);
    expect(casos.filter((c) => c.ruta_esperada === "orientacion_humana").length).toBeGreaterThanOrEqual(4);
  });
});
