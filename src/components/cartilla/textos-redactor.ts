/** Textos fijos del redactor de borradores. Pendiente de revisión del abogado. */
export const TEXTOS_REDACTOR = {
  abrir: "Escribir el documento",
  cerrar: "Cerrar el documento",
  aviso:
    "Compi le ayuda a escribir un borrador. No es asesoría jurídica. Antes de entregarlo, pida que lo revise un abogado o un consultorio jurídico gratuito.",
  enRevision: "Modelo en revisión jurídica",
  privacidad: "Lo que escriba no se envía a ninguna parte. Si lo copia o lo descarga, la copia queda en este teléfono.",
  dondeAyudan: "Dónde le ayudan gratis",
  armar: "Armar el borrador",
  faltan: "Falta llenar:",
  tituloBorrador: "Su borrador",
  entiendo: "Entiendo que es un borrador y que debo revisarlo con un abogado o un profesional",
  copiar: "Copiar",
  descargar: "Descargar",
  imprimir: "Imprimir",
  copiado: "Texto copiado.",
  noCopio: "No se pudo copiar. Descargue el archivo.",
  opcional: "(opcional)",
  hojaAviso: "Borrador hecho con Compi. Revíselo con un abogado antes de entregarlo. Quite esta hoja antes de entregar el documento.",
} as const;

/** Archivo .txt: la hoja del aviso va primero y aparte (salto de página); el documento queda sin avisos. */
export function textoParaDescargar(documento: string): string {
  return `${TEXTOS_REDACTOR.hojaAviso}\n\f\n${documento}\n`;
}

/** Nombre neutro: el tipo de documento no queda a la vista en las descargas del teléfono. */
export function nombreArchivo(): string {
  return "documento.txt";
}
