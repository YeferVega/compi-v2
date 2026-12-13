import { limitePorMinuto, conLimite } from "@/server/http/limite";
import { crearPostTranscribir } from "@/server/http/transcribir";
import { transcriptorOpenAI, vozDisponible } from "@/server/openai";

export const maxDuration = 60;

// Cada cuerpo de audio ocupa hasta ~15 MB en memoria: 6 por minuto y 4 simultáneas por instancia.
export const POST = conLimite(
  crearPostTranscribir({
    transcriptor: () => (vozDisponible() ? transcriptorOpenAI() : null),
    log: console.error,
  }),
  { limitador: limitePorMinuto(6), maxConcurrentes: 4, log: console.error },
);
