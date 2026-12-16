import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  deleteCustomSound,
  getDefaultDataDir,
  listCustomSounds,
  listSystemSounds,
  loadConfig,
  resetConfig,
  resolveLocale,
  saveConfig,
  saveCustomSound,
  validateAudioFilePath,
} from "./config.mjs";
import { playAudioSync } from "./audio.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN_ROOT = path.resolve(__dirname, "..");
const APP_URI = "ui://agy-chime/app.html";

function parseDataDir() {
  for (const arg of process.argv.slice(2)) {
    if (arg.startsWith("--data_dir=")) {
      return arg.slice("--data_dir=".length);
    }
  }
  return getDefaultDataDir();
}

const DATA_DIR = parseDataDir();

function getActiveLocale(overrideLocale) {
  if (overrideLocale === "en" || overrideLocale === "zh") return overrideLocale;
  const config = loadConfig(DATA_DIR);
  return resolveLocale(config.language);
}

function getSoundsDocPath(locale) {
  const zhPath = path.join(PLUGIN_ROOT, "SOUNDS.md");
  const enPath = path.join(PLUGIN_ROOT, "SOUNDS.en.md");
  if (locale === "en" && fs.existsSync(enPath)) return enPath;
  if (fs.existsSync(zhPath)) return zhPath;
  if (fs.existsSync(enPath)) return enPath;
  return null;
}

function getSnapshot() {
  const soundsMdPath = path.join(PLUGIN_ROOT, "SOUNDS.md");
  const soundsMdEnPath = path.join(PLUGIN_ROOT, "SOUNDS.en.md");
  return {
    config: loadConfig(DATA_DIR),
    systemSounds: listSystemSounds(),
    customSounds: listCustomSounds(DATA_DIR),
    soundsMdPath: fs.existsSync(soundsMdPath) ? soundsMdPath : null,
    soundsMdEnPath: fs.existsSync(soundsMdEnPath) ? soundsMdEnPath : null,
  };
}

function readAppHtml() {
  const htmlPath = process.env.AGY_CHIME_HTML || path.join(__dirname, "app.html");
  return fs.readFileSync(htmlPath, "utf8");
}

function formatSummary(config, locale, kind) {
  if (locale === "en") {
    const prefix = kind === "open" ? "Opened AGY Chime settings" : "Saved AGY Chime settings";
    return `${prefix}: confirm=${config.questionSound.name}, step=${config.stepSound.name}, stepsDone=${config.stepsDoneSound.name}, stop=${config.stopSound.name}`;
  }
  const prefix = kind === "open" ? "已打开提示音设置" : "已保存提示音设置";
  return `${prefix}：确认音=${config.questionSound.name}，单步音=${config.stepSound.name}，步骤完成音=${config.stepsDoneSound.name}，结束音=${config.stopSound.name}`;
}

const soundSchema = z.object({
  type: z.enum(["system", "custom"]),
  name: z.string(),
  path: z.string(),
});

const server = new McpServer({
  name: "agy-chime",
  version: "1.0.1",
});

server.registerResource(
  "chime_settings_ui",
  APP_URI,
  {
    title: "AGY Chime Settings UI",
    description: "Interactive bilingual notification sound settings panel",
    mimeType: "text/html;profile=mcp-app",
    _meta: {
      ui: {
        prefersBorder: false,
      },
    },
  },
  async (uri) => ({
    contents: [
      {
        uri: uri.href,
        mimeType: "text/html;profile=mcp-app",
        text: readAppHtml(),
      },
    ],
  })
);

server.registerTool(
  "open_chime_settings",
  {
    title: "Chime Settings",
    description:
      "Open the AGY Chime notification sound settings panel to audition/select Windows system sounds, adjust volumes, upload custom audio, switch language (EN/ZH), or open SOUNDS.md.",
    inputSchema: {},
    _meta: {
      ui: {
        resourceUri: APP_URI,
        visibility: ["model", "app"],
      },
      "com.google.antigravity/ui": {
        entrypoints: [
          { type: "aux_pane", title: "Chime Settings" },
          { type: "global", title: "Chime Settings" },
        ],
      },
    },
  },
  async () => {
    const snap = getSnapshot();
    const locale = resolveLocale(snap.config.language);
    return {
      content: [
        {
          type: "text",
          text: formatSummary(snap.config, locale, "open"),
        },
      ],
      structuredContent: snap,
    };
  }
);

