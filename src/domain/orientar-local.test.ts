import { describe, expect, it } from "vitest";
import { MATRIZ } from "@/domain/matriz";
import { RespuestaPublicaSchema } from "@/domain/respuesta-publica";
import { orientarLocal } from "@/domain/orientar-local";
import { RUTA_HUMANO } from "@/domain/rutas";

const orientar = (texto: string) => orientarLocal(MATRIZ, { texto, respuestas: [] });

describe("orientarLocal (sin conexión)", () => {
  it("ruido de vecinos va a convivencia_vecinos, con modo de respaldo y forma pública válida", async () => {
    const r = await orientar("el vecino pone música hasta las 3 de la mañana");
    expect(RespuestaPublicaSchema.safeParse(r).success).toBe(true);
    expect(r.tipo).toBe("ruta");
    if (r.tipo !== "ruta") return;
    expect(r.ruta.id).toBe("convivencia_vecinos");
    expect(r.derivado).toBe(false);
    expect(r.modo).toBe("respaldo");
  });

  it("violencia es urgente, igual que con red", async () => {
    const r = await orientar("mi pareja me pega");
    expect(r.tipo === "ruta" && r.urgente).toBe(true);
  });

  it("un relato que no coincide se deriva a una persona, nunca a una ruta inventada", async () => {
    const r = await orientar("zzz qqq xxx");
    expect(r.tipo).toBe("ruta");
    if (r.tipo !== "ruta") return;
    expect(r.derivado).toBe(true);
    expect(r.ruta.id).toBe(RUTA_HUMANO);
  });

  it("nunca devuelve una pregunta aclaratoria", async () => {
    expect((await orientar("el vecino pone música")).tipo).toBe("ruta");
  });

  it("no expone campos internos de la matriz", async () => {
    const r = await orientar("el vecino pone música hasta las 3 de la mañana");
    if (r.tipo === "ruta") expect(Object.keys(r.ruta)).not.toContain("palabras_clave");
  });
});
