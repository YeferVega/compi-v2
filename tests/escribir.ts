import { fireEvent, screen } from "@testing-library/react";

/**
 * El inicio muestra primero el micrófono; las pruebas que cuentan el caso por escrito
 * tocan "Prefiero escribir" para abrir la caja de texto, como haría la persona.
 */
export function pasarAEscribir(): void {
  fireEvent.click(screen.getByRole("button", { name: /Prefiero escribir/ }));
}
