import rutasJson from "@/data/rutas.json";
import { crearMatriz } from "@/domain/rutas";

/** Matriz validada al arrancar: si rutas.json está mal, la app no inicia y dice qué campo falla. */
export const MATRIZ = crearMatriz(rutasJson);
