import { afterEach, describe, expect, it, vi } from "vitest";
import { POST, maxDuration } from "@/app/api/transcribir/route";
import { MAX_CUERPO } from "@/server/http/transcribir";

describe("POST /api/transcribir (conexión real)", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("CA28: sin OPENAI_API_KEY → 501 sin llamar a la red", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    const form = new FormData();
    form.append("audio", new Blob([new Uint8Array(100)], { type: "audio/webm" }), "a.webm");
    const r = await POST(new Request("http://localhost/api/transcribir", { method: "POST", body: form }));
    expect(r.status).toBe(501);
  });

  it("CA66: exporta maxDuration y el cuerpo máximo cabe en los 4,5 MB de Vercel", () => {
    expect(maxDuration).toBe(60);
    expect(MAX_CUERPO).toBeLessThanOrEqual(4.5 * 1024 * 1024);
  });

  it("CA66: un cuerpo de más de 4 MB + 64 KB recibe nuestro 413 JSON, no el de la plataforma", async () => {
    vi.stubEnv("OPENAI_API_KEY", "clave-falsa");
    const r = await POST(
      new Request("http://localhost/api/transcribir", {
        method: "POST",
        headers: { "x-real-ip": "10.0.5.1", "content-length": String(MAX_CUERPO + 1) },
        body: "x",
      }),
    );
    expect(r.status).toBe(413);
    expect((await r.json()).error).toBeTypeOf("string");
  });

  it("CA62: la 7.ª transcripción de una IP en un minuto → 429 con Retry-After y no-store, sin leer el cuerpo", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-13T15:00:00Z"));
    vi.stubEnv("OPENAI_API_KEY", "clave-falsa");
    const llamar = (ip: string, cuerpo: BodyInit) =>
      POST(new Request("http://localhost/api/transcribir", { method: "POST", headers: { "x-real-ip": ip }, body: cuerpo }));
    for (let i = 0; i < 6; i++) expect((await llamar("10.0.2.1", "no es audio")).status).toBe(400);
    const sinLeer = new Request("http://localhost/api/transcribir", { method: "POST", headers: { "x-real-ip": "10.0.2.1" }, body: "no es audio" });
    let leido = false;
    for (const metodo of ["formData", "arrayBuffer", "blob", "text"] as const) {
      vi.spyOn(sinLeer, metodo).mockImplementation(async () => {
        leido = true;
        throw new Error("no debía leerse");
      });
    }
    Object.defineProperty(sinLeer, "body", {
      get() {
        leido = true;
        return null;
      },
    });
    const r = await POST(sinLeer);
    expect(r.status).toBe(429);
    expect(r.headers.get("retry-after")).toBe("60");
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(leido).toBe(false);
    expect((await llamar("10.0.2.2", "no es audio")).status).toBe(400);
    vi.useRealTimers();
  });
});
