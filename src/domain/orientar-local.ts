import { clasificadorSinIA } from "@/domain/clasificador-sin-ia";
import { orientar, type Entrada } from "@/domain/orientar";
import type { Matriz } from "@/domain/rutas";
import { aRespuestaPublica, type RespuestaPublica } from "@/domain/respuesta-publica";

/**
 * Orientación sin red: palabras clave sobre la matriz validada, sin IA ni servidor.
 * `Modo` no admite "sin_conexion"; se usa "respaldo" (la IA no estuvo disponible) y la interfaz
 * muestra el aviso de resultado aproximado. El reloj es fijo: aquí `ms` no mide nada.
 */
export async function orientarLocal(matriz: Matriz, entrada: Entrada): Promise<RespuestaPublica> {
  const resultado = await orientar(entrada, { clasificador: clasificadorSinIA(matriz, "respaldo"), matriz, reloj: () => 0 });
  return aRespuestaPublica(resultado);
}
