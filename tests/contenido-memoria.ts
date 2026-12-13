import type { ContenidoRepositorio, ItemGuardado } from "@/domain/contenido";

/** Repositorio en memoria con la misma semántica que el de Postgres: upsert por fuente_url. */
export function contenidoEnMemoria(inicial: readonly ItemGuardado[] = []) {
  const filas = new Map<string, ItemGuardado>(inicial.map((i) => [i.fuente_url, i]));
  const guardados: ItemGuardado[][] = [];
  const repositorio: ContenidoRepositorio = {
    async hashes(fuente) {
      return new Map([...filas.values()].filter((f) => f.fuente === fuente).map((f) => [f.fuente_url, f.hash]));
    },
    async guardar(items) {
      guardados.push([...items]);
      for (const item of items) filas.set(item.fuente_url, item);
    },
  };
  return { repositorio, filas, guardados };
}
