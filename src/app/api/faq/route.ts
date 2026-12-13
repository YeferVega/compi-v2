import { z } from "zod";
import { crearFaqPg } from "@/server/faq-pg";
import { dbLectura } from "@/server/db";
import { crearGetFaq } from "@/server/http/faq";
import { puedeEscribir } from "@/server/contenido-pg";

const UMBRAL_POR_DEFECTO = 0.35;
const umbral = z.coerce.number().min(0).max(1).safeParse(process.env.FAQ_UMBRAL || UMBRAL_POR_DEFECTO);

export const GET = crearGetFaq({
  repositorio: () => {
    const db = dbLectura();
    return db ? crearFaqPg(db) : null;
  },
  soloLectura: async () => {
    const db = dbLectura();
    return db ? !(await puedeEscribir(db)) : false;
  },
  umbral: umbral.success ? umbral.data : UMBRAL_POR_DEFECTO,
  log: console.error,
});
