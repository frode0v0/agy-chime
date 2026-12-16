<div align="center">

<a href="https://github.com/frode0v0/agy-chime"><img src="assets/icon.png" width="112" alt="AGY Chime"></a>

# agy-chime

### 听见你的 Agent，不错过每一次确认。

**确认提问、权限审批、任务单步推进与本轮回复结束——全场景清晰有声。**<br>
专为 Google Antigravity 打造的轻量级 Windows 原生提示音插件，具备权限审批防抖零误报、平方感知音量控制与可视化设置面板。<br>
零外部运行时依赖，单文件自包含部署仅约 1 MB。

[![Release](https://img.shields.io/github/v/release/frode0v0/agy-chime?label=release&color=111111)](https://github.com/frode0v0/agy-chime/releases/latest) [![Stars](https://img.shields.io/github/stars/frode0v0/agy-chime?style=flat&color=111111)](https://github.com/frode0v0/agy-chime/stargazers) [![CI](https://img.shields.io/github/actions/workflow/status/frode0v0/agy-chime/ci.yml?label=CI&color=111111)](https://github.com/frode0v0/agy-chime/actions/workflows/ci.yml) [![License](https://img.shields.io/badge/license-MIT-111111)](LICENSE)<br>
![Windows](https://img.shields.io/badge/Windows%2010%2F11-0078D4?logo=windows&logoColor=white) ![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20.11-339933?logo=node.js&logoColor=white) ![Antigravity](https://img.shields.io/badge/Google%20Antigravity-4285F4?logo=google&logoColor=white) ![MCP App](https://img.shields.io/badge/MCP%20App-9B72CB) ![Zero Runtime Deps](https://img.shields.io/badge/%E9%9B%B6%E8%BF%90%E8%A1%8C%E6%97%B6%E4%BE%9D%E8%B5%96-111111)

**[快速开始](#快速开始)** &nbsp;·&nbsp; **[工作原理](#工作原理)** &nbsp;·&nbsp; **[核心能力](#核心能力)** &nbsp;·&nbsp; **[提示音清单](SOUNDS.md)** &nbsp;·&nbsp; **[隐私与安全](#隐私与安全)** &nbsp;·&nbsp; **简体中文** · [English](README.en.md)

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/panel-zh-dark.png">
  <img src="assets/panel-zh-light.png" width="860" alt="AGY Chime 提示音设置面板（MCP App）：当前生效配置、总音量与分项音量滑块、Windows 推荐系统提示音列表与自定义音频上传">
</picture>

</div>

<br>

## 适合你吗？

当你把一项多步骤任务交给 Antigravity，顺手切到别的窗口看代码、审 PR 或去倒杯水，十分钟后切回来却发现 Agent 早已悄悄停在确认提问或权限审批弹窗上——白白浪费等待时间。

AGY Chime 通过监听 Antigravity 生命周期钩子，只在真正需要你关注时播放清脆克制的 Windows 原生提示音。如果你每次都会全程紧盯对话窗口，那么你可能不需要它。

相比覆盖多款 CLI 的通用提示音工具，AGY Chime 选择**只做 Antigravity、把它做深**：直接嵌入侧栏的可视化调音面板（MCP App）、对 `update_steps` 中间单步与全部完成做精细区分、1.8 秒权限审批防抖零误报，以及无需 `node_modules` 的预构建 ~1 MB 免编译安装。

## 快速开始

需要 **Windows 10 / 11** 与 **Node.js >= 20.11.0**（无需 Git、无需本地构建）。

也可以把本仓库链接发给你的 AI Agent，让它按 README 的快速开始代为安装。

**1 · 一键安装。** 在 PowerShell 中运行一行命令即可自动下载最新预构建包并部署：

```powershell
irm https://raw.githubusercontent.com/frode0v0/agy-chime/main/install.ps1 | iex
```

<sub>更喜欢手动下载？前往 <a href="https://github.com/frode0v0/agy-chime/releases/latest">Releases</a> 下载 <code>agy-chime-windows.zip</code>，解压后运行 <code>.\install.ps1</code>（如受执行策略限制请加 <code>powershell -ExecutionPolicy Bypass -File .\install.ps1</code>）。开发者源码安装可直接 <code>git clone https://github.com/frode0v0/agy-chime.git</code> 后运行 <code>.\install.ps1</code>。随时可用 <code>.\uninstall.ps1</code> 卸载（传 <code>-RemoveData</code> 一并清除配置与自定义音频）。</sub>

**2 · 在 Antigravity 中启用。** 打开 **Customizations → AGY Chime** 启用插件；升级覆盖安装时，关闭再重新开启一次即可重载 MCP 服务。

**3 · 按需微调提示音。** 在侧栏或全局页打开 **Chime Settings**，或直接对 Agent 说：“打开 AGY Chime 提示音设置面板”。所有修改保存后实时热生效，无需重启对话。

## 触发事件一览

| 事件场景 | 钩子触发点 | 默认提示音 | 触发策略 |
| :-- | :-- | :-- | :-- |
| **确认提问** | `PreToolUse` · `ask_question` | `Windows User Account Control.wav` | 立即放行弹窗并在 `400ms` 后响铃（先弹窗、后响铃） |
| **权限审批弹窗** | `PreToolUse` + `PostToolUse` · `write_file` / `edit_file` / `run_command` / `call_mcp_tool` | 复用确认音 | `1800ms` 防抖——自动放行的工具静默通过，卡在审批弹窗时自动响铃 |
| **中间单步完成** | `PostToolUse` · `update_steps` | `ding.wav` | 每推进完成 1 个步骤时播放短提示音（支持独立开关） |
| **步骤全部完成** | `PostToolUse` · `update_steps` | `Windows Ding.wav` | 所有步骤均变为 `done` 或 `skipped` 时播放完成音 |
| **本轮回复结束** | `Stop` | `tada.wav` | 本轮回复结束等待你输入时播放结束音 |

<sub>适配说明：当前匹配 Antigravity 内置工具名 <code>ask_question</code>、<code>write_file</code>、<code>edit_file</code>、<code>run_command</code>、<code>call_mcp_tool</code>、<code>update_steps</code> 及 <code>Stop</code> 钩子。若后续 Antigravity 升级调整了工具名或参数结构，<code>hook.log</code> 会记录 <code>warn:</code> 诊断日志，方便排查或在 Issues 中反馈更新。</sub>

## 工作原理

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/architecture-zh-dark.svg">
  <img src="assets/architecture-zh-light.svg" width="860" alt="AGY Chime 工作原理架构图：Antigravity 生命周期钩子进入 play-sound.mjs 与 watch-pending.mjs，与 MCP App 设置面板共享原子写入的 config.json，通过 16-bit PCM 缩放与 Windows 原生音频引擎播放">
</picture>
</div>

<br>

所有钩子均立即返回，绝不阻塞 Antigravity 主流程。`pre-tool` 写入轻量级待审批标记并拉起后台监听进程（`watch-pending.mjs`）；若工具在防抖窗口内自动放行，则 `post-tool` 立即清除标记、监听进程静默退出。钩子引擎与可视化设置面板共享同一份原子写入的 `config.json`，所有开关、延迟、音效切换与音量调节均保存即生效。

## 核心能力

| | |
| :-- | :-- |
| **权限防抖零误报** | 自动放行的文件写入与沙箱命令保持静默，只有真正卡在审批弹窗等待你操作时才响铃 |
| **平方感知音量曲线** | 默认总音量 `80%`，支持总音量与四项分项音量（`0%`–`100%`）独立调节，直接对 16-bit PCM WAV 采样点按平方曲线缩放 |
| **零外部运行时依赖** | 仅依赖 Node.js 与 Windows 原生音频能力（`Media.SoundPlayer` + WPF `MediaPlayer`），无需 ffmpeg / Python，部署目录不含 `node_modules` |
| **可视化设置面板（MCP App）** | 嵌入 Antigravity 侧栏与全局页，支持实时试听、热更新配置与一键恢复默认，自动适配浅色/深色主题与中英文界面 |
| **自定义音频与本地路径** | 支持上传 `.wav` / `.mp3` / `.m4a` / `.wma`（最大 5 MB）、安全删除并自动回退默认，或直接粘贴本机音频完整路径 |
| **自维护运行状态** | 内置 `hook.log` 200 KB 自动轮转、过期 pending 标记自动清理与 `steps-state.json` 上限裁剪 |

<details>
<summary><b>内置推荐系统提示音</b> — 精选自 <code>%WINDIR%\Media</code> 的 13 种原生音效</summary>
<br>

全部推荐音效均可在 **Chime Settings** 中搜索并实时试听，完整清单见 [SOUNDS.md](SOUNDS.md)（英文版见 [SOUNDS.en.md](SOUNDS.en.md)）。

| 文件名 | 风格说明 |
| :-- | :-- |
| `Windows User Account Control.wav` | UAC 提权弹窗音，存在感强 *（默认确认音）* |
| `ding.wav` | 极简短“叮” *（默认中间单步完成音）* |
| `Windows Ding.wav` | 经典单声“叮” *（默认步骤全部完成音）* |
| `tada.wav` | 欢快完成音 *（默认结束音）* |
| `Windows Notify System Generic.wav` | 清脆两音节叮咚 |
| `Windows Notify Messaging.wav` | 清晰柔和的消息双音 |
| `chimes.wav` / `chord.wav` / `notify.wav` | 经典 Windows 铃声、和弦短音与传统通知音 |

</details>

<details>
<summary><b>目录结构、本地开发与常见问题</b></summary>
<br>

```text
agy-chime/
├── plugin.json · mcp_config.json · hooks.json   # Antigravity 插件与钩子清单
├── build.mjs · install.ps1 · uninstall.ps1      # 单文件打包与 Windows 安装/卸载脚本
├── SOUNDS.md · SOUNDS.en.md                     # Windows 系统提示音推荐清单
├── src/
│   ├── app.html · app.ts                        # MCP App 可视化设置面板
│   ├── server.mjs                               # MCP Server 工具与资源实现
│   ├── config.mjs                               # 原子配置读写、路径校验与日志轮转
│   └── audio.mjs                                # 16-bit PCM WAV 缩放与环境变量安全播放
├── scripts/
│   ├── play-sound.mjs · watch-pending.mjs       # Hook 入口与延迟/防抖后台播放脚本
└── test/
    └── chime.test.mjs                           # 单元测试与无 node_modules 独立端到端测试
```

本地构建与测试（测试默认启用 `AGY_CHIME_DRY_RUN=1`，不会触发本机扬声器发声，并自动清理所有临时目录）：

```powershell
npm ci
npm run build
npm test
```

**常见问题**
- **安装后没有声音或更改设置未生效？** 请确认已在 **Customizations** 中启用 **AGY Chime**（升级后需开关一次重载），检查对应事件勾选与音量大于 `0%`，并查看 `%USERPROFILE%\.gemini\antigravity\plugin_data\agy-chime\hook.log` 排查日志。
- **为什么默认总音量是 80%？** `tada.wav` 与 `Windows User Account Control.wav` 等系统音在 100% 下偏响，80% 配合平方感知曲线更柔和舒适，随时可在设置面板自由调节。

</details>

## 隐私与安全

AGY Chime **100% 在本机运行**，**零外网请求、零遥测上报**。所有音频路径均经过允许格式（`.wav` / `.mp3` / `.m4a` / `.wma`）与常规文件校验，并通过环境变量（`$env:AGY_CHIME_AUDIO_PATH` / `$env:AGY_CHIME_AUDIO_URI` 搭配标准 `file://` URI）传递给 `powershell.exe`，彻底避免命令行字符串拼接与路径注入风险。配置、上传的自定义音频与轮转日志仅保存在 Antigravity 插件数据目录中。

## License

[MIT](LICENSE)
