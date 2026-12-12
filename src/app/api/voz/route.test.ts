import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/voz/route";

describe("GET /api/voz (conexión real)", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("CA28: sin OPENAI_API_KEY → 501 sin llamar a la red", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    const r = await GET(new Request("http://localhost/api/voz?ruta=alimentos"));
    expect(r.status).toBe(501);
  });
});
