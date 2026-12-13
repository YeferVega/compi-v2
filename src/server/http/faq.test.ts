import { describe, expect, it, vi } from "vitest";
import type { Candidato, FaqRepositorio } from "@/domain/faq/match";
import { crearGetFaq, umbralFaq } from "@/server/http/faq";

const cand = (n: number, cambios: Partial<Candidato> = {}): Candidato => ({
  fuente_url: `https://www.minjusticia.gov.co/legalapp/${n}`,
  tipo: "tramite",
  titulo: `Depósito ${n}`,
  pregunta: null,
  respuesta_md: "Texto",
  entidad: null,
  categoria: null,
  fecha_captura: new Date("2026-12-12T12:00:00Z"),
  rango: 0.5,
  parecido: 0.9,
  ...cambios,
});

function repo(impl: FaqRepositorio["buscar"] = async () => [cand(1), cand(2)]) {
  return { buscar: vi.fn(impl) };
}

function get(r: { buscar: FaqRepositorio["buscar"] } | null, extra: Partial<Parameters<typeof crearGetFaq>[0]> = {}) {
  const log = vi.fn();
  const GET = crearGetFaq({
    repositorio: () => r,
    soloLectura: async () => true,
    umbral: 0.35,
    log,
    timeoutMs: 50,
    ...extra,
  });
  return { GET, log };
}

const pedir = (query: string) => new Request(`http://localhost/api/faq${query}`);
const q = (texto: string) => `?q=${encodeURIComponent(texto)}`;

