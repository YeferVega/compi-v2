import type { RespuestaPublica } from "@/domain/respuesta-publica";

type Ruta = Extract<RespuestaPublica, { tipo: "ruta" }>;

/** Textos únicos: si aparecen en pantalla, salieron de la ruta (R1). */
export function respuestaRuta(cambios: Partial<Omit<Ruta, "tipo" | "ruta">> & { ruta?: Partial<Ruta["ruta"]> } = {}): Ruta {
  const { ruta, ...resto } = cambios;
  return {
    tipo: "ruta",
    derivado: false,
    urgente: false,
    confianza: "alta",
    resumen: "RESUMEN-DEL-MODELO-NO-MOSTRAR",
    modo: "ia",
    ms: 10,
    ...resto,
    ruta: {
      id: "ruta_prueba",
      problema: "PROBLEMA-UNICO de prueba",
      autoridad: "AUTORIDAD-UNICA Comisaría de prueba",
      por_que: "PORQUE-UNICO se resuelve así.",
      normas: [
        { cita: "NORMA-UNICA Ley 1 de 2000", url: "https://example.org/ley-1" },
        { cita: "NORMA-SIN-ENLACE Decreto 2" },
      ],
      conciliacion_previa: "recomendada",
      conciliacion_texto: "CONCILIACION-UNICA intente un acuerdo.",
      pasos: ["PASO-UNO vaya a la sede.", "PASO-DOS radique el escrito."],
      documentos: ["DOCUMENTO-UNICO cédula"],
      alternativas: ["ALTERNATIVA-UNICA mediación"],
      sitios: [],
      costo: "COSTO-UNICO Gratis",
      derivar_a_humano_si: [],
      urgente: false,
      validado: true,
      puerta: "comisaria",
      puertas_alternativas: [],
      explicacion: ["EXPLICA-UNO la entidad hace esto.", "EXPLICA-DOS por eso va ahí."],
      ...ruta,
    },
  };
}

export const respuestaPregunta = (pregunta = "¿PREGUNTA-UNICA hay contrato?"): RespuestaPublica => ({
  tipo: "pregunta",
  pregunta,
  modo: "ia",
  ms: 5,
});
