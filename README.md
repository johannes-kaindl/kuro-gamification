# Kuro Gamification

> 🇬🇧 English · [🇩🇪 Deutsch](https://github.com/johannes-kaindl/kuro-gamification/blob/main/README.de.md)

**Neurodivergence-friendly gamification for Obsidian — XP, levels, streaks with freeze tokens, deterministic loot drops, and optional lore, with everything that could escalate off by default.**

[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](https://github.com/johannes-kaindl/kuro-gamification/blob/main/LICENSE) [![Docs: CC BY-SA 4.0](https://img.shields.io/badge/docs-CC%20BY--SA%204.0-lightgrey.svg)](https://github.com/johannes-kaindl/kuro-gamification/blob/main/LICENSE-DOCS) [![Release](https://img.shields.io/github/v/release/johannes-kaindl/kuro-gamification?label=release)](https://github.com/johannes-kaindl/kuro-gamification/releases) ![Platform](https://img.shields.io/badge/platform-Obsidian%20%E2%89%A5%201.16.2-7c3aed)

Your daily notes already record what you did — this plugin reads them and turns that into XP, levels and a streak that survives a missed day. It runs inside your vault: no account, no server, no network access apart from an optional chat that is off by default, and nothing that nags you unless you switch it on yourself.

![Kuro Gamification](https://raw.githubusercontent.com/johannes-kaindl/kuro-gamification/main/docs/images/hero.svg)

<img src="https://raw.githubusercontent.com/johannes-kaindl/kuro-gamification/main/docs/images/hero-clip.webp" width="800" alt="A daily note beside the Kuro panel: a second task gets ticked, then the panel shows the new XP, level 3 instead of 2 and a loot drop awaiting selection">

<sub>Tick a task in your daily note: the Kuro panel counts the XP, moves you up a level and offers a loot drop.</sub>

## Features

- **XP from your daily notes** — 2 XP per ticked checkbox + completion bonuses (50/75/90 %)
- **User-defined habits** — frontmatter toggles `qigong: true` etc., XP per habit configurable
- **Weekly review/planning bonus** — 50/30 XP on `review_done` / `planning_done` frontmatter
- **Streaks with freeze tokens** — 2 free skip-days per month (configurable). Streak-bonus tiers at 3/7/14/30 days
- **10-level progression** — `SIGNAL LOST` → `K U R O`, all titles + thresholds editable in Settings
- **Deterministic loot drops** — 1 drop per level above 1, 5 tiers (Common → Mythic), 50+ default rewards. Custom pool supported
- **Lore reveal** — 10 narrative fragments, one per level. Ships with calm plain-language lore by default; ready-made **gothic-cyberpunk** and **cozy** packs are in the repo's `packs/` folder, or import your own
- **Sidebar status widget** + **status code-block** (`` ```kuro-status `` embed in any note)
- **"Adjust XP manually…"** — command for offline activities, gifts, mistakes
- **Export / import / reset** — full data portability via JSON, plus loot/lore **pack** import/export
- **Bilingual** — English and German; follows your Obsidian UI language on first launch

<img src="https://raw.githubusercontent.com/johannes-kaindl/kuro-gamification/main/docs/images/hero.png" width="600" alt="Kuro sidebar panel next to a note">

<sub>The sidebar panel next to an ordinary note — level, total XP, progress, streak with freeze tokens, and today's score, all computed from your daily notes.</sub>

<img src="https://raw.githubusercontent.com/johannes-kaindl/kuro-gamification/main/docs/images/loot-redeem.png" width="560" alt="Redeem loot dialog with three options">

<sub>Redeeming a loot drop: three deterministic options, one pick.</sub>

## Why this exists

Most gamification plugins for note apps are built for neurotypical brains: hard streaks that punish you for missing one day, exponential XP curves that reward consistency over actual life, push notifications that nag you. This one was built for ADHD and autism:

- **Freeze tokens absorb gaps.** A missed day doesn't break your streak.
- **Linear-quadratic XP curve.** No exponential spike that gates progress behind weekend marathons.
- **Transparent calculation.** Optional verbose breakdown shows exactly *why* each XP came from.
- **Every escalating feature off-by-default.** No toast spam, no audio. The status-bar item ("Lvl X · N XP") is passive and on by default; turn it off in the settings.
- **Pause individual features.** XP from checkboxes? Off. Streaks? Off. Lore? Off. All independently.
- **Deterministic loot.** Reloading does not change the options: they stay the same until you redeem one or reach the next level. No "reload for better picks" pattern.

## Requirements

- **Obsidian ≥ 1.16.2**, desktop or mobile (`isDesktopOnly: false`).
- No external services or accounts — all XP/streak/loot/lore logic runs locally against your vault's daily notes. The only network access is the optional [chat](#companion-chat-optional-off-by-default), off by default.
- Outside your vault: importing a pack reads the one `.json` file you pick, and exporting a pack saves a `.json` file as a download.
- No runtime dependencies.

## Install

### Community Plugins

Search for **Kuro Gamification** in **Settings → Community plugins → Browse**, then click **Install** and **Enable**.

### Manual

1. Download `main.js`, `manifest.json`, `styles.css` from the [latest release](https://github.com/johannes-kaindl/kuro-gamification/releases) and copy them into `<vault>/.obsidian/plugins/kuro-gamification/`
2. Settings → Community plugins → Reload plugins
3. Settings → Community plugins → Kuro Gamification → enable

### From source

```bash
git clone https://git.jkaindl.de/jkaindl/kuro-gamification
cd kuro-gamification && npm install && npm run build
# main.js manifest.json styles.css → <vault>/.obsidian/plugins/kuro-gamification/
```

Optionally install the CRT/phosphor aesthetic CSS snippet afterwards — see [Aesthetic CSS](#aesthetic-css) below.

## Usage

### Quick start (3 clicks)

1. Open the **Kuro Status** sidebar via the ribbon icon (terminal) or the command palette → "Open status"
2. Tick a checkbox in your daily note → sidebar refreshes within ~1 second
3. Once you reach Level 2 (200 XP), click the **🎲 Redeem loot** button to redeem your first reward

### Ongoing use

- Ticked checkboxes in your daily note earn XP automatically as you save — no manual logging.
- Add your own habits (frontmatter toggles like `qigong: true`) in Settings → Habits, each with its own XP value.
- Set `review_done: true` / `planning_done: true` in a weekly note's frontmatter for the weekly review/planning bonus.
- Embed a `kuro-status` code block (see [Status code block](#status-code-block) below) in any note for a live status view without opening the sidebar.
- Missed a day? A freeze token absorbs it automatically — no action needed, no streak lost.
- Use the **"Adjust XP manually…"** command for offline activities, corrections, or gifts.

## Command line

The plugin adds commands to Obsidian's command line interface (it has to be switched on in Obsidian's general settings). The commands need Obsidian 1.12.2 or newer (this plugin needs 1.16.2 anyway), work against the running desktop app and answer in English. In a vault that is not the default vault, only `vault=<name>` **in front of** the command reaches them; without it the CLI answers `Error: Command … not found`. The exit code of the CLI is 0 even for errors and stderr stays empty; add `format=json` and read `ok`, or run the command through `obsidian-shell run`, which turns a failed answer into exit code 20.

| Command | Parameters | What it does |
|---|---|---|
| `kuro-gamification:status` | | Lists the commands and the last computed status (level, XP, streak, freeze tokens, today's tasks, open loot drops), the feature switches and the active packs |
| `kuro-gamification:sources` | | Says which TaskNotes XP sources count and why the others do not |
| `kuro-gamification:packs` | `limit=<n>` (1 to 500, default 50), `names` | Lists the installed packs by id, with their sections and what they are active for; `names` adds the pack names |
| `kuro-gamification:lore` | `level=<n>` (up to the current level) | Shows the lore fragment of the current level or of an earlier one |
| `kuro-gamification:recompute` | `dry-run` | Recomputes XP, level and streak, like the refresh button |
| `kuro-gamification:activate-pack` | `id=<pack-id>`, `dry-run` | Activates an installed lore or loot pack |

Every command takes `format=json`. `recompute` and `activate-pack` write the plugin data only, never a note, and show what would change with `dry-run`; all others only read. No answer carries note text, memo entries, an endpoint address or a key. The figures are those of the last computation (`computed_at` in the status).

```text
$ obsidian vault=<vault> kuro-gamification:sources
2 of 4 TaskNotes XP sources count: tasks, frontmatterPomodoro.
tasks: ok (counting), rate 5, count 1
work: off (no-history-rate-zero)
break: off (no-history-rate-zero)
frontmatterPomodoro: ok (counting-daily), key pomodoros, threshold 4, rate 10

$ obsidian vault=<vault> kuro-gamification:packs names
2 packs are installed; active lore: Invented Harbour, active loot: factory.
pack-harbour Invented Harbour: lore (active for lore)
pack-meadow Invented Meadow: loot

$ obsidian vault=<vault> kuro-gamification:lore level=1
Lore fragment of level 1: INVENTED PIER
A pier made up for the proof.
```

A level that is not reached yet stays closed (answer shortened):

```text
$ obsidian vault=<vault> kuro-gamification:lore level=9 format=json
{"ok":false,"error":{"code":"refused","message":"level 9 is not reached yet (current level 3)","hint":"A fragment is shown from the level that unlocks it."}, …}
```

`lore` is also refused while **Lore reveal enabled** is off or before the status has been computed, and answers `not-found` for a level without a fragment.

## Configuration

<a href="https://raw.githubusercontent.com/johannes-kaindl/kuro-gamification/main/docs/images/settings.png"><img src="https://raw.githubusercontent.com/johannes-kaindl/kuro-gamification/main/docs/images/thumbs/settings.png" width="380" alt="Kuro settings tab on one page: a jump menu at the top, then XP sources, Streaks, Lore &amp; loot, Kuro chat, Storage, Appearance with the Settings layout row, Connection and Advanced"></a>

<sub>Click the preview for the full settings tab: one page with a jump menu to its eight sections.</sub>


| Section | What it controls |
|---|---|
| ⚡ XP sources | XP per checkbox, completion bonuses, pomodoro key/threshold/bonus; XP for completed tasks, work sessions and breaks, how a task is recognised, source panel; your own habits; weekly review/planning keys + XP |
| 🔥 Streaks | Streak tracking, day-qualification threshold, monthly freeze tokens, working weekdays, day-off property |
| 📜 Lore & loot | Lore reveal and loot drops, options per drop; packs: import, per-unit export/copy/reset to factory |
| 💬 Kuro chat | Chat on/off, what Kuro sees of your daily note, custom voice, input position, Enter behaviour, links; notes |
| 📁 Storage | Daily/weekly folders and date formats; folder and number of past chats |
| 🎮 Appearance | Reduce animations, status-bar item, action notices, verbose breakdown, sidebar, settings layout |
| 🔌 Connection | Chat endpoints and the request settings |
| 🛠 Advanced | Version and docs, welcome note, log level, export/import/reset of the whole state (incl. XP) |

### Tasks and pomodoro sessions (optional)

Kuro can award XP for tasks you complete and for pomodoro sessions you finish — **including breaks**, which is deliberate: they are the counterweight to hyperfocus, so they are worth points too. All three rates start at 0, so nothing counts until you decide it should.

**You tell Kuro what a task is.** Four settings decide it: the frontmatter field that marks a note as a task, the value it holds, the field carrying the status, and which status values mean "done" (comma-separated, because "done" may have more than one value in your vault). The defaults match TaskNotes' own defaults, but they are yours to change — if your vault uses `type: 💪 Task` with `status: 6_done_✅`, put that in.

If [TaskNotes](https://github.com/callumalpass/tasknotes) is installed and configured differently, Kuro offers to adopt its configuration with one click. Pomodoro sessions are read from TaskNotes directly when it keeps its history in its own storage. If it writes them into the daily note instead, the daily-note pomodoro bonus counts them and the source panel says so.

**The source panel tells you whether any of it works.** It sits in the same section, always visible, and shows one line per source: counting (with the rate), readable but sitting at rate 0, nothing found yet, or unable to count at all — with the reason. It is there because a bonus that silently never fires is worse than one that is switched off.

### Status code block

Embed your status anywhere:

````markdown
```kuro-status
mode: full          # full | compact | minimal
loot: show          # show | hide
lore: show          # show | hide
breakdown: hide     # show | hide
```
````

<img src="https://raw.githubusercontent.com/johannes-kaindl/kuro-gamification/main/docs/images/status-block.png" width="600" alt="kuro-status code block rendered in a note">

<sub>The `kuro-status` code block rendered inside a note.</sub>

### Recommended habits (example for an ADHD-friendly daily)

In your daily note frontmatter:

```yaml
qigong: true
peloton: false
draussen: true
haushalt: false
pomodoros: 4
```

Then in Settings → Habits, add e.g.:
- `qigong` → `🧘 Qi Gong` → 10 XP
- `peloton` → `🚴 Peloton` → 15 XP
- `draussen` → `🌳 Draußen` → 10 XP
- `haushalt` → `🏠 Haushalt` → 10 XP

Pomodoros bonus is automatic when `pomodoros >= threshold` (default ≥ 4 → +10 XP). The `pomodoros` field also accepts the session array [TaskNotes](https://github.com/callumalpass/tasknotes) writes when its `pomodoroStorageLocation` is set to `"daily-notes"` — Kuro counts only completed work sessions from that array, ignoring breaks and interrupted sessions.

### Aesthetic CSS

This plugin works without external styling — it ships with sane structural CSS. For the full **gothic-cyberpunk CRT terminal aesthetic** (phosphor green, scanlines, flicker), see [Aesthetic CSS](https://github.com/johannes-kaindl/kuro-gamification/blob/main/docs/aesthetic-css.en.md) · ([DE](https://github.com/johannes-kaindl/kuro-gamification/blob/main/docs/aesthetic-css.de.md)) for the CSS and install instructions (it's kept as a doc, not a tracked `.css` file, so it isn't bundled and never shows up in CSS linting of the plugin's own source).

The snippet styles `pre.kuro-status`, `pre.kuro-loot`, and the `[!kuro]`, `[!levelup]`, `[!spoiler]`, `[!streak]` callouts. It has no hard dependency on the Kuro theme (works under any theme that respects CSS custom properties).

### Companion chat (optional, off by default)

<img src="https://raw.githubusercontent.com/johannes-kaindl/kuro-gamification/main/docs/images/chat.png" width="600" alt="Companion chat in the Kuro sidebar">

<sub>The companion chat in the sidebar: the context disclosure showing exactly what gets sent on top, the model row with New, past chats and reload under the input.</sub>

Kuro can talk to you: ask what to start with, say you're stuck, or think out loud about the day. It is **off by default** — while `Enable chat` is off, the plugin makes no network connection at all and the sidebar looks exactly as before.

The chat talks to an **OpenAI-compatible endpoint you configure yourself**. There is no preset provider and no cloud default; it is meant for a local server such as [LM Studio](https://lmstudio.ai) (`http://localhost:1234`) or [Ollama](https://ollama.com) (`http://localhost:11434`).

If you have the **LLM Endpoint Manager** plugin installed, the chat takes its endpoints and model from there instead, and the settings show the manager's endpoint choice in place of the list. An endpoint of the manager that uses the **Claude API** works too; no extra setting is needed. If your version of the manager has model profiles, the values of the model's profile apply unless you set your own under **Settings → Connection → Request**.

**Using the chat.** The input is a multi-line field: <kbd>Enter</kbd> sends, <kbd>Shift</kbd>+<kbd>Enter</kbd> starts a new line, <kbd>Esc</kbd> stops a running answer. Two settings under **Settings → 💬 Kuro chat** change this: **Enter sends** (off: <kbd>Enter</kbd> starts a new line and <kbd>Shift</kbd>+<kbd>Enter</kbd> sends) and **Input position** (bottom or top; applies the next time the panel is opened). **New** sits at the top right (an icon; it is locked while the conversation is empty or an answer is running). Under the input, one line carries **Past chats** (see below), the **model row** and, on a phone with the keyboard open, it moves next to the input to leave room for the answer. The model row shows which model the chat uses and switches it: the models of the active endpoint, *Automatic* (the endpoint's default model), a reload button and, with the LLM Endpoint Manager, *Other endpoint …*, which opens the manager's settings; hover the dropdown for the full model name. The row is locked while an answer is running. Every question and answer has a copy button, and a failed answer can be sent again. Each question carries the name *You* and each answer *Kuro*. On a phone, New, Past chats and Reload are 44 × 44 px touch targets. Links in answers are checked: links that could run a script or open a file never work, and `obsidian://` links stay off until you allow them with the switch *Allow obsidian:// links* under **Settings → 💬 Kuro chat**. Images from your vault are shown as text in the chat.

**Thinking.** For models whose thinking can be set, the model row has a **thinking level** dropdown (off by default), and the command *Toggle thinking* switches it on and off while the Chat tab is open. When the model sends its thoughts, they appear in a collapsible block above the answer: open while they stream, closed afterwards, shown as plain text, with a copy button. Thoughts are never sent back to the model with your next question. If past chats are switched on (below), the saved file and the exported note contain the thoughts too.

**Past chats (on by default, 50 chats).** Under **Settings → Past chats** you set a folder in your vault and how many chats to keep; *0* turns it off, and a conversation is then gone when you close Obsidian. With a number above 0, each finished round is saved as one `.json` file per conversation in that folder, **New** saves and clears without asking (with *0* it asks first, because nothing is saved), and the history button left of Send opens the list: load a conversation, save it as a note, or delete it for good. The commands *Start new chat* and *Open past chats…* work while the Chat tab is open. The files contain your questions and Kuro's answers as plain text, so they sync and back up with your vault.

An API key you enter for a local endpoint is stored in **Obsidian's keychain**, not in the plugin's `data.json`. A key belongs to the server it was entered for: if you change the address of the entry to another server (another host or port, or `http` instead of `https`), the key is not sent there until you choose **Use it here too** in that row or enter a new one. Before a question is sent, keys, tokens, passwords, `Bearer` headers and private-key blocks in your text are replaced by placeholders; the answer shows your original again. The chat waits up to 10 minutes for the first data (a model that is still loading), then up to 2 minutes of silence. Pictures, executable code blocks and HTML in an answer are shown as plain text, not rendered.

**What is sent, and when.** While the chat is on, opening it asks your endpoint for its model list (as do the reload button and **Test connection**); that request carries the API key, if you entered one, and nothing from your notes. Nothing else is sent until you ask a question. With each question go the conversation so far, the voice text (see **Voice**) and:

| Always | Depending on `From today's note` |
|---|---|
| Level, XP, streak, freeze tokens, today's progress, open drops, last unlocked lore title | `Nothing` — no note content at all · `Tasks and habits` (default) — the checkbox lines, your configured habit fields and the number fields you list under `Number fields in the note header` (e.g. `tasks: 10`; the value also counts as completed tasks for XP) · `The whole note` |
| Your notes list (see below) | |

The default deliberately leaves journal prose out of it. Settings → 💬 Kuro chat shows a **live preview of exactly what would be sent** from today's note, and the chat tab has the same preview behind a disclosure triangle — both render through the same function that builds the prompt, so the preview cannot drift from reality.

**With Koda.** If the plugin [Koda Agent](https://github.com/johannes-kaindl/koda-agent) is installed as well, two things are added; without it nothing changes. A button **Continue in Koda** puts your questions and Kuro's answers into Koda's input field; nothing is sent until you send it there. And while `Enable chat` is on, Koda can use two read-only tools: `kuro_status` (level, XP, streak, today's progress) and `kuro_today` (the same extract of today's note as in the preview above). What Koda reads this way goes to the model you chose **in Koda**, not to Kuro's endpoint. With `From today's note` set to `Nothing` the second tool is gone, and Koda's own settings switch each tool off.

**Notes (📌).** Kuro has no memory of past conversations by design — past chats are files you can open again (with **Chats to keep** at *0* the history is not saved and is gone when Obsidian closes), and even a saved chat only reaches the model again if you load it yourself and keep writing. What does persist is a short list of sentences you ask it to remember: *"Don't remind me about streaks unprompted."* Add them by writing `remember: …` in the chat, or directly in Settings → 📌 Notes, where you can edit and delete them at any time. The list holds 20 entries; when it's full the add button is disabled rather than silently dropping the oldest one.

**Voice.** The tone comes from the active lore pack (`persona` field) — the Cozy pack speaks warmly, the Gothic pack darkly — or from your own text in the settings, which overrides it. Kuro is instructed not to comment on your numbers unless you ask, and not to act as a therapist.

## How it works

The plugin watches `vault.modify` events (800 ms debounced) on your daily/weekly notes. On each trigger it re-reads the relevant notes' checkboxes and frontmatter, and pure-function engines compute the result from scratch — XP totals, level, streak state, and (once a new level is reached) a deterministic loot drop:

- **`XpEngine`** sums XP from ticked checkboxes, completion-percentage bonuses, configured habits, and the weekly review/planning bonus, then derives the level from the linear-quadratic curve.
- **`StreakEngine`** replays your daily notes forward from the first qualifying day: the running day is neutral, a freeze token bridges each gap once, days off are neutral, and streak-tier bonuses (3/7/14/30 days) are credited per day and kept when a streak ends.
- **`LootEngine`** picks a deterministic reward per level-up above 1 (seeded by level + save count, so a drop doesn't change on reload) from a 5-tier pool that's user-replaceable via **packs**.
- **`LoreEngine`** reveals the narrative fragment tied to the new level, from whichever lore pack is active.

The code lives in the shared library [obsidian-kit](https://github.com/johannes-kaindl/obsidian-kit) (`src/apps/kuro-gamification/`) and is vendored into this repository. The engines carry no Obsidian imports, so they run in plain Node under vitest there — the UI layer (sidebar, status code-block, modals, settings tab) is a thin layer over these pure computations and the Obsidian API. Data is persisted to `data.json` via Obsidian's plugin data API; export/import/reset in Settings → Advanced operate on that same JSON. Module layout and the architectural rules behind it are documented in [`AGENTS.md`](https://github.com/johannes-kaindl/kuro-gamification/blob/main/AGENTS.md).

## Documentation

- [Documentation index](https://github.com/johannes-kaindl/kuro-gamification/blob/main/docs/README.md) — the guides, organised after Diátaxis.
- [Getting started](https://github.com/johannes-kaindl/kuro-gamification/blob/main/docs/getting-started.en.md) · ([DE](https://github.com/johannes-kaindl/kuro-gamification/blob/main/docs/getting-started.de.md))
- [Troubleshooting](https://github.com/johannes-kaindl/kuro-gamification/blob/main/docs/troubleshooting.md) — the exact message you see, what it means, what to do.
- [Manual](https://github.com/johannes-kaindl/kuro-gamification/blob/main/docs/manual.en.md) · ([DE](https://github.com/johannes-kaindl/kuro-gamification/blob/main/docs/manual.de.md))
- [Customization — loot/lore packs & LLM prompts](https://github.com/johannes-kaindl/kuro-gamification/blob/main/docs/customization.en.md) · ([DE](https://github.com/johannes-kaindl/kuro-gamification/blob/main/docs/customization.de.md))
- [Aesthetic CSS](https://github.com/johannes-kaindl/kuro-gamification/blob/main/docs/aesthetic-css.en.md) · ([DE](https://github.com/johannes-kaindl/kuro-gamification/blob/main/docs/aesthetic-css.de.md))
- [Design Philosophy](https://github.com/johannes-kaindl/kuro-gamification/blob/main/docs/philosophy.en.md) · ([DE](https://github.com/johannes-kaindl/kuro-gamification/blob/main/docs/philosophy.de.md))

## Contributing

Issues and pull requests are welcome on [GitHub](https://github.com/johannes-kaindl/kuro-gamification/issues) and on the canonical repository on [Forgejo](https://git.jkaindl.de/jkaindl/kuro-gamification). Development is test-driven — `npm test` must stay green, and the engines are the place where new rules belong. See [`CONTRIBUTING.md`](https://github.com/johannes-kaindl/kuro-gamification/blob/main/CONTRIBUTING.md) and [`AGENTS.md`](https://github.com/johannes-kaindl/kuro-gamification/blob/main/AGENTS.md); contributions are accepted under the [CLA](https://github.com/johannes-kaindl/kuro-gamification/blob/main/CLA.md).

## Credits

- Design seed by Johannes Kaindl (`v6t2b9`), 2026-03 to 2026-04
- Codified into a plugin in 2026-04

## License

Code: **AGPL-3.0-or-later** — see [`LICENSE`](https://github.com/johannes-kaindl/kuro-gamification/blob/main/LICENSE).

Documentation: **CC BY-SA 4.0** — see [`LICENSE-DOCS`](https://github.com/johannes-kaindl/kuro-gamification/blob/main/LICENSE-DOCS).

A commercial license is available for uses incompatible with the AGPL — see [`LICENSING.md`](https://github.com/johannes-kaindl/kuro-gamification/blob/main/LICENSING.md).

Copyright © 2026 Johannes Kaindl.