describe("GET /api/faq", () => {
  it("CA25: una coincidencia trae fuente_url y fecha_captura, sin caché", async () => {
    const { GET } = get(repo());
    const r = await GET(pedir(q("deposito arriendo")));
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe("no-store");
    const cuerpo = (await r.json()) as { coincidencia: { mejor: Record<string, unknown>; alternativas: unknown[] } };
    expect(cuerpo.coincidencia.mejor.fuente_url).toBe("https://www.minjusticia.gov.co/legalapp/1");
    expect(cuerpo.coincidencia.mejor.fecha_captura).toBe("2026-12-12T12:00:00.000Z");
    expect(cuerpo.coincidencia.alternativas).toHaveLength(1);
  });

  it("CA24: sin candidatos o bajo el umbral → 200 {coincidencia:null}", async () => {
    const r1 = await get(repo(async () => [])).GET(pedir(q("xyzzy")));
    expect(await r1.json()).toEqual({ coincidencia: null });
    const r2 = await get(repo(async () => [cand(1, { parecido: 0.1, rango: 0 })])).GET(pedir(q("xyzzy")));
    expect(r2.status).toBe(200);
    expect(await r2.json()).toEqual({ coincidencia: null });
  });

  it("pasa al repositorio el texto normalizado y los términos", async () => {
    const rp = repo();
    await get(rp).GET(pedir(q("DEPÓSITO de Arriendo")));
    expect(rp.buscar).toHaveBeenCalledWith("deposito de arriendo", ["deposito", "de", "arriendo"]);
  });

  it("q sin tokens útiles → 200 {coincidencia:null} sin consultar la BD", async () => {
    const rp = repo();
    const { GET } = get(rp);
    for (const texto of ["!!", "a b"]) {
      const r = await GET(pedir(q(texto)));
      expect(r.status).toBe(200);
      expect(await r.json()).toEqual({ coincidencia: null });
      expect(r.headers.get("cache-control")).toBe("no-store");
    }
    expect(rp.buscar).not.toHaveBeenCalled();
  });

  it("CA36: q ausente, de 1 o de 201 caracteres → 400 sin llamar al repositorio", async () => {
    const rp = repo();
    const { GET } = get(rp);
    for (const url of ["", q("a"), q(" a "), q("x".repeat(201)), "?q=", q("  ")]) {
      const r = await GET(pedir(url));
      expect(r.status).toBe(400);
      expect(r.headers.get("cache-control")).toBe("no-store");
    }
    expect(rp.buscar).not.toHaveBeenCalled();
  });

  it("CA36: 2 y 200 caracteres sí llaman al repositorio", async () => {
    const rp = repo();
    const { GET } = get(rp);
    expect((await GET(pedir(q("ab")))).status).toBe(200);
    expect((await GET(pedir(q("x".repeat(200))))).status).toBe(200);
    expect(rp.buscar).toHaveBeenCalledTimes(2);
  });

  it("q repetido o parámetros extra → 400", async () => {
    const rp = repo();
    const { GET } = get(rp);
    expect((await GET(pedir("?q=hola&q=mundo"))).status).toBe(400);
    expect((await GET(pedir("?q=hola&x=1"))).status).toBe(400);
    expect(rp.buscar).not.toHaveBeenCalled();
  });

  it("CA37: sin repositorio (sin DATABASE_URL) → 501 no-store", async () => {
    const r = await get(null).GET(pedir(q("deposito")));
    expect(r.status).toBe(501);
    expect(r.headers.get("cache-control")).toBe("no-store");
  });

  it("CA37: conexión con permiso de escritura → 503, log fijo y sin buscar (falla cerrado)", async () => {
    const rp = repo();
    const { GET, log } = get(rp, { soloLectura: async () => false });
    const r = await GET(pedir(q("deposito")));
    expect(r.status).toBe(503);
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(rp.buscar).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledWith("[faq] conexión con permiso de escritura");
  });

  it("la verificación de solo lectura se memoriza solo si es segura", async () => {
    const soloLectura = vi.fn(async () => true);
    const { GET } = get(repo(), { soloLectura });
    await GET(pedir(q("deposito")));
    await GET(pedir(q("arriendo")));
    expect(soloLectura).toHaveBeenCalledTimes(1);

    const mala = vi.fn(async () => false);
    const g2 = get(repo(), { soloLectura: mala }).GET;
    await g2(pedir(q("deposito")));
    await g2(pedir(q("arriendo")));
    expect(mala).toHaveBeenCalledTimes(2);
  });

  it("CA38 (R6): un error cuyo mensaje contiene q → 503 y el log no lo contiene", async () => {
    const secreto = "mi relato privado";
    const rp = repo(async () => {
      throw new Error(`falló con ${secreto}`);
    });
    const { GET, log } = get(rp);
    const r = await GET(pedir(q(secreto)));
    expect(r.status).toBe(503);
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(JSON.stringify(await r.json())).not.toContain(secreto);
    expect(log).toHaveBeenCalledWith("[faq] Error");
    expect(JSON.stringify(log.mock.calls)).not.toContain(secreto);
  });

  it("CA38: un error en la verificación de solo lectura → 503 y no se busca", async () => {
    const rp = repo();
    const { GET, log } = get(rp, {
      soloLectura: async () => {
        throw new Error("mi relato privado");
      },
    });
    expect((await GET(pedir(q("mi relato privado")))).status).toBe(503);
    expect(rp.buscar).not.toHaveBeenCalled();
    expect(JSON.stringify(log.mock.calls)).not.toContain("relato");
  });

  it("CA38: un repositorio que tarda más que timeoutMs → 503", async () => {
    const rp = repo(() => new Promise(() => {}));
    const { GET, log } = get(rp, { timeoutMs: 20 });
    const r = await GET(pedir(q("deposito")));
    expect(r.status).toBe(503);
    expect(log).toHaveBeenCalledWith("[faq] TimeoutError");
  });
});

describe("umbralFaq (configuración)", () => {
  it("por defecto es 0.6, calibrado con los datos reales de Neon", () => {
    expect(umbralFaq(undefined)).toBe(0.6);
    expect(umbralFaq("")).toBe(0.6);
  });

  it("acepta un valor de 0 a 1 y descarta los inválidos", () => {
    expect(umbralFaq("0.45")).toBe(0.45);
    expect(umbralFaq("1.5")).toBe(0.6);
    expect(umbralFaq("abc")).toBe(0.6);
  });
});