server.registerTool(
  "set_chime_config",
  {
    title: "Update Chime Settings",
    description:
      "Update question/permission/step/stepsDone/stop notification sound settings, delays, volumes, or UI language.",
    inputSchema: {
      language: z.enum(["auto", "en", "zh"]).optional(),
      questionSound: soundSchema.optional(),
      stopSound: soundSchema.optional(),
      stepsDoneSound: soundSchema.optional(),
      stepSound: soundSchema.optional(),
      questionDelayMs: z.number().optional(),
      permissionDelayMs: z.number().optional(),
      enabled: z
        .object({
          question: z.boolean().optional(),
          permission: z.boolean().optional(),
          step: z.boolean().optional(),
          stop: z.boolean().optional(),
          stepsDone: z.boolean().optional(),
        })
        .optional(),
      volume: z
        .object({
          master: z.number().optional(),
          question: z.number().optional(),
          step: z.number().optional(),
          stepsDone: z.number().optional(),
          stop: z.number().optional(),
        })
        .optional(),
    },
    _meta: {
      ui: {
        visibility: ["model", "app"],
      },
    },
  },
  async (args) => {
    const locale = getActiveLocale(args.language);
    for (const key of ["questionSound", "stopSound", "stepsDoneSound", "stepSound"]) {
      const entry = args[key];
      if (!entry) continue;
      const check = validateAudioFilePath(entry.path, locale);
      if (!check.ok) {
        return {
          isError: true,
          content: [{ type: "text", text: check.error }],
        };
      }
      entry.path = check.resolved;
    }
    const config = saveConfig(args, DATA_DIR);
    return {
      content: [
        {
          type: "text",
          text: formatSummary(config, resolveLocale(config.language), "save"),
        },
      ],
      structuredContent: getSnapshot(),
    };
  }
);

server.registerTool(
  "upload_custom_sound",
  {
    title: "Upload Custom Sound",
    description: "Save a user-selected audio file into plugin data storage.",
    inputSchema: {
      filename: z.string(),
      base64Data: z.string(),
      locale: z.enum(["en", "zh"]).optional(),
    },
    _meta: {
      ui: {
        visibility: ["app"],
      },
    },
  },
  async ({ filename, base64Data, locale: rawLocale }) => {
    const locale = getActiveLocale(rawLocale);
    try {
      const saved = saveCustomSound(filename, base64Data, DATA_DIR, locale);
      return {
        content: [
          {
            type: "text",
            text:
              locale === "en"
                ? `Uploaded custom sound: ${saved.name}`
                : `已上传自定义音频：${saved.name}`,
          },
        ],
        structuredContent: {
          saved,
          customSounds: listCustomSounds(DATA_DIR),
        },
      };
    } catch (err) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: locale === "en" ? `Upload failed: ${err.message}` : `上传失败：${err.message}`,
          },
        ],
      };
    }
  }
);

server.registerTool(
  "reset_chime_config",
  {
    title: "Reset Chime Settings",
    description: "Reset AGY Chime configuration back to defaults while preserving uploaded custom sounds.",
    inputSchema: {
      locale: z.enum(["en", "zh"]).optional(),
    },
    _meta: {
      ui: {
        visibility: ["app"],
      },
    },
  },
  async ({ locale: rawLocale }) => {
    const current = loadConfig(DATA_DIR);
    const preservedLang = rawLocale || current.language;
    resetConfig(DATA_DIR);
    if (preservedLang && preservedLang !== "auto") {
      saveConfig({ language: preservedLang }, DATA_DIR);
    }
    const locale = getActiveLocale(rawLocale);
    return {
      content: [
        {
          type: "text",
          text:
            locale === "en"
              ? "Restored default chime settings"
              : "已恢复默认提示音配置",
        },
      ],
      structuredContent: getSnapshot(),
    };
  }
);

