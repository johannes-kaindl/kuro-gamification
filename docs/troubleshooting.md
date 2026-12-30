---
plugin: kuro-gamification
bereich: how-to
summary: "Each entry starts with what you see — the wording is the plugin's own English text — then the cause and what to do."
---

# Troubleshooting

Each entry starts with what you see — the wording is the plugin's own English text — then the cause and what to do. If yours is not here, see [Getting help](#getting-help).

## Kuro Gamification does not start

> Kuro Gamification has not started, because its settings file cannot be read (…).

**Cause:** the plugin's `data.json` is damaged, only half synced or held by another program. Until it can be read, the sidebar, the settings page and Kuro's other commands are missing, and a ```` ```kuro-status ```` block shows as plain code. The file stays as it is. If you closed the notice, **Kuro Gamification: Check settings file** in the command palette shows it again.

**Fix:** if a sync is still running or another program is using the file, let it finish. Otherwise restore the file from a backup or from the version history of Obsidian Sync. Kuro then starts by itself. The same file holds your habits, redeemed drops, unlocked lore, manual XP adjustments and Kuro's notes, so try this first.

If there is no good version, press **Start over with default settings** in the notice. All of the above is then gone, and your synced devices get the new settings too. What Kuro counts from your notes stays. The damaged file stays in the plugin folder as `data-unreadable-….json`. It can contain passwords or tokens, so delete it when you no longer need it.

> Kuro Gamification: The damaged settings file could not be renamed, so nothing was changed (…).

**Fix:** check whether the file is write-protected or in use by another program, then run **Kuro Gamification: Check settings file** and try again.

## The sidebar says "Let's get you set up" / "No data yet"

> Let's get you set up

> No data yet — please recompute the status.

> >_ Kuro: no data yet — tick a checkbox in today's daily note.

**Cause:** the plugin has not read any daily note yet. Usually the daily notes folder is not set (it stays empty when Obsidian's core *Daily notes* plugin is not configured), or no XP source is switched on, or nothing has been ticked yet.

**Fix:**

1. **Settings → Kuro Gamification → Storage**: set **Daily notes folder** to where your notes live, and make sure the **Date format** fields match how your daily and weekly notes are named (default `YYYY-MM-DD` and `YYYY-[W]WW`; a name that does not match the format is not read).
2. **⚡ XP sources**: make sure at least one source is on (checkboxes are on by default).
3. Tick a checkbox in today's daily note, then press **Recompute** in the sidebar (or run the command **Recompute status**).

## Ticking a checkbox does not change the XP

**Cause:** the plugin watches saves of your daily and weekly notes (about one second after the change). The checkbox has to be a task in the note that matches today's date, inside the daily notes folder.

**Fix:** save the note, wait a second, or run **Recompute status**. If it still stays at 0, re-check the folder and date format above — a note whose name does not match the date format is not recognised as today's.

## The Redeem loot button is missing

**Cause:** you get one loot drop per level above 1 — nothing is offered at Level 1 (below 200 XP by default), and after you redeemed a level's drop there is nothing left until the next level. Loot can also be switched off.

**Fix:** keep earning XP; check **Settings → 📊 Levels & loot** that loot is enabled. The options shown stay the same until you pick one — there is deliberately no re-roll.

## "No lore fragment available for the current level."

> No lore fragment available for the current level.

**Cause:** the active lore pack has no text for this level, or lore is off.

**Fix:** **Settings → 📜 Lore** to switch it on, or **📚 Packs** to activate a pack that covers all levels. The import dialog warns about this beforehand: "No lore for level(s) … — those levels will show nothing."

## A pack will not import

> This pack has problems — nothing was imported:

**Cause:** the pack file is not valid or lacks something. The dialog lists each problem with its position, for example:

| Message | Meaning |
|---|---|
| That is not valid JSON: … | The text is not JSON — a stray comma or an unclosed bracket. |
| Missing "kuroPack" version number. | The file has no `kuroPack` field. |
| The pack has none of "loot", "lore", or "habits". | There is nothing to import. |
| Unknown loot tier "…". Allowed: … | A loot tier name is misspelled. |
| Loot item … needs string "name" and "cat". | A loot entry lacks a name or category. |
| Lore fragment … needs numeric "level" and string "title" + "text". | A lore entry lacks one of the three. |
| Duplicate lore for level … | Two fragments claim the same level. |

**Fix:** correct what the dialog names and import again; **Import anyway** appears only for warnings that do not block. Your XP and progress are never touched by an import. See [Customization](customization.en.md) for the pack format.

## A code block shows "invalid config"

> ⚠️ Kuro code block: invalid config (…)

**Cause:** the options inside a ```` ```kuro-status ```` block are not valid.

**Fix:** correct the line the message names, or delete the block and insert a fresh one with the command **Insert status code block**.

## "Kuro: save failed — see the console."

> Kuro: save failed — see the console.

> Kuro Gamification: The settings could not be saved (…). Your latest change is lost when Obsidian closes. Check the free disk space and whether the file is write-protected.

**Cause:** writing the plugin's `data.json` failed (disk full, a write-protected file, a sync client holding the file).

**Fix:** free space or pause the sync client, then trigger any change; open the developer console (<kbd>Cmd/Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>I</kbd>) for the exact error. Use **Settings → 🛠 Advanced → Export** to keep a copy of your data first.

## The companion chat cannot reach its endpoint

> No endpoint reachable. Check the endpoint list in the settings — the test button says which one answers.

> Could not reach the endpoint — server down, wrong address, or network/VPN not connected.

> No answer from the model for {seconds} s — it may still be loading or is stuck. Try again.

**Cause:** the chat is optional and off by default. When it is on, none of the addresses in its endpoint list answered, or the server sent nothing for too long. The chat waits up to 10 minutes for the first data (a model that is still loading) and ends an answer after 2 minutes without data. These times are fixed; there is no setting for them.

**Fix:** start your local model server and load a model, then check the endpoint list under **Settings → Connection** (the **Test connection** button shows what the server answers). With the LLM Endpoint Manager installed, the endpoints come from there instead. The error line also names the reason the manager or the list gave; for an HTTP error from the server it names the server's own reason, and for a network error it adds the technical message in brackets (keys and tokens masked, cut to one line).

If the row of an endpoint says **Key belongs to another server**, its address now points to another server than the one the key was entered for, and requests go out without it. Choose **Use it here too** or enter the key for the new server. **Key missing on this device** means that the key is not stored here (keys do not sync): enter it in that row.

## "The answer was cut off at the token limit"

> The answer was cut off before the first word — thinking used up the token limit.

> The answer was cut off at the token limit.

**Cause:** the model hit the token budget while answering (the second line, shown under the answer that came), or used it all for thinking before the first word (the first line).

**Fix:** under **Settings → Connection → Request** set **Thinking level** to *off* or *low*, or raise **Token budget (max_tokens)**.

## Getting help

Open an issue at <https://github.com/johannes-kaindl/kuro-gamification/issues>. Say which Obsidian version and platform you use, what you did, and the exact text of any message.
