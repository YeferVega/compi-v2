import { crearFaqPg } from "@/server/faq-pg";
import { dbLectura } from "@/server/db";
import { crearGetFaq, umbralFaq } from "@/server/http/faq";
import { puedeEscribir } from "@/server/contenido-pg";


export const GET = crearGetFaq({
  repositorio: () => {
    const db = dbLectura();
    return db ? crearFaqPg(db) : null;
  },
  soloLectura: async () => {
    const db = dbLectura();
    return db ? !(await puedeEscribir(db)) : false;
  },
  umbral: umbralFaq(process.env.FAQ_UMBRAL),
  log: console.error,
});