server.registerTool(
  "delete_custom_sound",
  {
    title: "Delete Custom Sound",
    description: "Delete an uploaded custom audio file from plugin data storage.",
    inputSchema: {
      filename: z.string(),
      locale: z.enum(["en", "zh"]).optional(),
    },
    _meta: {
      ui: {
        visibility: ["app"],
      },
    },
  },
  async ({ filename, locale: rawLocale }) => {
    const locale = getActiveLocale(rawLocale);
    try {
      const result = deleteCustomSound(filename, DATA_DIR, locale);
      return {
        content: [
          {
            type: "text",
            text:
              locale === "en"
                ? `Deleted custom sound: ${result.deleted}`
                : `已删除自定义音频：${result.deleted}`,
          },
        ],
        structuredContent: getSnapshot(),
      };
    } catch (err) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: locale === "en" ? `Delete failed: ${err.message}` : `删除失败：${err.message}`,
          },
        ],
      };
    }
  }
);

server.registerTool(
  "audition_sound",
  {
    title: "Audition Sound",
    description: "Load audio data URL for UI audition or play via system speaker.",
    inputSchema: {
      path: z.string(),
      useSystemSpeaker: z.boolean().optional(),
      volumePercent: z.number().optional(),
      locale: z.enum(["en", "zh"]).optional(),
    },
    _meta: {
      ui: {
        visibility: ["app"],
      },
    },
  },
  async ({ path: rawPath, useSystemSpeaker, volumePercent, locale: rawLocale }) => {
    const locale = getActiveLocale(rawLocale);
    const isEn = locale === "en";
    try {
      const check = validateAudioFilePath(rawPath, locale);
      if (!check.ok) {
        throw new Error(check.error);
      }
      const { resolved, ext, mime, size } = check;
      const config = loadConfig(DATA_DIR);
      const effectiveVol =
        typeof volumePercent === "number" && Number.isFinite(volumePercent)
          ? Math.max(0, Math.min(100, Math.round(volumePercent)))
          : config.volume?.master ?? 80;
      const mustUseHostSpeaker = Boolean(useSystemSpeaker) || ext === ".wma";
      if (mustUseHostSpeaker || size > 2 * 1024 * 1024) {
        playAudioSync(resolved, 9500, effectiveVol);
        const reason = isEn
          ? useSystemSpeaker
            ? "Played via system speaker"
            : ext === ".wma"
              ? "Played WMA via system speaker"
              : "Large file played via system speaker"
          : useSystemSpeaker
            ? "已通过系统扬声器播放"
            : ext === ".wma"
              ? "WMA 已通过系统播放"
              : "音频较大，已直接通过系统播放";
        const msg = isEn
          ? `${reason}: ${path.basename(resolved)} (${effectiveVol}%)`
          : `${reason}：${path.basename(resolved)}（音量 ${effectiveVol}%）`;
        return {
          content: [{ type: "text", text: msg }],
          structuredContent: { playedOnHost: true, path: resolved, volumePercent: effectiveVol },
        };
      }
      const buf = fs.readFileSync(resolved);
      return {
        content: [
          {
            type: "text",
            text: isEn
              ? `Auditioning: ${path.basename(resolved)}`
              : `正在试听：${path.basename(resolved)}`,
          },
        ],
        structuredContent: {
          name: path.basename(resolved),
          path: resolved,
          dataUrl: `data:${mime};base64,${buf.toString("base64")}`,
        },
      };
    } catch (err) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: isEn ? `Audition failed: ${err.message}` : `试听失败：${err.message}`,
          },
        ],
      };
    }
  }
);

server.registerTool(
  "read_sounds_md",
  {
    title: "Read SOUNDS.md",
    description: "Read SOUNDS.md (or SOUNDS.en.md) content for inline display.",
    inputSchema: {
      locale: z.enum(["en", "zh"]).optional(),
    },
    _meta: {
      ui: {
        visibility: ["app"],
      },
    },
  },
  async ({ locale: rawLocale }) => {
    const locale = getActiveLocale(rawLocale);
    const soundsMdPath = getSoundsDocPath(locale);
    if (!soundsMdPath) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: locale === "en" ? "SOUNDS.md not found" : "未找到 SOUNDS.md",
          },
        ],
      };
    }
    return {
      content: [
        {
          type: "text",
          text: locale === "en" ? `Loaded ${path.basename(soundsMdPath)}` : `已读取 ${path.basename(soundsMdPath)}`,
        },
      ],
      structuredContent: {
        path: soundsMdPath,
        filename: path.basename(soundsMdPath),
        content: fs.readFileSync(soundsMdPath, "utf8"),
      },
    };
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
