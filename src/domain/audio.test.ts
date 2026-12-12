import { describe, expect, it } from "vitest";
import { MAX_BYTES_AUDIO, coincideFirma, recortarTranscripcion, validarAudio } from "@/domain/audio";

describe("validarAudio", () => {
  it.each(["audio/webm", "audio/webm;codecs=opus", "audio/ogg", "audio/mp4", "audio/mpeg", "audio/wav", "AUDIO/WEBM"])(
    "acepta %s",
    (mime) => {
      expect(validarAudio({ mime, bytes: 1000 })).toEqual({ ok: true });
    },
  );

  it("rechaza un audio vacío", () => {
    expect(validarAudio({ mime: "audio/webm", bytes: 0 })).toEqual({ ok: false, motivo: "vacio" });
  });

  it("acepta exactamente el máximo y rechaza un byte más", () => {
    expect(validarAudio({ mime: "audio/webm", bytes: MAX_BYTES_AUDIO })).toEqual({ ok: true });
    expect(validarAudio({ mime: "audio/webm", bytes: MAX_BYTES_AUDIO + 1 })).toEqual({ ok: false, motivo: "grande" });
  });

  it.each(["text/plain", "", "video/webm", "audio/x-midi"])("rechaza el formato %j", (mime) => {
    expect(validarAudio({ mime, bytes: 1000 })).toEqual({ ok: false, motivo: "formato" });
  });
});

describe("coincideFirma (los bytes dicen lo mismo que el MIME)", () => {
  const b = (...xs: number[]) => new Uint8Array([...xs, ...new Array(16).fill(0)]);
  const ascii = (s: string, offset = 0) => b(...new Array(offset).fill(0), ...Array.from(s, (c) => c.charCodeAt(0)));

  it.each([
    ["audio/webm;codecs=opus", b(0x1a, 0x45, 0xdf, 0xa3)],
    ["audio/ogg", ascii("OggS")],
    ["audio/mp4", ascii("ftyp", 4)],
    ["audio/wav", (() => { const x = ascii("RIFF"); x.set(Array.from("WAVE", (c) => c.charCodeAt(0)), 8); return x; })()],
    ["audio/mpeg", ascii("ID3")],
    ["audio/mpeg", b(0xff, 0xfb)],
  ])("acepta %s con su firma", (mime, bytes) => {
    expect(coincideFirma(mime, bytes)).toBe(true);
  });

  it("rechaza un binario cualquiera que dice ser audio/webm", () => {
    expect(coincideFirma("audio/webm", new Uint8Array(64))).toBe(false);
    expect(coincideFirma("audio/webm", ascii("%PDF-1.7"))).toBe(false);
  });

  it("rechaza una firma de otro formato (ogg declarado como mp4)", () => {
    expect(coincideFirma("audio/mp4", ascii("OggS"))).toBe(false);
  });

  it("rechaza un archivo más corto que la firma", () => {
    expect(coincideFirma("audio/ogg", new Uint8Array([0x4f, 0x67]))).toBe(false);
  });
});

describe("recortarTranscripcion", () => {
  it("deja igual un texto corto (sin espacios de más)", () => {
    expect(recortarTranscripcion("  no me devuelven el depósito  ", 2000)).toBe("no me devuelven el depósito");
  });

  it("corta en una palabra sin pasar el máximo", () => {
    const largo = "palabra ".repeat(400); // 3200 caracteres
    const recortado = recortarTranscripcion(largo, 2000);
    expect(recortado.length).toBeLessThanOrEqual(2000);
    expect(recortado.endsWith("palabra")).toBe(true);
  });

  it("corta a la fuerza si no hay espacios", () => {
    expect(recortarTranscripcion("a".repeat(2500), 2000)).toHaveLength(2000);
  });
});
