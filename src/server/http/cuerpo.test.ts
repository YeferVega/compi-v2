import { describe, expect, it, vi } from "vitest";
import { leerCuerpoAcotado } from "@/server/http/cuerpo";

/** Petición con cuerpo en streaming (como chunked: sin Content-Length). */
function peticionStream(partes: Uint8Array[], opciones: { pausaMs?: number } = {}) {
  const leidas = vi.fn();
  let i = 0;
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (opciones.pausaMs) await new Promise((r) => setTimeout(r, opciones.pausaMs));
      const parte = partes[i++];
      if (parte) {
        leidas();
        controller.enqueue(parte);
      } else controller.close();
    },
  });
  const request = new Request("http://localhost/x", { method: "POST", body, duplex: "half" } as RequestInit);
  return { request, leidas };
}

const kb = (n: number) => new Uint8Array(n * 1024);

describe("leerCuerpoAcotado", () => {
  it("lee un cuerpo dentro del límite", async () => {
    const { request } = peticionStream([kb(1), kb(1)]);
    const r = await leerCuerpoAcotado(request, 4 * 1024);
    expect(r).toMatchObject({ ok: true });
    if (r.ok) expect(r.bytes.byteLength).toBe(2048);
  });

  it("acepta exactamente el límite", async () => {
    const { request } = peticionStream([kb(4)]);
    expect((await leerCuerpoAcotado(request, 4 * 1024)).ok).toBe(true);
  });

  it("corta un cuerpo sin Content-Length en cuanto pasa el límite, sin leer el resto", async () => {
    const { request, leidas } = peticionStream(Array.from({ length: 100 }, () => kb(1)));
    const r = await leerCuerpoAcotado(request, 4 * 1024);
    expect(r).toEqual({ ok: false, motivo: "grande" });
    expect(leidas.mock.calls.length).toBeLessThanOrEqual(6);
  });

  it("rechaza por Content-Length declarado sin leer", async () => {
    const request = {
      headers: new Headers({ "content-length": String(10 * 1024) }),
      body: { getReader: vi.fn() },
    } as unknown as Request;
    expect(await leerCuerpoAcotado(request, 4 * 1024)).toEqual({ ok: false, motivo: "grande" });
  });

  it("corta una petición demasiado lenta (slowloris)", async () => {
    const { request } = peticionStream([kb(1), kb(1), kb(1)], { pausaMs: 40 });
    expect(await leerCuerpoAcotado(request, 1024 * 1024, 50)).toEqual({ ok: false, motivo: "lento" });
  });

  it("una petición sin cuerpo devuelve 0 bytes", async () => {
    const r = await leerCuerpoAcotado(new Request("http://localhost/x", { method: "POST" }), 1024);
    expect(r).toMatchObject({ ok: true });
    if (r.ok) expect(r.bytes.byteLength).toBe(0);
  });
});
