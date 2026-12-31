# Kuro Gamification

> [🇬🇧 English](README.md) · 🇩🇪 Deutsch

**Neurodivergenz-taugliche Gamification für Obsidian — XP, Level, Streaks mit Freeze-Tokens, deterministische Loot-Drops und optionale Lore, off-by-default für alles, was eskalieren könnte.**

[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE) [![Docs: CC BY-SA 4.0](https://img.shields.io/badge/docs-CC%20BY--SA%204.0-lightgrey.svg)](LICENSE-DOCS) [![Release](https://img.shields.io/github/v/release/johannes-kaindl/kuro-gamification?label=release)](https://github.com/johannes-kaindl/kuro-gamification/releases) ![Platform](https://img.shields.io/badge/platform-Obsidian%20%E2%89%A5%201.16.2-7c3aed)

Deine Daily-Notes halten längst fest, was du getan hast — dieses Plugin liest sie und macht daraus XP, Level und einen Streak, der einen verpassten Tag übersteht. Alles läuft in deinem Vault: kein Account, kein Server, kein Netzwerkzugriff außer einem optionalen Chat, der standardmäßig aus ist, und nichts nervt dich, solange du es nicht selbst einschaltest.

![Kuro Gamification](https://raw.githubusercontent.com/johannes-kaindl/kuro-gamification/main/docs/images/hero.svg)

<img src="https://raw.githubusercontent.com/johannes-kaindl/kuro-gamification/main/docs/images/hero-clip.webp" width="800" alt="Eine Tagesnotiz neben dem Kuro-Panel: Eine zweite Aufgabe wird abgehakt, danach zeigt das Panel die neuen XP, Level 3 statt 2 und einen Loot-Drop, der auf die Auswahl wartet">

<sub>Hak eine Aufgabe in deiner Tagesnotiz ab: Das Kuro-Panel zählt die XP, hebt dich ein Level höher und bietet einen Loot-Drop an.</sub>

## Features

- **XP aus deinen Daily-Notes** — 2 XP pro abgehakter Checkbox + Tagesabschluss-Boni (50/75/90 %)
- **User-definierte Habits** — Frontmatter-Toggles `qigong: true` etc., XP pro Habit konfigurierbar
- **Weekly Review/Planning** — 50/30 XP für `review_done` / `planning_done` im Weekly-Frontmatter
- **Streaks mit Freeze-Tokens** — 2 freie Skip-Tage pro Monat (konfigurierbar). Streak-Bonus ab Tag 3/7/14/30
- **10 Level** — `SIGNAL LOST` → `K U R O`, alle Titel + Schwellen in Settings editierbar
- **Deterministische Loot-Drops** — 1 Drop pro Level über 1, 5 Tiers (Common → Mythic), 50+ Default-Belohnungen. Custom-Pool unterstützt
- **Lore-Reveal** — 10 narrative Fragmente, eines pro Level. Standardmäßig ruhige Klartext-Lore; fertige **Gothic-Cyberpunk**- und **Cozy**-Packs liegen im `packs/`-Ordner des Repos, oder importier dein eigenes
- **Sidebar-Status-Widget** + **Status-Codeblock** (`` ```kuro-status `` in jeder Note einbetten)
- **„XP manuell anpassen…"** — Befehl für Offline-Aktivitäten, Geschenke, Korrekturen
- **Export / Import / Reset** — volle Daten-Portabilität via JSON, plus Loot/Lore-**Pack**-Import/-Export
- **Zweisprachig** — Deutsch und Englisch; folgt beim ersten Start deiner Obsidian-UI-Sprache

<img src="https://raw.githubusercontent.com/johannes-kaindl/kuro-gamification/main/docs/images/hero.png" width="600" alt="Das Kuro-Panel in der Seitenleiste neben einer Notiz">

<sub>Das Seitenleisten-Panel neben einer gewöhnlichen Notiz — Level, Gesamt-XP, Fortschritt, Streak mit Freeze-Tokens und der heutige Stand, alles aus den Tagesnotizen gerechnet.</sub>

<img src="https://raw.githubusercontent.com/johannes-kaindl/kuro-gamification/main/docs/images/loot-redeem.png" width="560" alt="Dialog zum Einlösen eines Loot-Drops mit drei Optionen">

<sub>Ein Loot-Drop wird eingelöst: drei deterministische Optionen, eine Wahl.</sub>

## Warum dieses Plugin?

Die meisten Gamification-Plugins für Note-Apps sind für neurotypische Gehirne gebaut: harte Streaks, die dich für einen verpassten Tag bestrafen, exponentielle XP-Kurven, die Konsistenz statt echtes Leben belohnen, Push-Notifications, die nerven. Dieses Plugin ist für ADHS und Autismus:

- **Freeze-Tokens absorbieren Lücken.** Ein verpasster Tag bricht den Streak nicht.
- **Linear-quadratische XP-Kurve.** Kein exponentieller Spike, der Fortschritt hinter Wochenend-Marathons sperrt.
- **Transparente Berechnung.** Optionale Verbose-Aufschlüsselung zeigt genau, *warum* welches XP entstand.
- **Jedes eskalierende Feature off-by-default.** Kein Toast-Spam, kein Audio. Der Statusleisten-Eintrag („Lvl X · N XP“) ist passiv und standardmäßig an; in den Einstellungen abschaltbar.
- **Features einzeln pausierbar.** XP aus Checkboxen? Aus. Streaks? Aus. Lore? Aus. Alle unabhängig.
- **Deterministische Loot-Auswahl.** Neu laden ändert die Optionen nicht: Sie bleiben gleich, bis du eine einlöst oder das nächste Level erreichst. Kein „Neu laden für bessere Optionen"-Pattern.

## Voraussetzungen

- **Obsidian ≥ 1.16.2**, Desktop oder Mobile (`isDesktopOnly: false`).
- Keine externen Dienste oder Accounts — die gesamte XP-/Streak-/Loot-/Lore-Logik läuft lokal gegen deine Daily-Notes. Der einzige Netzwerkzugriff ist der optionale Chat, standardmäßig aus.
- Außerhalb des Vaults: Ein Pack-Import liest die eine `.json`-Datei, die du auswählst; ein Pack-Export speichert eine `.json`-Datei als Download.
- Keine Runtime-Abhängigkeiten.

## Installation

### Community-Plugins

**Einstellungen → Community-Plugins → Durchsuchen** öffnen, nach **Kuro Gamification** suchen, dann **Installieren** und **Aktivieren**.

### Manuell

1. `main.js`, `manifest.json`, `styles.css` aus dem [letzten Release](https://github.com/johannes-kaindl/kuro-gamification/releases) laden und nach `<vault>/.obsidian/plugins/kuro-gamification/` kopieren
2. Einstellungen → Community-Plugins → Plugins neu laden
3. Einstellungen → Community-Plugins → Kuro Gamification → aktivieren

### Aus dem Quellcode

```bash
git clone https://git.jkaindl.de/jkaindl/kuro-gamification
cd kuro-gamification && npm install && npm run build
# main.js manifest.json styles.css → <vault>/.obsidian/plugins/kuro-gamification/
```

Optional danach das CRT-Phosphor-CSS-Snippet einrichten — siehe [Ästhetik-CSS](#ästhetik-css) unten.

## Verwendung

### Schnellstart (3 Klicks)

1. Öffne die **Kuro Status**-Sidebar via Ribbon-Icon (Terminal) oder über die Befehlspalette → „Status öffnen"
2. Hake eine Checkbox in deiner Daily-Note ab → Sidebar refresht binnen ~1 Sekunde
3. Sobald du Level 2 erreichst (200 XP), klick **🎲 Loot einlösen** für deine erste Belohnung

### Im laufenden Betrieb

- Abgehakte Checkboxen in deiner Daily-Note geben automatisch XP beim Speichern — kein manuelles Loggen nötig.
- Eigene Habits (Frontmatter-Toggles wie `qigong: true`) unter Einstellungen → Habits hinzufügen, jeweils mit eigenem XP-Wert.
- `review_done: true` / `planning_done: true` im Frontmatter einer Weekly-Note für den Weekly-Review/Planning-Bonus setzen.
- Einen `kuro-status`-Codeblock (siehe [Status-Codeblock](#status-codeblock) unten) in jede Note einbetten für eine Live-Statusansicht ohne Sidebar.
- Einen Tag verpasst? Ein Freeze-Token fängt das automatisch ab — keine Aktion nötig, kein Streak-Verlust.
- Den Befehl **„XP manuell anpassen…"** für Offline-Aktivitäten, Korrekturen oder Geschenke nutzen.

## Kommandozeile

Das Plugin meldet Befehle an Obsidians Kommandozeile an (sie wird in Obsidians allgemeinen Einstellungen eingeschaltet). Die Befehle brauchen Obsidian ab 1.12.2 (das Plugin ohnehin 1.16.2), arbeiten gegen die laufende Desktop-App und antworten auf Englisch. In einem Vault, der nicht der Standard-Vault ist, erreicht sie nur `vault=<name>` an erster Stelle; ohne antwortet das CLI `Error: Command … not found`. Der Exit-Code des CLI ist auch bei Fehlern 0 und stderr leer; mit `format=json` steht das Ergebnis in `ok`, `obsidian-shell run` macht aus einem Fehler Exit 20.

| Befehl | Parameter | Wirkung |
|---|---|---|
| `kuro-gamification:status` | | Befehlsliste, zuletzt berechneter Stand, Schalter und aktive Packs |
| `kuro-gamification:sources` | | Welche TaskNotes-XP-Quellen zählen und warum die übrigen nicht |
| `kuro-gamification:packs` | `limit=<n>` (1 bis 500, Vorgabe 50), `names` | Installierte Packs nach ID; `names` ergänzt die Namen |
| `kuro-gamification:lore` | `level=<n>` (bis zum aktuellen Level) | Lore-Fragment des aktuellen oder eines früheren Levels |
| `kuro-gamification:recompute` | `dry-run` | Berechnet XP, Level und Streak neu, wie der Aktualisieren-Knopf |
| `kuro-gamification:activate-pack` | `id=<pack-id>`, `dry-run` | Aktiviert ein installiertes Lore- oder Loot-Pack |

Alle Befehle nehmen `format=json`. `recompute` und `activate-pack` schreiben nur die Plugin-Daten, nie eine Notiz, und zeigen mit `dry-run`, was sich ändern würde; alle anderen lesen nur. Keine Antwort enthält Notiztext, Merkzettel, Endpunkt-Adresse oder Schlüssel.

```text
$ obsidian vault=<vault> kuro-gamification:lore level=1
Lore fragment of level 1: INVENTED PIER
A pier made up for the proof.
```

## Konfiguration

<a href="https://raw.githubusercontent.com/johannes-kaindl/kuro-gamification/main/docs/images/settings.png"><img src="https://raw.githubusercontent.com/johannes-kaindl/kuro-gamification/main/docs/images/thumbs/settings.png" width="380" alt="Die Kuro-Einstellungen auf einer Seite (englische Oberfläche): oben ein Sprungmenü, darunter XP sources, Streaks, Lore &amp; loot, Kuro chat, Storage, Appearance mit der Zeile Settings layout, Connection und Advanced"></a>

<sub>Für den vollständigen Einstellungs-Tab auf die Vorschau klicken: eine Seite mit Sprungmenü zu acht Abschnitten.</sub>


| Sektion | Was sie steuert |
|---|---|
| ⚡ XP sources | XP pro Checkbox, Abschluss-Boni, Pomodoro-Key/Schwelle/Bonus; XP für erledigte Aufgaben, Arbeitssessions und Pausen, woran eine Aufgabe erkannt wird, Herkunfts-Panel; eigene Habits; Weekly-Keys (Review/Planning) + XP |
| 🔥 Streaks | Streak-Zählung, Tagesqualifikations-Schwelle, monatliche Freeze-Tokens, Arbeitstage, Frei-Eigenschaft |
| 📜 Lore & loot | Lore-Reveal und Loot-Drops, Optionen pro Drop; Packs: importieren, pro Einheit exportieren/kopieren/auf Werkszustand zurücksetzen |
| 💬 Kuro chat | Chat an/aus, was Kuro von der Tagesnotiz sieht, eigene Stimme, Eingabeposition, Enter-Verhalten, Links; Notizen |
| 📁 Storage | Daily-/Weekly-Ordner und Datumsformate; Ordner und Anzahl gespeicherter Chats |
| 🎮 Appearance | Reduce-Animations, Statusleisten-Item, Aktions-Hinweise, Verbose-Aufschlüsselung, Sidebar, Aufbau der Einstellungen |
| 🔌 Connection | Chat-Endpunkte und Anfrage-Einstellungen |
| 🛠 Advanced | Version und Doku, Willkommens-Notiz, Log-Level, Export/Import/Reset des ganzen Zustands (inkl. XP) |

### Aufgaben und Pomodoro-Sessions (optional)

Kuro kann Punkte für erledigte Aufgaben und abgeschlossene Pomodoro-Sessions vergeben — **auch für Pausen**, und das ist Absicht: Pausen sind das Gegengewicht zum Hyperfokus, also sind sie Punkte wert. Alle drei Sätze stehen anfangs auf 0; es zählt nichts, bis du es einschaltest.

**Du sagst Kuro, was eine Aufgabe ist.** Vier Einstellungen entscheiden das: das Frontmatter-Feld, das eine Notiz als Aufgabe ausweist, der Wert darin, das Feld mit dem Status und die Werte, die „erledigt" bedeuten (kommagetrennt — „erledigt" hat in manchen Vaults mehr als einen Wert). Voreingestellt sind TaskNotes' eigene Standardwerte, aber sie gehören dir: Wer `type: 💪 Aufgabe` mit `status: 6_erledigt_✅` fährt, trägt das dort ein.

Ist [TaskNotes](https://github.com/callumalpass/tasknotes) installiert und anders konfiguriert, bietet Kuro die Übernahme per Klick an. Pomodoro-Sessions liest Kuro direkt aus TaskNotes, wenn es seine Historie im eigenen Speicher führt. Schreibt es sie stattdessen in die Tagesnotiz, zählt der Pomodoro-Bonus der Tagesnotiz sie, und das Herkunfts-Panel sagt das.

**Ob das alles wirkt, sagt das Herkunfts-Panel.** Es steht im selben Abschnitt, immer sichtbar, mit einer Zeile je Quelle: zählt (mit Satz), lesbar aber auf Satz 0, noch nichts gefunden, oder kann gar nicht zählen — samt Grund. Es gibt das Panel, weil ein Bonus, der still nie feuert, schlimmer ist als einer, der aus ist.

### Status-Codeblock

Status überall einbetten:

````markdown
```kuro-status
mode: full          # full | compact | minimal
loot: show          # show | hide
lore: show          # show | hide
breakdown: hide     # show | hide
```
````

<img src="https://raw.githubusercontent.com/johannes-kaindl/kuro-gamification/main/docs/images/status-block.png" width="600" alt="kuro-status code block rendered in a note">

<sub>Der `kuro-status`-Codeblock, gerendert in einer Notiz.</sub>

### Empfohlenes Habit-Setup (ADHS-tauglich)

Im Daily-Frontmatter:

```yaml
qigong: true
peloton: false
draussen: true
haushalt: false
pomodoros: 4
```

In Einstellungen → Habits hinzufügen:
- `qigong` → `🧘 Qi Gong` → 10 XP
- `peloton` → `🚴 Peloton` → 15 XP
- `draussen` → `🌳 Draußen` → 10 XP
- `haushalt` → `🏠 Haushalt` → 10 XP

Pomodoro-Bonus: automatisch wenn `pomodoros >= threshold` (Default ≥ 4 → +10 XP). Das Feld `pomodoros` akzeptiert auch das Session-Array, das [TaskNotes](https://github.com/callumalpass/tasknotes) schreibt, wenn `pomodoroStorageLocation` auf `"daily-notes"` steht — Kuro zählt daraus nur abgeschlossene Work-Sessions, Pausen und abgebrochene Sessions ignoriert es.

### Ästhetik-CSS

Das Plugin funktioniert ohne externes Styling — es bringt sinnvolles Struktur-CSS mit. Für die volle **Gothic-Cyberpunk-CRT-Terminal-Optik** (Phosphor-Grün, Scanlines, Flicker) liefert [Ästhetik-CSS](https://github.com/johannes-kaindl/kuro-gamification/blob/main/docs/aesthetic-css.de.md) · ([EN](https://github.com/johannes-kaindl/kuro-gamification/blob/main/docs/aesthetic-css.en.md)) das CSS samt Einbau-Anleitung (bewusst als Doku gehalten, nicht als getrackte `.css`-Datei — so wird es nicht gebündelt und taucht im CSS-Lint des Plugin-Quellcodes nie auf).

Das Snippet stylt `pre.kuro-status`, `pre.kuro-loot` und die Callouts `[!kuro]`, `[!levelup]`, `[!spoiler]`, `[!streak]`. Es hat keine harte Abhängigkeit zum Kuro-Theme (läuft unter jedem Theme, das CSS-Custom-Properties respektiert).

### Companion-Chat (optional, standardmäßig aus)

<img src="https://raw.githubusercontent.com/johannes-kaindl/kuro-gamification/main/docs/images/chat.png" width="600" alt="Companion chat in der Kuro-Seitenleiste">

<sub>Der Companion-Chat in der Seitenleiste: oben der Ausklapper, der zeigt, was tatsächlich gesendet wird, unter der Eingabe die Zeile mit Neu, Vergangene Chats und Modellzeile.</sub>

Kuro kann mit dir reden: fragen, womit du anfangen sollst, sagen, dass du feststeckst, oder den Tag laut durchdenken. Der Chat ist **standardmäßig aus** — solange `Chat aktiv` aus ist, baut das Plugin überhaupt keine Netzwerkverbindung auf und die Seitenleiste sieht aus wie zuvor.

Der Chat spricht mit einem **OpenAI-kompatiblen Endpunkt, den du selbst einträgst**. Es gibt keinen voreingestellten Anbieter und keinen Cloud-Default; gedacht ist er für einen lokalen Server wie [LM Studio](https://lmstudio.ai) (`http://localhost:1234`) oder [Ollama](https://ollama.com) (`http://localhost:11434`).

Ist das Plugin **LLM Endpoint Manager** installiert, holt sich der Chat Endpunkte und Modell von dort, und die Einstellungen zeigen statt der Liste dessen Endpunktwahl. Ein Endpunkt des Managers, der die **Claude-API** nutzt, funktioniert ebenfalls; dafür gibt es keine eigene Einstellung. Hat deine Fassung des Managers Modellprofile, gelten die Werte des Profils zum Modell, solange du unter **Einstellungen → Verbindung → Anfrage** keine eigenen setzt.

**Den Chat bedienen.** Die Eingabe ist ein mehrzeiliges Feld: <kbd>Enter</kbd> sendet, <kbd>Umschalt</kbd>+<kbd>Enter</kbd> beginnt eine neue Zeile, <kbd>Esc</kbd> stoppt eine laufende Antwort. Zwei Einstellungen unter **Einstellungen → 💬 Kuro-Chat** ändern das: **Enter sendet** (aus: <kbd>Enter</kbd> beginnt eine neue Zeile, <kbd>Umschalt</kbd>+<kbd>Enter</kbd> sendet) und **Eingabe-Position** (unten oder oben; greift beim nächsten Öffnen des Panels). **Neu** sitzt oben rechts (ein Symbol; gesperrt, solange das Gespräch leer ist oder eine Antwort läuft). Unter der Eingabe steht eine Zeile mit **Vergangene Chats** (s. u.) und der **Modellzeile**; auf dem Handy rückt sie bei offener Tastatur neben die Eingabe, damit mehr Platz für die Antwort bleibt. Die Modellzeile zeigt, welches Modell der Chat benutzt, und wechselt es: die Modelle des aktiven Endpunkts, *Automatisch* (das Standardmodell des Endpunkts), ein Neu-laden-Knopf und, mit dem LLM Endpoint Manager, *Anderer Endpunkt …*, das die Einstellungen des Managers öffnet; der volle Modellname steht im Tooltip des Dropdowns. Die Zeile ist gesperrt, solange eine Antwort läuft. Jede Frage und jede Antwort hat einen Kopier-Knopf, und eine gescheiterte Antwort lässt sich erneut senden. Jede Frage trägt den Namen *Du* und jede Antwort *Kuro*. Auf dem Handy sind Neu, Vergangene Chats und Neu laden 44 × 44 px große Tippflächen. Links in Antworten werden geprüft: Links, die ein Skript ausführen oder eine Datei öffnen könnten, funktionieren nie, und `obsidian://`-Links bleiben aus, bis du sie mit dem Schalter *obsidian://-Links erlauben* unter **Einstellungen → 💬 Kuro-Chat** erlaubst. Bilder aus deinem Vault zeigt der Chat als Text.

**Denken.** Bei Modellen, deren Denken sich einstellen lässt, trägt die Modellzeile ein Dropdown für die **Denkstufe** (Vorgabe aus), und der Befehl *Denken umschalten* schaltet es ein und aus, solange der Chat-Tab offen ist. Schickt das Modell seine Gedanken mit, stehen sie in einem einklappbaren Block über der Antwort: offen, solange sie strömen, danach zu, als reiner Text, mit Kopier-Knopf. Die Gedanken gehen nie mit der nächsten Frage ans Modell zurück. Sind die vergangenen Chats eingeschaltet (s. u.), enthalten die gespeicherte Datei und die exportierte Notiz auch die Gedanken.

**Vergangene Chats (ab Werk an, 50 Gespräche).** Unter **Einstellungen → Vergangene Chats** legst du einen Ordner in deinem Vault fest und wie viele Chats behalten werden; *0* schaltet das aus, ein Gespräch ist dann mit dem Schließen von Obsidian weg. Bei einer Zahl über 0 wird jede abgeschlossene Runde als eine `.json`-Datei je Gespräch in diesem Ordner gespeichert, **Neu** legt ab und leert ohne Rückfrage (bei *0* fragt es vorher, weil nichts gespeichert wird), und der Verlauf-Knopf links von Senden öffnet die Liste: ein Gespräch laden, als Notiz speichern oder endgültig löschen. Die Befehle *Neues Gespräch beginnen* und *Vergangene Chats öffnen…* wirken, solange der Chat-Tab offen ist. Die Dateien enthalten deine Fragen und Kuros Antworten als Klartext, sie wandern also mit deinem Vault in Sync und Backup.

Ein API-Schlüssel, den du für einen lokalen Endpunkt einträgst, liegt im **Obsidian-Schlüsselbund**, nicht in der `data.json` des Plugins. Ein Schlüssel gehört zu dem Server, für den er eingegeben wurde: Änderst du die Adresse des Eintrags auf einen anderen Server (anderer Host oder Port, oder `http` statt `https`), geht der Schlüssel dort nicht hin, bis du in der Zeile **Hier auch verwenden** wählst oder einen neuen eingibst. Bevor eine Frage rausgeht, ersetzt das Plugin Schlüssel, Tokens, Passwörter, `Bearer`-Header und Private-Key-Blöcke in deinem Text durch Platzhalter; in der Antwort siehst du wieder dein Original. Auf die ersten Daten wartet der Chat bis zu 10 Minuten (ein Modell, das noch lädt), danach bis zu 2 Minuten Stille. Bilder, ausführbare Codeblöcke und HTML in einer Antwort werden als einfacher Text gezeigt, nicht gerendert.

**Was wann gesendet wird.** Ist der Chat an, fragt schon das Öffnen deinen Endpunkt nach der Modell-Liste (ebenso der Neu-laden-Knopf und **Verbindung prüfen**); diese Anfrage trägt den API-Schlüssel, falls du einen eingetragen hast, und nichts aus deinen Notizen. Sonst geht vor deiner ersten Frage nichts raus. Mit jeder Frage gehen das bisherige Gespräch, der Tonfall-Text und:

| Immer | Je nach `Aus der heutigen Notiz` |
|---|---|
| Level, XP, Streak, Freeze-Tokens, Tagesfortschritt, offene Drops, zuletzt freigeschalteter Lore-Titel | `Nichts` — kein Notiz-Inhalt · `Aufgaben und Habits` (Standard) — die Checkbox-Zeilen, deine konfigurierten Habit-Felder und die Zahlenfelder, die du unter `Zahlenfelder im Notiz-Kopf` einträgst (z. B. `aufgaben: 10`; der Wert zählt auch als erledigte Aufgaben für XP) · `Die ganze Notiz` |
| Dein Merkzettel (s. u.) | |

Der Standard lässt Journal-Prosa bewusst außen vor. Einstellungen → 💬 Kuro-Chat zeigt eine **Live-Vorschau genau dessen, was aus der heutigen Notiz gesendet würde**, und der Chat-Tab hat dieselbe Vorschau hinter einem Aufklapp-Dreieck — beide laufen durch dieselbe Funktion, die auch den Prompt baut, die Vorschau kann also nicht von der Wirklichkeit abweichen.

**Mit Koda.** Ist auch das Plugin [Koda Agent](https://github.com/johannes-kaindl/koda-agent) installiert, kommen zwei Dinge dazu; ohne Koda ändert sich nichts. Der Knopf **In Koda weiterreden** legt deine Fragen und Kuros Antworten in Kodas Eingabefeld; gesendet wird erst, wenn du es dort abschickst. Und solange `Chat aktiv` an ist, kann Koda zwei Werkzeuge benutzen, die nur lesen: `kuro_status` (Level, XP, Serie, Tagesfortschritt) und `kuro_today` (derselbe Auszug der heutigen Notiz wie in der Vorschau oben). Was Koda so liest, geht an das Modell, das du **in Koda** gewählt hast, nicht an Kuros Endpunkt. Steht `Aus der heutigen Notiz` auf `Nichts`, fehlt das zweite Werkzeug, und in Kodas Einstellungen lässt sich jedes Werkzeug einzeln abschalten.

**Merkzettel (📌).** Kuro hat bewusst kein Gedächtnis für vergangene Gespräche — vergangene Chats sind Dateien, die du wieder öffnen kannst (bei **Gespräche aufbewahren** = *0* wird der Verlauf nicht gespeichert und ist mit dem Schließen von Obsidian weg); und auch ein gespeicherter Chat kommt nur ins Modell zurück, wenn du ihn selbst lädst und weiterschreibst. Was bleibt, ist eine kurze Liste von Sätzen, die du dir merken lässt: *„Erinnere mich nicht ungefragt an Streaks."* Einträge legst du mit `merk dir: …` im Chat an oder direkt unter Einstellungen → 📌 Merkzettel, wo du sie jederzeit ändern und löschen kannst. Die Liste fasst 20 Einträge; ist sie voll, wird der Hinzufügen-Knopf deaktiviert, statt still den ältesten Eintrag zu verwerfen.

**Stimme.** Der Ton kommt aus dem aktiven Lore-Pack (Feld `persona`) — das Cozy-Pack spricht warm, das Gothic-Pack düster — oder aus deinem eigenen Text in den Einstellungen, der ihn überschreibt. Kuro ist angewiesen, deine Zahlen nur zu kommentieren, wenn du danach fragst, und nicht den Therapeuten zu spielen.

## Funktionsweise

Das Plugin beobachtet `vault.modify`-Events (800 ms debounced) auf deinen Daily-/Weekly-Notes. Bei jedem Trigger liest es die relevanten Notes (Checkboxen und Frontmatter) neu ein, und pure-function Engines berechnen das Ergebnis komplett neu — XP-Summe, Level, Streak-Status und (bei neuem Level) einen deterministischen Loot-Drop:

- **`XpEngine`** summiert XP aus abgehakten Checkboxen, Abschluss-Prozent-Boni, konfigurierten Habits und dem Weekly-Review/Planning-Bonus, und leitet daraus über die linear-quadratische XP-Kurve das Level ab.
- **`StreakEngine`** spielt deine Tagesnotizen vom ersten qualifizierenden Tag an vorwärts nach: Der laufende Tag ist neutral, ein Freeze-Token überbrückt jede Lücke genau einmal, freie Tage sind neutral, und die Streak-Boni (Tag 3/7/14/30) werden je Tag gutgeschrieben und bleiben, wenn ein Streak endet.
- **`LootEngine`** wählt pro Level-up über 1 eine deterministische Belohnung (geseedet aus Level + Save-Zähler, sodass sich ein Drop beim Neuladen nicht ändert) aus einem 5-Tier-Pool, der über **Packs** ersetzbar ist.
- **`LoreEngine`** enthüllt das Narrativ-Fragment zum neuen Level, aus dem jeweils aktiven Lore-Pack.

Der Code liegt in der gemeinsamen Bibliothek [obsidian-kit](https://github.com/johannes-kaindl/obsidian-kit) (`src/apps/kuro-gamification/`) und wird in dieses Repo vendort. Die Engines tragen keine Obsidian-Imports und laufen deshalb dort in reinem Node unter vitest — die UI-Schicht (Sidebar, Status-Codeblock, Modals, Settings-Tab) ist eine dünne Schicht über diesen puren Berechnungen und der Obsidian-API. Daten werden über Obsidians Plugin-Daten-API in `data.json` persistiert; Export/Import/Reset unter Einstellungen → Erweitert arbeiten auf demselben JSON. Modul-Layout und die architektonischen Regeln dahinter stehen in [`AGENTS.md`](AGENTS.md).

## Dokumentation

- [Dokumentations-Index](https://github.com/johannes-kaindl/kuro-gamification/blob/main/docs/README.md) — die Anleitungen, nach Diátaxis gegliedert (englisch).
- [Erste Schritte](https://github.com/johannes-kaindl/kuro-gamification/blob/main/docs/getting-started.de.md) · ([EN](https://github.com/johannes-kaindl/kuro-gamification/blob/main/docs/getting-started.en.md))
- [Troubleshooting](https://github.com/johannes-kaindl/kuro-gamification/blob/main/docs/troubleshooting.md) — die genaue Meldung, ihre Ursache und was zu tun ist (englisch).
- [Handbuch](https://github.com/johannes-kaindl/kuro-gamification/blob/main/docs/manual.de.md) · ([EN](https://github.com/johannes-kaindl/kuro-gamification/blob/main/docs/manual.en.md))
- [Anpassen — Loot-/Lore-Packs & LLM-Prompts](https://github.com/johannes-kaindl/kuro-gamification/blob/main/docs/customization.de.md) · ([EN](https://github.com/johannes-kaindl/kuro-gamification/blob/main/docs/customization.en.md))
- [Aesthetic CSS](https://github.com/johannes-kaindl/kuro-gamification/blob/main/docs/aesthetic-css.de.md) · ([EN](https://github.com/johannes-kaindl/kuro-gamification/blob/main/docs/aesthetic-css.en.md))
- [Design-Philosophie](https://github.com/johannes-kaindl/kuro-gamification/blob/main/docs/philosophy.de.md) · ([EN](https://github.com/johannes-kaindl/kuro-gamification/blob/main/docs/philosophy.en.md))

## Mitwirken

Issues und Pull-Requests sind auf [GitHub](https://github.com/johannes-kaindl/kuro-gamification/issues) und im kanonischen Repository auf [Forgejo](https://git.jkaindl.de/jkaindl/kuro-gamification) willkommen. Entwickelt wird testgetrieben — `npm test` muss grün bleiben, und neue Regeln gehören in die Engines. Siehe [`CONTRIBUTING.md`](CONTRIBUTING.md) und [`AGENTS.md`](AGENTS.md); Beiträge werden unter dem [CLA](CLA.md) angenommen.

## Credits

- Design-Idee von Johannes Kaindl (`v6t2b9`), 2026-03 bis 2026-04
- Als Plugin kodifiziert 2026-04

## Lizenz

Code: **AGPL-3.0-or-later** — siehe [`LICENSE`](LICENSE).

Dokumentation: **CC BY-SA 4.0** — siehe [`LICENSE-DOCS`](LICENSE-DOCS).

Für AGPL-inkompatible Nutzung gibt es eine kommerzielle Lizenz-Option — siehe [`LICENSING.md`](LICENSING.md).

Copyright © 2026 Johannes Kaindl.
