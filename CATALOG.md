# SYNTH.UNIVERSE — Catalog (in SYNTH.CONTROL)

**SYNTH.CONTROL is the flagship and the foundation.** It is the launcher: it installs, starts, stops and removes all tools of the SYNTH.UNIVERSE — and ships the catalog with it. "SYNTH.UNIVERSE" is the project/brand name, **not a separate program and not a separate repo**.

The catalog is the single source at [`universe/catalog.json`](universe/catalog.json) (schema v2) and is read directly by the dashboard.

## How to use it

1. CONTROL runs on the **fixed port 4900** → browser `http://127.0.0.1:4900/` → paste the token.
2. Tab **🚀 Universe** → pick a tool → **Install** (downloads the repository from GitHub and installs it — needs internet and `git`) → **Start** → **Open**.
3. Each tool gets a port in the **49xx series** (base + position, freely definable in the **⚙️ Settings** tab, overridable per tool).
4. **Remove** deletes only the program — data/settings stay.

**Theme:** toggle **SYNTH-Architect** (original look) ⇄ **Jarvis**.

## The catalog (9 entries)

| Tool | Port* | Category | What it does | Status |
|---|---|---|---|---|
| 🛰️ **SYNTH.CONTROL** | **4900 fixed** | Control | Foundation/launcher: install/start/stop/remove, ports, theme | alpha |
| 💾 **SYNTH.BACKUP** | 4910 | Operations | tar.gz backups, SHA256, safe restore without data loss | alpha |
| ✨ **SYNTH.GEMINI GATEWAY** | 4911 | AI | Secure gateway to the Gemini CLI (read-only plan mode) | alpha |
| 🧱 **SYNTH.APPBUILDER** | 4912 | AI | Store URL → installable, signed Android APK/AAB (Gradle + signing run locally) | alpha |
| 🔗 **SYNTH.TASKER BRIDGE** | 4913 | Operations | Android/Tasker ↔ Universe: broadcasts, import folder | alpha |
| ❤️‍🩹 **SYNTH.HEALTH** | 4914 | Operations | Watchdog across all services, alerts via Tasker | alpha |
| 💳 **SYNTH.PAYPAL SYNC** | 4918 | Business | Shopify tracking numbers → PayPal (demo mode; live push only after confirmation) | alpha · sensitive |
| 🧩 **SYNTH.TASKER GEN** | 4921 | AI | Generate importable Tasker tasks via the Gemini CLI (review, confirm-save) | alpha |
| 🤖 **SYNTH.CLAUDE BRIDGE** | 4922 | Operations | Two-way Tasker ↔ Claude Code link: broadcasts, inbox, ready-to-import Tasker profiles | alpha |

*Port = default of the 49xx series (base 4910 + position). CONTROL always stays 4900.

**Not in the store:** only tools that have a public repository are listed. Planned but not yet published: Subtitles, Multi-Short, Voice Pro, Mailer, Studio. GUARD was removed; MESH and MOBILE DEVOPS are concepts only.

## Installation (CLI)

```bash
bash install.sh        # installs SYNTH.CONTROL
synth-control start    # then browser: http://127.0.0.1:4900/
```
