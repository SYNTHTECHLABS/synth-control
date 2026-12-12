# SYNTH.UNIVERSE — Catalog (in SYNTH.CONTROL)

**SYNTH.CONTROL is the flagship and the foundation.** It is the launcher: it installs, starts, stops and removes all tools of the SYNTH.UNIVERSE — and ships the catalog with it. "SYNTH.UNIVERSE" is the project/brand name, **not a separate program and not a separate repo**.

The catalog is the single source at [`universe/catalog.json`](universe/catalog.json) (schema v2) and is read directly by the dashboard.

## How to use it

1. CONTROL runs on the **fixed port 4900** → browser `http://127.0.0.1:4900/` → paste the token.
2. Tab **🚀 Universe** → pick a tool → **Install** → **Start** → **Open**.
3. Each tool gets a port in the **49xx series** (base + position, freely definable in the **⚙️ Settings** tab, overridable per tool).
4. **Remove** deletes only the program — data/settings stay.

**Theme:** toggle **SYNTH-Architect** (original look) ⇄ **Jarvis**.

## The catalog (12 entries)

| Tool | Port* | Category | What it does | Status |
|---|---|---|---|---|
| 🛰️ **SYNTH.CONTROL** | **4900 fixed** | Control | Foundation/launcher: install/start/stop/remove, ports, theme | beta |
| 💾 **SYNTH.BACKUP** | 4910 | Operations | tar.gz backups, SHA256, safe restore without data loss | beta |
| ✨ **SYNTH.GEMINI GATEWAY** | 4911 | AI | Secure gateway to the Gemini CLI (read-only plan mode) | beta |
| 🧱 **SYNTH.APPBUILDER** | 4912 | AI | App scaffolds + APK build plans from templates (signing stays local) | beta |
| 🔗 **SYNTH.TASKER BRIDGE** | 4913 | Operations | Android/Tasker ↔ Universe: broadcasts, import folder | beta |
| ❤️‍🩹 **SYNTH.HEALTH** | 4914 | Operations | Watchdog across all services, alerts via Tasker | beta |
| 💬 **SYNTH.SUBTITLES** | 4915 | Media | Subtitles/translation → SRT/VTT | beta |
| 🎬 **SYNTH.MULTI-SHORT** | 4916 | Media | Plan multiple shorts from a single clip | beta |
| 🗣️ **SYNTH.VOICE PRO** | 4917 | AI | Text-to-speech with a job queue (no keys in the repo) | beta |
| 💳 **SYNTH.PAYPAL SYNC** | 4918 | Business | PayPal ↔ Shopify reconciliation (demo data, live confirm-gated) | beta · sensitive |
| ✉️ **SYNTH.MAILER** | 4919 | Business | Template-based bulk mail (dry-run; sending requires confirmation) | beta · sensitive |
| 🎨 **SYNTH.STUDIO** | 4920 | Media | Content production (assets/jobs/plans, demo content) | beta · sensitive |
| 🧩 **SYNTH.TASKER GEN** | 4921 | AI | Generate importable Tasker tasks via the Gemini CLI (review, confirm-save) | beta |
| 🤖 **SYNTH.CLAUDE BRIDGE** | 4922 | Operations | Two-way Tasker ↔ Claude Code link: broadcasts, inbox, ready-to-import Tasker profiles | beta |

*Port = default of the 49xx series (base 4910 + position). CONTROL always stays 4900.

**Not in the store:** GUARD (removed) and the pure concepts MESH and MOBILE DEVOPS (no runnable core).

## Installation (CLI)

```bash
bash install.sh        # installs SYNTH.CONTROL
synth-control start    # then browser: http://127.0.0.1:4900/
```
