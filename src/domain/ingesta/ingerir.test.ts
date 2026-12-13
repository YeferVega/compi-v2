import { describe, expect, it, vi } from "vitest";
import type { FuenteContenido, ItemContenido } from "@/domain/contenido";
import { ingerir } from "@/domain/ingesta/ingerir";
import { contenidoEnMemoria } from "../../../tests/contenido-memoria";

const FECHA = new Date("2026-12-12T12:00:00Z");
const reloj = () => FECHA;
/** Hash determinista y legible para las pruebas. */
const hashear = (texto: string) => `h${texto.length}:${texto.slice(-12)}`;

function item(n: number, cambios: Partial<ItemContenido> = {}): ItemContenido {
  return {
    fuente: "legalapp",
    fuente_url: `https://www.minjusticia.gov.co/legalapp/tramite-${n}`,
    tipo: "tramite",
    titulo: `Trámite ${n}`,
    pregunta: null,
    respuesta_md: `Pasos del trámite ${n}.`,
    entidad: "Ministerio de Justicia",
    categoria: null,
    ...cambios,
  };
}

const lote = (n: number) => Array.from({ length: n }, (_, i) => item(i + 1));
const fuente = (items: readonly unknown[], fallos: string[] = []): FuenteContenido => ({
  capturar: vi.fn(async () => ({ items, fallos })),
});

