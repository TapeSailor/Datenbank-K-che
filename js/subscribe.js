import { useEffect, useReducer } from '../vendor/preact-htm.js';

// Einfaches Beobachter-Muster für globalen Zustand.
// Komponenten melden sich erst nach dem ersten Zeichnen an (useEffect). Eine Änderung, die genau
// dazwischen passiert (z. B. Daten sind schneller geladen als die Oberfläche), darf nicht verloren
// gehen. Deshalb gibt es einen Versionszähler, der beim Anmelden verglichen wird.
export function createSubscription() {
  const listeners = new Set();
  let version = 0;

  function emit() {
    version++;
    for (const fn of listeners) fn();
  }

  function useSubscription() {
    const [, force] = useReducer((x) => x + 1, 0);
    const seen = version;
    useEffect(() => {
      listeners.add(force);
      if (version !== seen) force();
      return () => listeners.delete(force);
    }, []);
  }

  return { emit, useSubscription };
}
