import { MATRIZ } from "@/domain/matriz";
import { conLimite, limitePorMinuto } from "@/server/http/limite";
import { crearGetVoz } from "@/server/http/voz";
import { locutorOpenAI, vozDisponible } from "@/server/openai";

export const maxDuration = 60;

export const GET = conLimite(
  crearGetVoz({
    locutor: () => (vozDisponible() ? locutorOpenAI() : null),
    matriz: MATRIZ,
    log: console.error,
  }),
  { limitador: limitePorMinuto(30), log: console.error },
);
