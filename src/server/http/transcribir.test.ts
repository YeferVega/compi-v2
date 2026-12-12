import { describe, expect, it, vi } from "vitest";
import { MAX_BYTES_AUDIO } from "@/domain/audio";
import type { Transcriptor } from "@/domain/voz";
import { crearPostTranscribir } from "@/server/http/transcribir";

function peticion(audio: Blob | null, campo = "audio"): Request {
  const form = new FormData();
  if (audio) form.append(campo, audio, "grabacion.webm");
  return new Request("http://localhost/api/transcribir", { method: "POST", body: form });
}

/** Audio de prueba con la firma webm real (EBML) al inicio. */
function audioDe(bytes: number, type = "audio/webm") {
  const datos = new Uint8Array(bytes);
  if (bytes >= 4) datos.set([0x1a, 0x45, 0xdf, 0xa3]);
  return new Blob([datos], { type });
}

function transcriptor(impl: Transcriptor["transcribir"]): Transcriptor {
  return { transcribir: vi.fn(impl) };
}

const DICTADO = "no me devuelven el depósito";

describe("POST /api/transcribir", () => {
  it("CA19: con un transcriptor que responde → 200 {texto}", async () => {
    const t = transcriptor(async () => DICTADO);
    const r = await crearPostTranscribir({ transcriptor: () => t, log: () => {} })(peticion(audioDe(1000)));
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ texto: DICTADO });
    expect(t.transcribir).toHaveBeenCalledWith(
      expect.objectContaining({ mime: "audio/webm" }),
      expect.any(AbortSignal),
    );
  });

  it("CA18: audio vacío → 400", async () => {
    const r = await crearPostTranscribir({ transcriptor: () => transcriptor(async () => DICTADO), log: () => {} })(
      peticion(audioDe(0)),
    );
    expect(r.status).toBe(400);
  });

  it("CA18: audio de 6 MB → 413 sin llamar al proveedor", async () => {
    const t = transcriptor(async () => DICTADO);
    const r = await crearPostTranscribir({ transcriptor: () => t, log: () => {} })(peticion(audioDe(6 * 1024 * 1024)));
    expect(r.status).toBe(413);
    expect(t.transcribir).not.toHaveBeenCalled();
  });

  it("CA18: un Content-Length declarado demasiado grande → 413 sin leer el cuerpo", async () => {
    // fetch prohíbe fijar content-length en un Request: se usa un doble mínimo (como lo entrega el servidor).
    const formData = vi.fn();
    const req = {
      headers: new Headers({ "content-length": String(MAX_BYTES_AUDIO + 64 * 1024 + 1) }),
      formData,
    } as unknown as Request;
    const r = await crearPostTranscribir({ transcriptor: () => transcriptor(async () => DICTADO), log: () => {} })(req);
    expect(r.status).toBe(413);
    expect(formData).not.toHaveBeenCalled();
  });

  it("CA18: MIME text/plain → 415", async () => {
    const r = await crearPostTranscribir({ transcriptor: () => transcriptor(async () => DICTADO), log: () => {} })(
      peticion(audioDe(1000, "text/plain")),
    );
    expect(r.status).toBe(415);
  });

  it("seguridad: un binario que dice ser audio/webm → 415 sin llamar al proveedor", async () => {
    const t = transcriptor(async () => DICTADO);
    const falso = new Blob([new TextEncoder().encode("%PDF-1.7 esto no es audio")], { type: "audio/webm" });
    const r = await crearPostTranscribir({ transcriptor: () => t, log: () => {} })(peticion(falso));
    expect(r.status).toBe(415);
    expect(t.transcribir).not.toHaveBeenCalled();
  });

  it("seguridad: un cuerpo chunked enorme → 413 sin cargarlo entero", async () => {
    let enviados = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(c) {
        enviados += 1;
        if (enviados > 2000) c.close();
        else c.enqueue(new Uint8Array(64 * 1024));
      },
    });
    const req = new Request("http://localhost/api/transcribir", {
      method: "POST",
      body,
      headers: { "content-type": "multipart/form-data; boundary=x" },
      duplex: "half",
    } as RequestInit);
    const t = transcriptor(async () => DICTADO);
    const r = await crearPostTranscribir({ transcriptor: () => t, log: () => {} })(req);
    expect(r.status).toBe(413);
    expect(enviados).toBeLessThan(200);
    expect(t.transcribir).not.toHaveBeenCalled();
  });

  it("R6: ninguna respuesta se guarda en cachés intermedias", async () => {
    const post = crearPostTranscribir({ transcriptor: () => transcriptor(async () => DICTADO), log: () => {} });
    expect((await post(peticion(audioDe(1000)))).headers.get("cache-control")).toBe("no-store");
    expect((await post(peticion(audioDe(0)))).headers.get("cache-control")).toBe("no-store");
  });

  it("sin el campo audio o sin multipart → 400", async () => {
    const post = crearPostTranscribir({ transcriptor: () => transcriptor(async () => DICTADO), log: () => {} });
    expect((await post(peticion(audioDe(1000), "otro"))).status).toBe(400);
    const json = new Request("http://localhost/api/transcribir", { method: "POST", body: "{}" });
    expect((await post(json)).status).toBe(400);
  });

  it("CA18: el proveedor agota el tiempo → 503 sin traza", async () => {
    const t = transcriptor(async () => {
      throw new DOMException("The operation timed out.", "TimeoutError");
    });
    const r = await crearPostTranscribir({ transcriptor: () => t, log: () => {} })(peticion(audioDe(1000)));
    expect(r.status).toBe(503);
    const cuerpo = await r.json();
    expect(Object.keys(cuerpo)).toEqual(["error"]);
    expect(cuerpo.error).not.toMatch(/timed out|DOMException|stack/i);
  });

  it("CA18: el timeout real aborta al proveedor y responde 503", async () => {
    const t = transcriptor(
      (_audio, signal) =>
        new Promise<string>((_, rechazar) => {
          signal?.addEventListener("abort", () => rechazar(signal.reason));
        }),
    );
    const inicio = performance.now();
    const r = await crearPostTranscribir({ transcriptor: () => t, log: () => {}, timeoutMs: 30 })(peticion(audioDe(1000)));
    expect(r.status).toBe(503);
    expect(performance.now() - inicio).toBeLessThan(2000);
  });

  it("CA28: sin transcriptor configurado → 501", async () => {
    const r = await crearPostTranscribir({ transcriptor: () => null, log: () => {} })(peticion(audioDe(1000)));
    expect(r.status).toBe(501);
  });

  it("CA29: el log del fallo no contiene el texto dictado", async () => {
    const log = vi.fn<(m: string) => void>();
    const t = transcriptor(async () => {
      throw new Error(`fallo procesando "${DICTADO}"`);
    });
    await crearPostTranscribir({ transcriptor: () => t, log })(peticion(audioDe(1000)));
    expect(log).toHaveBeenCalledOnce();
    expect(log.mock.calls[0]?.[0]).not.toContain("depósito");
  });

  it("una transcripción vacía → 422", async () => {
    const r = await crearPostTranscribir({ transcriptor: () => transcriptor(async () => "   "), log: () => {} })(
      peticion(audioDe(1000)),
    );
    expect(r.status).toBe(422);
  });

  it("recorta una transcripción de más de 2000 caracteres", async () => {
    const largo = "palabra ".repeat(400);
    const r = await crearPostTranscribir({ transcriptor: () => transcriptor(async () => largo), log: () => {} })(
      peticion(audioDe(1000)),
    );
    expect(((await r.json()).texto as string).length).toBeLessThanOrEqual(2000);
  });
});