describe("ingerir (R9)", () => {
  it("CA20: sin ítems → error, y no llama a guardar", async () => {
    const mem = contenidoEnMemoria();
    const guardar = vi.spyOn(mem.repositorio, "guardar");
    const r = await ingerir({ fuente: fuente([]), repositorio: mem.repositorio, reloj, hashear }, { escribir: true });
    expect(r).toMatchObject({ ok: false, error: "pocos_items", encontrados: 0 });
    expect(guardar).not.toHaveBeenCalled();
  });

  it("R9: con menos del mínimo (4 < 5) aborta sin escribir; con 5 escribe", async () => {
    const mem = contenidoEnMemoria();
    const deps = { repositorio: mem.repositorio, reloj, hashear };
    expect((await ingerir({ ...deps, fuente: fuente(lote(4)) }, { escribir: true })).ok).toBe(false);
    expect(mem.filas.size).toBe(0);
    expect((await ingerir({ ...deps, fuente: fuente(lote(5)) }, { escribir: true })).ok).toBe(true);
    expect(mem.filas.size).toBe(5);
  });

  it("R9: los ítems inválidos no cuentan para el mínimo ni se guardan", async () => {
    const mem = contenidoEnMemoria();
    const invalidos = [
      item(90, { titulo: "" }),
      item(91, { fuente_url: "no es url" }),
      // La URL se mostrará como enlace (R11): solo http(s).
      item(92, { fuente_url: "javascript:alert(1)" }),
      { basura: true },
    ];
    const r = await ingerir(
      { fuente: fuente([...lote(4), ...invalidos]), repositorio: mem.repositorio, reloj, hashear },
      { escribir: true },
    );
    expect(r).toMatchObject({ ok: false, error: "pocos_items", encontrados: 4 });
    expect(mem.filas.size).toBe(0);
  });

  it("CA21: el mismo lote dos veces no duplica, y la segunda vez no escribe nada", async () => {
    const mem = contenidoEnMemoria();
    const deps = { fuente: fuente(lote(6)), repositorio: mem.repositorio, reloj, hashear };
    await ingerir(deps, { escribir: true });
    const segunda = await ingerir(deps, { escribir: true });
    expect(mem.filas.size).toBe(6);
    expect(segunda).toMatchObject({ ok: true, resumen: { nuevos: 0, cambiados: 0, iguales: 6 } });
    expect(mem.guardados).toHaveLength(1);
  });

  it("CA22: un ítem con contenido distinto se actualiza sin duplicarse", async () => {
    const mem = contenidoEnMemoria();
    const deps = { repositorio: mem.repositorio, reloj, hashear };
    await ingerir({ ...deps, fuente: fuente(lote(5)) }, { escribir: true });
    const cambiado = [...lote(4), item(5, { respuesta_md: "Pasos nuevos y distintos del trámite 5." })];
    const r = await ingerir({ ...deps, fuente: fuente(cambiado) }, { escribir: true });
    expect(r).toMatchObject({ ok: true, resumen: { nuevos: 0, cambiados: 1, iguales: 4 } });
    expect(mem.filas.size).toBe(5);
    expect(mem.filas.get(item(5).fuente_url)?.respuesta_md).toBe("Pasos nuevos y distintos del trámite 5.");
    expect(mem.guardados.at(-1)).toHaveLength(1);
  });

  it("nunca borra: lo que ya no aparece en la fuente se informa como ausente", async () => {
    const mem = contenidoEnMemoria();
    const deps = { repositorio: mem.repositorio, reloj, hashear };
    await ingerir({ ...deps, fuente: fuente(lote(7)) }, { escribir: true });
    const r = await ingerir({ ...deps, fuente: fuente(lote(5)) }, { escribir: true });
    expect(r).toMatchObject({ ok: true, resumen: { ausentes: 2 } });
    expect(mem.filas.size).toBe(7);
  });

  it("CA31: sin escribir (modo de prueba) informa el resumen y no guarda", async () => {
    const mem = contenidoEnMemoria();
    const guardar = vi.spyOn(mem.repositorio, "guardar");
    const r = await ingerir({ fuente: fuente(lote(5)), repositorio: mem.repositorio, reloj, hashear }, { escribir: false });
    expect(r).toMatchObject({ ok: true, escrito: false, resumen: { nuevos: 5, cambiados: 0, iguales: 0, ausentes: 0 } });
    expect(guardar).not.toHaveBeenCalled();
  });

  it("R9: si falla más del 20 % de las páginas (¿cambió el formato?) aborta sin escribir", async () => {
    const mem = contenidoEnMemoria();
    const fallos = ["https://x/1", "https://x/2"]; // 2 de 7 intentos ≈ 29 %
    const r = await ingerir({ fuente: fuente(lote(5), fallos), repositorio: mem.repositorio, reloj, hashear }, { escribir: true });
    expect(r).toMatchObject({ ok: false, error: "muchos_fallos" });
    expect(mem.filas.size).toBe(0);
  });

  it("R9: los fallos se miden sobre páginas pedidas: una página con muchos ítems no los diluye", async () => {
    const mem = contenidoEnMemoria();
    // Como la corrida real: el glosario trae 419 ítems en 1 página; 76 de ~205 páginas fallaron (37 %).
    const captura = { items: lote(551), fallos: Array.from({ length: 76 }, (_, i) => `https://x/${i}`), paginas: 205 };
    const r = await ingerir(
      { fuente: { capturar: async () => captura }, repositorio: mem.repositorio, reloj, hashear },
      { escribir: true },
    );
    expect(r).toMatchObject({ ok: false, error: "muchos_fallos", fallos: 76, intentos: 205 });
    expect(mem.filas.size).toBe(0);
  });

  it("R9: una captura incompleta (listado cortado, límite de velocidad) aborta sin escribir", async () => {
    const mem = contenidoEnMemoria();
    const captura = { items: lote(551), fallos: [], paginas: 205, incompleta: "listado" };
    const r = await ingerir(
      { fuente: { capturar: async () => captura }, repositorio: mem.repositorio, reloj, hashear },
      { escribir: true },
    );
    expect(r).toEqual({ ok: false, error: "captura_incompleta", motivo: "listado" });
    expect(mem.filas.size).toBe(0);
  });

  it("R9: con pocos fallos (1 de 11 ≈ 9 %) sigue", async () => {
    const mem = contenidoEnMemoria();
    const r = await ingerir({ fuente: fuente(lote(10), ["https://x/1"]), repositorio: mem.repositorio, reloj, hashear }, { escribir: true });
    expect(r.ok).toBe(true);
  });

  it("deduplica fuente_url repetidas dentro del lote (se queda con la primera)", async () => {
    const mem = contenidoEnMemoria();
    const repetido = [...lote(5), item(1, { titulo: "Duplicado" })];
    const r = await ingerir({ fuente: fuente(repetido), repositorio: mem.repositorio, reloj, hashear }, { escribir: true });
    expect(r).toMatchObject({ ok: true, resumen: { nuevos: 5, duplicados: 1 } });
    expect(mem.filas.get(item(1).fuente_url)?.titulo).toBe("Trámite 1");
  });

  it("guarda hash y fecha de captura del reloj inyectado; informa las páginas que fallaron", async () => {
    const mem = contenidoEnMemoria();
    const r = await ingerir(
      { fuente: fuente(lote(9), ["https://x/1"]), repositorio: mem.repositorio, reloj, hashear },
      { escribir: true },
    );
    const fila = mem.filas.get(item(1).fuente_url);
    expect(fila?.fecha_captura).toEqual(FECHA);
    expect(fila?.hash).toMatch(/^h\d+:/);
    expect(r).toMatchObject({ ok: true, resumen: { fallos: 1 } });
  });

  it("el hash no depende de la fecha: capturar otro día lo mismo no cuenta como cambio", async () => {
    const mem = contenidoEnMemoria();
    await ingerir({ fuente: fuente(lote(5)), repositorio: mem.repositorio, reloj, hashear }, { escribir: true });
    const otroDia = () => new Date("2027-01-01T00:00:00Z");
    const r = await ingerir({ fuente: fuente(lote(5)), repositorio: mem.repositorio, reloj: otroDia, hashear }, { escribir: true });
    expect(r).toMatchObject({ ok: true, resumen: { cambiados: 0, iguales: 5 } });
  });
});
