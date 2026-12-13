import type { ItemGuardado } from "@/domain/contenido";

const FECHA = new Date("2026-12-12T12:00:00Z");

function item(slug: string, cambios: Partial<ItemGuardado>): ItemGuardado {
  return {
    fuente: "legalapp",
    fuente_url: `https://www.minjusticia.gov.co/legalapp/${slug}`,
    tipo: "tramite",
    titulo: slug,
    pregunta: null,
    respuesta_md: "Contenido.",
    entidad: null,
    categoria: null,
    hash: `h-${slug}`,
    fecha_captura: FECHA,
    ...cambios,
  };
}

/** Fixture pequeño y estable: un trámite, un término de glosario, una FAQ y ruido. */
export const CONTENIDO_FAQ: readonly ItemGuardado[] = [
  item("devolucion-deposito-arriendo", {
    tipo: "tramite",
    titulo: "Cómo recuperar el depósito de un arriendo de vivienda",
    respuesta_md: "Pida por escrito la devolución del depósito al arrendador al entregar el inmueble.",
    entidad: "Ministerio de Justicia",
  }),
  item("glosario-deposito", {
    tipo: "glosario",
    titulo: "Depósito",
    respuesta_md: "Suma de dinero que se entrega en garantía.",
  }),
  item("faq-arriendo-aumento", {
    tipo: "faq",
    titulo: "Aumento del canon",
    pregunta: "¿Cuánto puede subir el arriendo cada año?",
    respuesta_md: "El aumento anual no puede superar el IPC.",
  }),
  item("faq-custodia", {
    tipo: "faq",
    titulo: "Custodia de los hijos",
    pregunta: "¿Cómo se define la custodia de un menor?",
    respuesta_md: "La define el Defensor de Familia o un juez.",
  }),
  item("glosario-hipoteca", { tipo: "glosario", titulo: "Hipoteca", respuesta_md: "Garantía sobre un inmueble." }),
  item("minuta-contrato-trabajo", {
    tipo: "minuta",
    titulo: "Minuta de contrato de trabajo",
    respuesta_md: "Modelo de contrato laboral a término fijo.",
  }),
];
