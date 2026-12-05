---
paths:
  - "src/vendor/kit-app/kuro-gamification/obsidian/app.ts"
  - "src/main.ts"
---

# Hauptplugin — onload und Vault-Ereignisse

Der Code liegt seit Welle 42 in obsidian-kit (`src/apps/kuro-gamification/`), hier vendort nach `src/vendor/kit-app/kuro-gamification/`. Pfade in diesem Text sind relativ zum App-Ordner, Testdateien relativ zu obsidian-kit `tests/apps/kuro-gamification/`. Geändert wird im Kit, nie im Vendor-Ordner.

Gotchas zu `obsidian/app.ts` (Lade-Reihenfolge, Vault-Ereignisse).

- **Vault-reactive:** `vault.modify` ist 800 ms debounced.
- **`onload`-Reihenfolge (load-bearing):** Debounced Fns (`debouncedSave`/`debouncedRefresh`) müssen **vor** jeder Methode zugewiesen werden, die sie aufrufen kann — speziell `regenFreezeTokensIfNeeded()`. Sonst Fresh-Vault-only Ladecrash (`this.debouncedSave is not a function`), für Engine/DataStore-Tests unsichtbar. Abgesichert durch `main-onload.test.ts`.
