import { describe, expect, it } from "vitest";
import { elegirMimeGrabacion, interpretarTranscripcion } from "@/components/grabacion";

describe("elegirMimeGrabacion", () => {
  it("prefiere webm/opus (Chrome, Firefox)", () => {
    expect(elegirMimeGrabacion(() => true)).toBe("audio/webm;codecs=opus");
  });

  it("usa mp4 si solo hay mp4 (Safari en iPhone)", () => {
    expect(elegirMimeGrabacion((m) => m === "audio/mp4")).toBe("audio/mp4");
  });

  it("devuelve null si el navegador no soporta ningún formato", () => {
    expect(elegirMimeGrabacion(() => false)).toBeNull();
  });
});

describe("interpretarTranscripcion", () => {
  it("200 con texto → texto", () => {
    expect(interpretarTranscripcion(200, { texto: "hola" })).toEqual({ tipo: "texto", texto: "hola" });
  });

  it("501 → sin servidor (usar el dictado del navegador o el teclado)", () => {
    expect(interpretarTranscripcion(501, { error: "x" })).toEqual({ tipo: "sin_servidor" });
  });

  it("429 → límite de peticiones (no se reintenta; se pasa al teclado)", () => {
    expect(interpretarTranscripcion(429, { error: "Demasiadas peticiones" })).toEqual({ tipo: "limite" });
  });

  it("otro error → mensaje del servidor si es texto, o uno genérico", () => {
    expect(interpretarTranscripcion(422, { error: "No le entendimos." })).toEqual({
      tipo: "error",
      mensaje: "No le entendimos.",
    });
    expect(interpretarTranscripcion(500, null)).toEqual({
      tipo: "error",
      mensaje: "No pudimos pasar su voz a texto. Intente de nuevo o escriba su caso.",
    });
  });

  it("200 sin texto válido → error genérico", () => {
    expect(interpretarTranscripcion(200, { texto: 5 }).tipo).toBe("error");
  });
});
