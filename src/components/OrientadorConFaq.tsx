"use client";

import { FaqRelacionadas } from "@/components/FaqRelacionadas";
import { Orientador } from "@/components/Orientador";

/**
 * Orientador con la información relacionada de LegalApp (Fase 4) montada en la tarjeta.
 * `consulta` es ruta.problema; con urgencia o derivación el Orientador no la pide (R6, R11).
 */
export function OrientadorConFaq() {
  return <Orientador relacionadas={(consulta) => <FaqRelacionadas consulta={consulta} />} />;
}
