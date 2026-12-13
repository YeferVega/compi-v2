import { afterEach, describe, expect, it, vi } from "vitest";
import { GET, maxDuration } from "@/app/api/voz/route";

describe("GET /api/voz (conexión real)", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("CA28: sin OPENAI_API_KEY → 501 sin llamar a la red", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    const r = await GET(new Request("http://localhost/api/voz?ruta=alimentos"));
    expect(r.status).toBe(501);
  });

  it("CA66: exporta maxDuration", () => {
    expect(maxDuration).toBe(60);
  });

  it("la llamada 31 de una IP en un minuto → 429 con Retry-After y no-store (la interfaz cae a speechSynthesis)", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-13T15:00:00Z"));
    vi.stubEnv("OPENAI_API_KEY", "");
    const llamar = (ip: string) =>
      GET(new Request("http://localhost/api/voz?ruta=alimentos", { headers: { "x-real-ip": ip } }));
    for (let i = 0; i < 30; i++) expect((await llamar("10.0.3.1")).status).toBe(501);
    const r = await llamar("10.0.3.1");
    expect(r.status).toBe(429);
    expect(r.headers.get("retry-after")).toBe("60");
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect((await llamar("10.0.3.2")).status).toBe(501);
    vi.useRealTimers();
  });
});
