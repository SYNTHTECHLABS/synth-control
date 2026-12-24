<p align="left"><a href="https://synthtechlabs.github.io/"><img src="docs/logo.png" width="84" alt="SYNTH Tech Labs"></a></p>

# SYNTH.CONTROL

**Project page:** [synthtechlabs.github.io/projects/control](https://synthtechlabs.github.io/projects/control/) · **All SYNTH.UNIVERSE tools:** [synthtechlabs.github.io](https://synthtechlabs.github.io/) · **Help:** [support](https://synthtechlabs.github.io/support/)

**Android Control Center** — manage your local Termux services, background processes and automations from a central dashboard, right on your smartphone. From here you also install and control the other SYNTH tools.

> Part of **SYNTH.UNIVERSE** · *Build your own mobile infrastructure.*
> Tested: install, setup and one-tap tool install were tested end-to-end in an isolated sandbox on a Galaxy Fold 7 (Termux, Node 24). Not yet field-tested on other devices; more screenshots to follow.

<p align="center">
  <img src="web/assets/logo.jpg" alt="SYNTH Logo" width="120">
</p>

**Dashboard — two themes via toggle:**

| SYNTH-Architect | Jarvis |
|:---:|:---:|
| ![Architect theme](docs/screenshot-architekt.jpg) | ![Jarvis theme](docs/screenshot-jarvis.jpg) |

## What it does

- Register local services and **start / stop / restart** them — through a clear web interface.
- **Universe launcher:** install, start, stop and remove other SYNTH tools with a click.
- **Live status** per service: running / stopped / *foreign process on the port*.
- **Two themes** via toggle: the original *SYNTH-Architect* or *Jarvis*.
- Pure **Node, no dependencies** — no `npm install`, runs instantly in Termux.

## Security at a glance

- Binds only to `127.0.0.1` (your device only, nothing leaves it).
- Services are started as an **argv list** (`spawn`, **no shell**) — no arbitrary shell command from the browser.
- Mutating actions require an **access token** (generated during setup); browser requests from a foreign origin are rejected.
- Stop uses the **recorded PID** (targeted), never a global `pkill`.
- A foreign process on the same port is detected and **not** adopted as one of your services.

Details: [SECURITY.md](SECURITY.md).

---

## Installation on Android (step by step)

Aimed at beginners — no root, no cloud, no cost.

### 1. Install Termux

Install **Termux** from [F-Droid](https://f-droid.org/packages/com.termux/) or [GitHub Releases](https://github.com/termux/termux-app/releases) (not from the Play Store — the version there is outdated).

### 2. Set up the base packages

Open Termux and enter:

```bash
pkg update && pkg upgrade -y
pkg install -y nodejs git
```

Check that Node ≥ 18 is present:

```bash
node -v
```

### 3. Get SYNTH.CONTROL

```bash
git clone https://github.com/SYNTHTECHLABS/synth-control.git
cd synth-control
```

> The repo is **public**, so the clone works without a login.

### 4. Install and start

```bash
bash install.sh
synth-control start
```

### 5. Open the dashboard

In the browser on the device:

```
http://127.0.0.1:4900/
```

On first run the **setup wizard** walks you through the port + optional demo services and shows your **token**. Do not edit anything by hand.

**First-time setup, step by step** (defaults are fine):

1. Keep port **4900**, leave the demo services ticked (two harmless sample services you can start/stop), leave the search folders empty, enter your name for the start animation if you like, tap **Finish setup**.

   ![Setup form](docs/setup-1-port.jpg)

2. Your **access token** is shown once and is already stored in this browser. Copy it somewhere safe — it protects start/stop/install actions. Then tap **Go to dashboard**.

   ![Setup complete](docs/setup-2-token.jpg)

> **Galaxy Fold tip:** The dashboard is optimized for foldable displays and adapts to the unfolded screen.

---

## Usage

- **Dashboard** `http://127.0.0.1:4900/` — view and control services and Universe tools.
- **CLI** (emergency access, in case the web interface is down):
  ```bash
  synth-control start|stop|restart|status|doctor|logs
  ```

## Install more tools (Universe launcher)

In the dashboard under **Universe** you see the catalog ([CATALOG.md](CATALOG.md)). Each tool offers *Install / Start / Stop / Remove*. **Install** downloads the tool's public repository from GitHub (`git clone --depth 1`, no shell, no login) into `~/.local/share/synth/sources/` and runs its `install.sh`. This needs internet and `git` (`pkg install git`). If the download fails, the dashboard shows the exact command to run by hand. CONTROL has the fixed port **4900**; all installable tools run in the **49xx series** (4910 +), which you can freely adjust in the **Settings** area. Ports of tools that are planned but not yet published stay reserved, so you will see gaps in the series (e.g. 4914 → 4918).

## Update / uninstall

```bash
bash update.sh              # backs up code, replaces only the program, rolls back on error
bash uninstall.sh           # removes the program, keeps user data
bash uninstall.sh --purge   # also removes config/registry
```

User data lives separately from the program:
`~/.config/synth/control/` (config) and `~/.local/share/synth/control/` (registry, logs, PIDs).

## Limits (honestly)

- Autostart via Termux:Boot is **opt-in** and not part of the installer (mind Android Doze/process limits).
- A port change in the wizard only takes effect after `synth-control restart`.
- "Service running" = the service's own PID is alive or the port responds; this is no proof that the service is functionally correct.

## Tests

```bash
bash tests/smoke.sh    # isolated environment: setup→token→start→status→stop
```

<!-- credits -->
## Credits

SYNTH.CONTROL builds on the work of these projects. Thank you!

- [Termux](https://termux.dev/) — Termux contributors
- [Node.js](https://nodejs.org/) — OpenJS Foundation

All credits: [synthtechlabs.github.io/credits/](https://synthtechlabs.github.io/credits/). Names and logos belong to their owners; this project is independent and not affiliated with them.
<!-- /credits -->

## License

[Apache-2.0](LICENSE) — free to use, modify and redistribute, with an explicit patent grant. See also [NOTICE](NOTICE).
