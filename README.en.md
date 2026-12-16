<div align="center">

<a href="https://github.com/frode0v0/agy-chime"><img src="assets/icon.png" width="112" alt="AGY Chime"></a>

# agy-chime

### Hear your agent. Never miss a prompt.

**Confirmation dialogs, permission approvals, step milestones, and turn completion — all audible.**<br>
Lightweight Windows notification chimes for Google Antigravity, with zero-false-positive permission debouncing, perceptual volume control, and an interactive settings panel.<br>
Zero external runtime dependencies. Self-contained ~1 MB deploy.

[![Release](https://img.shields.io/github/v/release/frode0v0/agy-chime?label=release&color=111111)](https://github.com/frode0v0/agy-chime/releases/latest) [![Stars](https://img.shields.io/github/stars/frode0v0/agy-chime?style=flat&color=111111)](https://github.com/frode0v0/agy-chime/stargazers) [![CI](https://img.shields.io/github/actions/workflow/status/frode0v0/agy-chime/ci.yml?label=CI&color=111111)](https://github.com/frode0v0/agy-chime/actions/workflows/ci.yml) [![License](https://img.shields.io/badge/license-MIT-111111)](LICENSE)<br>
![Windows](https://img.shields.io/badge/Windows%2010%2F11-0078D4?logo=windows&logoColor=white) ![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20.11-339933?logo=node.js&logoColor=white) ![Antigravity](https://img.shields.io/badge/Google%20Antigravity-4285F4?logo=google&logoColor=white) ![MCP App](https://img.shields.io/badge/MCP%20App-9B72CB) ![Zero Runtime Deps](https://img.shields.io/badge/Zero%20Runtime%20Deps-111111)

**[Quick Start](#quick-start)** &nbsp;·&nbsp; **[How It Works](#how-it-works)** &nbsp;·&nbsp; **[Features](#what-it-does)** &nbsp;·&nbsp; **[Sounds](SOUNDS.en.md)** &nbsp;·&nbsp; **[Privacy](#privacy--security)** &nbsp;·&nbsp; [简体中文](README.md) · **English**

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/panel-en-dark.png">
  <img src="assets/panel-en-light.png" width="860" alt="AGY Chime Settings Panel (MCP App): Active Configuration with Master and per-event volume sliders, curated Windows System Sounds, and Custom Audio upload">
</picture>

</div>

<br>

## Is AGY Chime for you?

You hand a multi-step task to Antigravity, switch over to another window, review a PR, or grab coffee — and come back ten minutes later to find the agent silently sitting on a confirmation prompt or permission dialog.

AGY Chime watches Antigravity's lifecycle hooks and plays crisp, subtle Windows system sounds only when you actually need to pay attention. If you stare at the chat pane the entire time a run executes, you don't need it.

Unlike generic multi-agent chime wrappers, AGY Chime focuses **exclusively on Google Antigravity**: an embedded MCP App settings panel right in the side pane, distinct intermediate-step vs. all-steps-done cues for `update_steps`, 1.8-second zero-false-positive permission debouncing, and a prebuilt ~1 MB install with zero external runtime dependencies.

## Quick start

Requires **Windows 10 / 11** and **Node.js >= 20.11.0** (no Git or local build needed).

You can also share this repository URL with your AI agent and ask it to install following the Quick start below.

**1 · Install.** Run one line in PowerShell to download the latest prebuilt release and deploy:

```powershell
irm https://raw.githubusercontent.com/frode0v0/agy-chime/main/install.ps1 | iex
```

<sub>Prefer manual download? Grab <code>agy-chime-windows.zip</code> from <a href="https://github.com/frode0v0/agy-chime/releases/latest">Releases</a>, extract it, and run <code>.\install.ps1</code> (or <code>powershell -ExecutionPolicy Bypass -File .\install.ps1</code> if execution policy is restricted). Contributors building from source can run <code>git clone https://github.com/frode0v0/agy-chime.git</code> and <code>.\install.ps1</code>. Uninstall anytime with <code>.\uninstall.ps1</code> (pass <code>-RemoveData</code> to also remove saved config and uploaded audio).</sub>

**2 · Enable in Antigravity.** Open **Customizations → AGY Chime** and enable the plugin. When upgrading an existing install, toggle it off and back on once to reload the MCP server.

**3 · Tune your chimes.** Open **Chime Settings** in the side pane or global view — or simply ask the agent: *"Open AGY Chime sound settings"*. Every change hot-reloads immediately without restarting your conversation.

## Events at a glance

| Event | Hook trigger | Default sound | Behavior |
| :-- | :-- | :-- | :-- |
| **Confirmation question** | `PreToolUse` · `ask_question` | `Windows User Account Control.wav` | Allows dialog immediately, chimes after `400ms` so the prompt appears first |
| **Permission approval** | `PreToolUse` + `PostToolUse` · `write_file` / `edit_file` / `run_command` / `call_mcp_tool` | Shares confirmation sound | `1800ms` debounce — auto-approved tools finish silently; stalled approval dialogs ring |
| **Intermediate step** | `PostToolUse` · `update_steps` | `ding.wav` | Plays whenever a checklist step transitions to `done` (independent toggle) |
| **All steps done** | `PostToolUse` · `update_steps` | `Windows Ding.wav` | Plays once every step reaches `done` or `skipped` |
| **Turn complete** | `Stop` | `tada.wav` | Plays when the agent finishes its turn and waits for input |

<sub>Compatibility note: hooks currently match Antigravity's built-in tool names (<code>ask_question</code>, <code>write_file</code>, <code>edit_file</code>, <code>run_command</code>, <code>call_mcp_tool</code>, <code>update_steps</code>) and <code>Stop</code>. If a future Antigravity update changes tool names or payload shape, diagnostic <code>warn:</code> entries are logged to <code>hook.log</code> for quick troubleshooting.</sub>

## How it works

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/architecture-dark.svg">
  <img src="assets/architecture-light.svg" width="860" alt="AGY Chime Architecture: Antigravity lifecycle hooks flow into play-sound.mjs and watch-pending.mjs, share atomic config.json with the MCP App settings panel, and play through native Windows audio with 16-bit PCM WAV scaling">
</picture>
</div>

<br>

Hooks execute instantaneously without blocking Antigravity. `pre-tool` writes a lightweight pending flag and spawns a detached background watcher (`watch-pending.mjs`); if `post-tool` clears the flag before the debounce window expires, the watcher exits silently. Both the hook engine and the MCP App settings panel share a single atomically-written `config.json`, so every toggle, delay, sound swap, and volume slider takes effect immediately.

## What it does

| | |
| :-- | :-- |
| **Zero-false-positive debounce** | Auto-approved file edits and sandboxed commands stay silent; only prompts genuinely waiting on you trigger a chime |
| **Perceptual volume scaling** | Defaults to `80%` master volume with independent `0%`–`100%` per-event sliders, scaled directly on 16-bit PCM WAV samples using a quadratic loudness curve |
| **Zero external runtime deps** | Built purely on Node.js and native Windows audio (`Media.SoundPlayer` + WPF `MediaPlayer`) — no ffmpeg, no Python, and no `node_modules` copied into the plugin folder |
| **Interactive settings panel (MCP App)** | Embedded in Antigravity's side pane and global view with live auditioning, hot-reload config, one-click reset, light/dark themes, and automatic EN / 中文 UI support |
| **Custom audio & local paths** | Upload `.wav`, `.mp3`, `.m4a`, or `.wma` files (up to 5 MB), manage/delete uploads with safe fallback to defaults, or paste any local file path directly |
| **Self-maintaining state** | Automatic `hook.log` rotation (200 KB cap), stale pending-flag cleanup, and bounded `steps-state.json` history |

<details>
<summary><b>Built-in curated system sounds</b> — 13 hand-picked tones from <code>%WINDIR%\Media</code></summary>
<br>

All curated system sounds are searchable and auditionable inside **Chime Settings**. See the full catalog in [SOUNDS.en.md](SOUNDS.en.md) (or [SOUNDS.md](SOUNDS.md)).

| Sound | Character |
| :-- | :-- |
| `Windows User Account Control.wav` | Distinct UAC prompt tone *(default confirmation chime)* |
| `ding.wav` | Minimal short ding *(default step completion chime)* |
| `Windows Ding.wav` | Classic single ding *(default all-steps-done chime)* |
| `tada.wav` | Cheerful completion fanfare *(default turn-complete chime)* |
| `Windows Notify System Generic.wav` | Crisp two-note system chime |
| `Windows Notify Messaging.wav` | Clear, gentle messaging double-tone |
| `chimes.wav` / `chord.wav` / `notify.wav` | Classic Windows chimes, chord, and notification tones |

</details>

<details>
<summary><b>Project structure, development & troubleshooting</b></summary>
<br>

```text
agy-chime/
├── plugin.json · mcp_config.json · hooks.json   # Antigravity plugin & hook manifests
├── build.mjs · install.ps1 · uninstall.ps1      # Single-file bundler & Windows installer
├── SOUNDS.md · SOUNDS.en.md                     # Curated Windows system sound lists
├── src/
│   ├── app.html · app.ts                        # Interactive MCP App settings UI
│   ├── server.mjs                               # MCP Server tools & resources
│   ├── config.mjs                               # Atomic config, validation & log rotation
│   └── audio.mjs                                # 16-bit PCM WAV scaling & env-safe playback
├── scripts/
│   ├── play-sound.mjs · watch-pending.mjs       # Hook entrypoints & debounced player
└── test/
    └── chime.test.mjs                           # Unit + standalone zero-node_modules E2E tests
```

Run build and automated tests locally (tests enable `AGY_CHIME_DRY_RUN=1` so they never fire your speakers and clean up all temp directories):

```powershell
npm ci
npm run build
npm test
```

**Troubleshooting**
- **No sound or settings not updating?** Confirm **AGY Chime** is enabled in **Customizations** (toggle off/on once after upgrading), check that the event checkbox and volume sliders are above `0%`, and inspect `%USERPROFILE%\.gemini\antigravity\plugin_data\agy-chime\hook.log`.
- **Why 80% default master volume?** Built-in Windows sounds like `tada.wav` and `Windows User Account Control.wav` can be piercing at 100%; 80% with quadratic scaling gives a calmer baseline you can freely raise or lower.

</details>

## Privacy & security

AGY Chime runs **100% locally** on your machine. It makes **zero outbound network requests** and collects **no telemetry**. Audio file paths are validated against allowed extensions (`.wav`, `.mp3`, `.m4a`, `.wma`) and passed to `powershell.exe` strictly via environment variables (`$env:AGY_CHIME_AUDIO_PATH` / `$env:AGY_CHIME_AUDIO_URI` using `file://` URIs) rather than shell string interpolation — eliminating path-quoting bugs and command injection risks. All configuration, uploaded custom sounds, and rotated hook logs live exclusively inside Antigravity's plugin data directory.

## License

[MIT](LICENSE)
