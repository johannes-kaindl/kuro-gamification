# Security Policy

## Supported Versions

Security updates are provided for the most recently released version of Kuro Gamification. Older versions do not receive backported fixes — please update to the latest release.

## Reporting a Vulnerability

Please do **not** report security vulnerabilities through public issues.

Instead, report them privately by email to **code@jkaindl.de** (PGP-encrypted mail is welcome). You will receive a prompt acknowledgement, and we will keep you informed as the fix progresses.

## Data Handling / Scope

Kuro Gamification runs inside your vault. There is one exception to that, the optional chat:

- **No network access, except the optional chat.** The chat is off by default; while **Enable chat** is off, the plugin makes no network requests. There is no telemetry and no phone-home.
  - **Destination:** the OpenAI-compatible endpoint you configure yourself, or the endpoint chosen in the LLM Endpoint Manager plugin if that is installed (which may be a cloud service, for example the Claude API).
  - **Trigger:** opening the chat, the reload button and **Test connection** request the endpoint's model list; a question is sent only when you send it.
  - **Content of a question:** your question, the conversation so far, the voice text, your notes list, game state (level, XP, streak, freeze tokens, today's progress, open drops, last unlocked lore title) and, depending on **From today's note**, nothing, the checkbox lines and configured fields, or the whole note. An API key you entered is stored in Obsidian's keychain and sent only to the server it was entered for (same host, port and scheme), until you allow another address with **Use it here too**. Keys, tokens, passwords, `Bearer` headers and private-key blocks in your text are replaced by placeholders first.
- **Files outside the vault.** Importing a pack reads the one `.json` file you pick; exporting a pack saves a `.json` file as a download.
- **Koda Agent, if you have installed it,** can read your progress and the part of today's note that you share with Kuro, through two read-only tools. They exist only while **Enable chat** is on; the note extract follows the setting **From today's note**. What Koda reads goes to the model chosen in Koda.
- **Your data stays in your vault** (apart from what the chat sends, above). Gamification state lives in the plugin's `data.json`, saved chats (optional) as files in the folder you choose; export/import of the plugin data is a manual, user-initiated clipboard JSON operation.
- **LLM-assisted pack import is external to the plugin.** When you use the documented prompt to have an LLM generate a loot/lore `KuroPack`, that happens in *your* LLM of choice — the plugin only imports and validates the resulting JSON. Apart from the optional chat above, it never talks to a model.
- **Imported packs are validated, not executed.** A `KuroPack` is plain data (loot/lore/habit content) checked by `PackValidator`; it contains no code and is never evaluated.

If you have questions about the plugin's data handling beyond what is described here, the same private contact above applies.
