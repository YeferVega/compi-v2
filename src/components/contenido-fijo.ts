/**
 * Textos fijos de la interfaz que no salen de la matriz de rutas.
 * TODO pendiente de revisión del abogado: todo este archivo. Lo que sea jurídico
 * (líneas de emergencia, avisos) debe validarse antes del lanzamiento.
 */

/**
 * Banda de urgencia (R2): línea nacional de emergencias y línea de orientación a
 * mujeres víctimas de violencia. Vale para cualquier ruta urgente, incluida la derivación a una persona.
 * Pendiente de revisión del abogado.
 */
export const BANDA_URGENCIA = {
  titulo: "Si usted o alguien está en peligro, llame al 123 ahora.",
  detalle: "Línea 155: orientación gratuita para mujeres víctimas de violencia.",
} as const;

/** Se muestra cuando se deriva a una persona por falta de certeza (R4). Pendiente de revisión del abogado. */
export const AVISO_DERIVACION =
  "No tenemos certeza de la entidad correcta para su caso. Para no darle una ruta equivocada, le recomendamos hablar con una persona.";

/** Sección "Habla con una persona": aparece siempre en la tarjeta. Pendiente de revisión del abogado. */
export const HABLA_CON_PERSONA = {
  titulo: "Habla con una persona",
  texto: "En las Casas de Justicia y en los consultorios jurídicos de las universidades le orientan gratis.",
} as const;

/** Aviso visible siempre (constitución §3: orientación, no asesoría). Pendiente de revisión del abogado. */
export const AVISO_ORIENTACION =
  "Orientación, no asesoría. Compi le dice a dónde ir; no le dice qué estrategia seguir ni reemplaza a un abogado.";

/**
 * Aviso de la Ley 1581 de 2012 antes de la primera grabación (borrador).
 * Si cambia el texto, hay que subir AVISO_VOZ_VERSION en aviso-voz.ts. Pendiente de revisión del abogado.
 */
export const AVISO_VOZ = {
  linea: "Su voz se envía a otra empresa para pasarla a texto. No la guardamos.",
  titulo: "Antes de hablar",
  texto:
    "Para pasar su voz a texto, la enviamos a OpenAI o al servicio de voz de su teléfono (Google o Apple). Compi no guarda su voz ni lo que cuenta. No diga nombres, cédulas ni direcciones. Puede escribir su caso si lo prefiere.",
  aceptar: "Entiendo, quiero hablar",
  rechazar: "Prefiero escribir",
} as const;

/**
 * Desplegable de la pantalla de inicio: qué pasa con lo que la persona escribe o dice (R6, Ley 1581).
 * Pendiente de revisión del abogado.
 */
export const CUIDADO_DATOS = {
  titulo: "Cómo cuidamos lo que escribe",
  parrafos: [
    "No guardamos lo que usted escribe ni lo que dice. Un servicio de inteligencia artificial (Claude, de Anthropic) lo lee solo para entender su caso.",
    "Si usted habla en vez de escribir, su voz se envía a OpenAI o al servicio de voz de su teléfono (Google o Apple) para pasarla a texto. No la guardamos.",
    "Si alguien se acerca, toque «Salir rápido», arriba. Compi se cierra y abre otra página.",
    "No le pedimos su nombre ni su cédula. La Ley 1581 de 2012 protege sus datos.",
  ],
} as const;
