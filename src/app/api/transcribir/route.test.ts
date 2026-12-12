import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/transcribir/route";

describe("POST /api/transcribir (conexión real)", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("CA28: sin OPENAI_API_KEY → 501 sin llamar a la red", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    const form = new FormData();
    form.append("audio", new Blob([new Uint8Array(100)], { type: "audio/webm" }), "a.webm");
    const r = await POST(new Request("http://localhost/api/transcribir", { method: "POST", body: form }));
    expect(r.status).toBe(501);
  });
});
