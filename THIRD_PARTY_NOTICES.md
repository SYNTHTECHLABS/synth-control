# Third-Party Notices — SYNTH.CONTROL

This build contains **no third-party runtime dependencies** (no `node_modules`, no bundled libraries or models). The only bundled third-party files are two web fonts for the boot intro, listed below.

- **Runtime:** Node.js (installed by the user via Termux; not bundled) — Node is available under the MIT license.
- Only Node standard modules are used: `http`, `fs`, `path`, `os`, `crypto`, `child_process`.

## Bundled fonts (boot intro)

Folder: `web/assets/synth-intro/assets/fonts/`

| Font | File | License | Source |
| --- | --- | --- | --- |
| IBM Plex Sans | `ibm-plex-sans.woff2` | SIL Open Font License 1.1 (text: `web/assets/synth-intro/assets/fonts/OFL-IBMPlexSans.txt`) | IBM Corp., https://github.com/IBM/plex |
| Chakra Petch Bold | `chakra-petch-700.woff2` | SIL Open Font License 1.1 (text: `web/assets/synth-intro/assets/fonts/OFL-ChakraPetch.txt`) | Cadson Demak, https://github.com/cadsondemak/Chakra-Petch |

Should future versions take on dependencies, they will be listed here with name, version, license and source, as well as in an SBOM.
