"use client";

import { useEffect } from "react";

/** Registra el service worker (solo en producción) para que la app abra sin señal. No muestra nada. */
export function RegistrarSW() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // Sin service worker la app sigue funcionando con red; no hay nada que avisar.
    });
  }, []);
  return null;
}
