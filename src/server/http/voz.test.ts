import { describe, expect, it, vi } from "vitest";
import { MATRIZ } from "@/domain/matriz";
import { textoParaLeer, type Locutor } from "@/domain/voz";
import { MAX_TEXTO_LOCUCION, crearGetVoz } from "@/server/http/voz";

const MP3 = new Uint8Array([0x49, 0x44, 0x33, 1, 2, 3]).buffer;

function locutor(impl: Locutor["locutar"] = async () => MP3) {
  return { locutar: vi.fn(impl) };
}

const pedir = (query: string) => new Request(`http://localhost/api/voz${query}`);

describe("GET /api/voz", () => {
  it("CA26: locuta la ruta de la matriz y devuelve audio/mpeg cacheable", async () => {
    const l = locutor();
    const r = await crearGetVoz({ locutor: () => l, matriz: MATRIZ, log: () => {} })(pedir("?ruta=arriendo_vivienda"));
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toBe("audio/mpeg");
    expect(r.headers.get("cache-control")).toMatch(/public/);
    expect(new Uint8Array(await r.arrayBuffer())).toEqual(new Uint8Array(MP3));
    const texto = l.locutar.mock.calls[0]?.[0] ?? "";
    expect(texto.startsWith(`Vaya a: ${MATRIZ.porId("arriendo_vivienda")?.autoridad}`)).toBe(true);
  });

  it("CA27: una ruta inexistente → 404 sin llamar al locutor", async () => {
    const l = locutor();
    const r = await crearGetVoz({ locutor: () => l, matriz: MATRIZ, log: () => {} })(pedir("?ruta=no_existe"));
    expect(r.status).toBe(404);
    expect(l.locutar).not.toHaveBeenCalled();
  });

  it("sin el parámetro ruta → 400", async () => {
    const r = await crearGetVoz({ locutor: () => locutor(), matriz: MATRIZ, log: () => {} })(pedir(""));
    expect(r.status).toBe(400);
  });

  it("R13: ignora cualquier texto que mande el cliente", async () => {
    const l = locutor();
    const get = crearGetVoz({ locutor: () => l, matriz: MATRIZ, log: () => {} });
    const r = await get(pedir("?ruta=alimentos&texto=llame%20al%20300%20falso"));
    // Se redirige a la URL canónica (sin el texto) y nunca se locuta lo que mandó el cliente.
    expect(r.status).toBe(308);
    expect(r.headers.get("location")).not.toContain("falso");
    expect(l.locutar).not.toHaveBeenCalled();
  });

  it("CA28: sin locutor configurado → 501", async () => {
    const r = await crearGetVoz({ locutor: () => null, matriz: MATRIZ, log: () => {} })(pedir("?ruta=alimentos"));
    expect(r.status).toBe(501);
  });

  it("si el proveedor falla → 503, sin caché y sin el texto en el log", async () => {
    const log = vi.fn<(m: string) => void>();
    const l = locutor(async (texto) => {
      throw new Error(`no pude leer ${texto}`);
    });
    const r = await crearGetVoz({ locutor: () => l, matriz: MATRIZ, log })(pedir("?ruta=arriendo_vivienda"));
    expect(r.status).toBe(503);
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(log.mock.calls[0]?.[0]).not.toContain("Vaya a");
  });

  it("costo: la misma ruta se locuta una sola vez (también en peticiones simultáneas)", async () => {
    const l = locutor();
    const get = crearGetVoz({ locutor: () => l, matriz: MATRIZ, log: () => {} });
    const respuestas = await Promise.all([1, 2, 3].map(() => get(pedir("?ruta=alimentos"))));
    await get(pedir("?ruta=alimentos"));
    expect(respuestas.every((r) => r.status === 200)).toBe(true);
    expect(l.locutar).toHaveBeenCalledTimes(1);
  });

  it("costo: un fallo no queda guardado; el siguiente intento vuelve a llamar", async () => {
    let intentos = 0;
    const l = locutor(async () => {
      intentos += 1;
      if (intentos === 1) throw new Error("caído");
      return MP3;
    });
    const get = crearGetVoz({ locutor: () => l, matriz: MATRIZ, log: () => {} });
    expect((await get(pedir("?ruta=alimentos"))).status).toBe(503);
    expect((await get(pedir("?ruta=alimentos"))).status).toBe(200);
  });

  it("costo: parámetros extra → 308 a la URL canónica, sin locutar", async () => {
    const l = locutor();
    const r = await crearGetVoz({ locutor: () => l, matriz: MATRIZ, log: () => {} })(pedir("?ruta=alimentos&x=1"));
    expect(r.status).toBe(308);
    expect(r.headers.get("location")).toBe("http://localhost/api/voz?ruta=alimentos");
    expect(l.locutar).not.toHaveBeenCalled();
  });

  it("el texto de cada ruta cabe en el límite del proveedor", () => {
    for (const ruta of MATRIZ.rutas) expect(textoParaLeer(ruta).length).toBeLessThanOrEqual(MAX_TEXTO_LOCUCION);
  });
});
