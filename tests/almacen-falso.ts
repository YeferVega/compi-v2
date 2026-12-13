/** Storage en memoria para pruebas: el `localStorage` global de Node 26 no funciona sin archivo y tapa el de jsdom. */
export class AlmacenFalso implements Storage {
  private datos = new Map<string, string>();
  /** Registro de las claves escritas (para comprobar que no se guarda nada más; R6). */
  readonly escrituras: Array<{ clave: string; valor: string }> = [];

  get length(): number {
    return this.datos.size;
  }
  clear(): void {
    this.datos.clear();
  }
  getItem(clave: string): string | null {
    return this.datos.get(clave) ?? null;
  }
  key(i: number): string | null {
    return [...this.datos.keys()][i] ?? null;
  }
  removeItem(clave: string): void {
    this.datos.delete(clave);
  }
  setItem(clave: string, valor: string): void {
    this.escrituras.push({ clave, valor });
    this.datos.set(clave, valor);
  }
  [nombre: string]: unknown;
}
