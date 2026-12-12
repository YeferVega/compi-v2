import { MATRIZ } from "@/domain/matriz";
import { crearGetVoz } from "@/server/http/voz";
import { locutorOpenAI, vozDisponible } from "@/server/openai";

export const GET = crearGetVoz({
  locutor: () => (vozDisponible() ? locutorOpenAI() : null),
  matriz: MATRIZ,
  log: console.error,
});
