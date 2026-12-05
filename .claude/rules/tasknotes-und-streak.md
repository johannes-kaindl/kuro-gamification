---
paths:
  - "src/vendor/kit-app/kuro-gamification/obsidian/utils/taskNotesBridge.ts"
  - "src/vendor/kit-app/kuro-gamification/obsidian/utils/taskNotesPomodoro.ts"
  - "src/vendor/kit-app/kuro-gamification/core/engine/TaskNotesXp.ts"
  - "src/vendor/kit-app/kuro-gamification/core/engine/XpEngine.ts"
  - "src/vendor/kit-app/kuro-gamification/core/engine/StreakEngine.ts"
  - "src/vendor/kit-app/kuro-gamification/obsidian/persistence/VaultReader.ts"
  - "src/vendor/kit-app/kuro-gamification/obsidian/settings/SettingsTab.ts"
  - "src/vendor/kit-app/kuro-gamification/core/types.ts"
---

# TaskNotes-Quellen, XP und Streak

Der Code liegt seit Welle 42 in obsidian-kit (`src/apps/kuro-gamification/`), hier vendort nach `src/vendor/kit-app/kuro-gamification/`. Pfade in diesem Text sind relativ zum App-Ordner, Testdateien relativ zu obsidian-kit `tests/apps/kuro-gamification/`. Geändert wird im Kit, nie im Vendor-Ordner.

Gotchas zur XP-Ableitung aus TaskNotes und zum Streak (`obsidian/utils/taskNotesBridge.ts`, `core/engine/`).

- **TaskNotes-Quellen (seit 1.4.0):** `obsidian/utils/taskNotesBridge.ts` ist die **einzige** Stelle, die `app.plugins.plugins.tasknotes` kennt. TaskNotes gibt keinen Vertrag (kein `apiVersion`), deshalb gilt dort die defensive Konsumenten-Regel: bei jedem Zugriff frisch lesen, Form prüfen statt Existenz, nie werfen.
  - **Aufgaben kommen aus dem Vault, Sessions aus TaskNotes' Speicher.** Der Vault überlebt eine Deaktivierung des Nachbarplugins; `pomodoroHistory` ist internes Feld ohne Zusage.
  - **Woran eine Aufgabe erkannt wird, ist Kuros EIGENE Einstellung** (`taskMatchField`/-`Value`, `taskStatusField`, `taskDoneValues`) — TaskNotes' Konfiguration ist nur ein Übernahme-Vorschlag. Der Grund ist gemessen: am 2026-09-01 fand TaskNotes' Standard (`tags: task`, Status `done`) im Vault des Maintainers **4** erledigte Aufgaben, das tatsächlich genutzte Schema (`type: 💪 Aufgabe`, `6_erledigt_✅`) **340**. Wer dem Fremdplugin folgt, baut eine Quelle, die korrekt rechnet und nichts findet.
  - **`diagnoseSources` (`core/engine/TaskNotesXp.ts`) ist die einzige Wahrheit** darüber, welche Quelle zählt: Rechnung UND Herkunfts-Panel lesen sie. Eine zweite Beurteilung driftet.
  - **Das Panel hängt bewusst nicht hinter `statusVerbose`.** Anlass war ein Pomodoro-Bonus, der bei `pomodoroStorageLocation: "plugin"` strukturell nie feuern konnte, ohne dass es jemand sah. Diagnose ist immer sichtbar, Buchhaltung bleibt schaltbar.
  - **XP wird abgeleitet, nicht gezählt.** Das Ereignis vom Emitter löst Neuberechnung und Rückmeldung aus; die Zahl kommt aus gelesenem Zustand. Deshalb kosten doppelte Ereignisse nichts und Idempotenz entsteht nicht als Problem. Ein Ereignis-Journal in `data.json` wäre ein zweiter, nicht rekonstruierbarer Zustand — nicht einführen.
  - **Streak wird vorwärts nachgespielt, nicht gespeichert.** `StreakEngine.compute` läuft vom frühesten qualifizierenden Tag bis heute (Kalenderschritt, kein Fenster): der laufende Tag ist neutral, ein Freeze-Token überbrückt je Lücke einmal (Reset am Monatsersten), der Bonus ist `bonusFor(L) − bonusFor(L−1)` je Streak-Tag und bleibt nach dem Ende. `data.freezeTokens` und `regenFreezeTokensIfNeeded` sind nur noch Altbestand; die Anzeige liest `tokensLeft`. Tage ohne Arbeit (sieben `streakDay*`-Schalter, `streakSkipKey`/`streakSkipValues`) sind neutral und machen nie einen Tag aktiv. Verbrauchte Tokens oder gutgeschriebene Boni in `data.json` zu persistieren wäre ein zweiter, nicht rekonstruierbarer Zustand — nicht einführen.
