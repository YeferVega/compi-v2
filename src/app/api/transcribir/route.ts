import { crearPostTranscribir } from "@/server/http/transcribir";
import { transcriptorOpenAI, vozDisponible } from "@/server/openai";

export const POST = crearPostTranscribir({
  transcriptor: () => (vozDisponible() ? transcriptorOpenAI() : null),
  log: console.error,
});
