import "server-only";
import OpenAI, { toFile } from "openai";
import type { Locutor, Transcriptor } from "@/domain/voz";

/** Configuración de voz (transcripción y locución). Solo en el servidor. */

const MODELO_STT = () => process.env.OPENAI_STT_MODEL || "gpt-4o-mini-transcribe";
const MODELO_TTS = () => process.env.OPENAI_TTS_MODEL || "gpt-4o-mini-tts";
const VOZ = "coral";
const INSTRUCCIONES_VOZ =
  "Habla en español de Colombia, despacio y con claridad, en un tono cálido y tranquilo, como quien orienta a un vecino.";

export function vozDisponible(): boolean {
  return Boolean(process.env.OPENAI_API_KEY);
}

let cliente: OpenAI | null = null;

function clienteOpenAI(): OpenAI {
  return (cliente ??= new OpenAI({ timeout: 20_000, maxRetries: 1 }));
}

const EXTENSION: Record<string, string> = {
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/mp4": "mp4",
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
};

export function transcriptorOpenAI(): Transcriptor {
  return {
    async transcribir({ datos, mime }, signal) {
      const base = mime.split(";")[0]?.trim().toLowerCase() ?? "";
      const archivo = await toFile(datos, `grabacion.${EXTENSION[base] ?? "webm"}`, { type: base });
      const respuesta = await clienteOpenAI().audio.transcriptions.create(
        { file: archivo, model: MODELO_STT(), language: "es" },
        { signal },
      );
      return respuesta.text;
    },
  };
}

export function locutorOpenAI(): Locutor {
  return {
    async locutar(texto, signal) {
      const respuesta = await clienteOpenAI().audio.speech.create(
        { model: MODELO_TTS(), voice: VOZ, input: texto, instructions: INSTRUCCIONES_VOZ, response_format: "mp3" },
        { signal },
      );
      return respuesta.arrayBuffer();
    },
  };
}
