import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const WINDOWS_MEDIA_DIR = path.join(
  process.env.WINDIR || process.env.SystemRoot || "C:\\Windows",
  "Media"
);
export const MAX_CUSTOM_AUDIO_BYTES = 5 * 1024 * 1024;
export const ALLOWED_AUDIO_EXTS = new Map([
  [".wav", "audio/wav"],
  [".mp3", "audio/mpeg"],
  [".m4a", "audio/mp4"],
  [".wma", "audio/x-ms-wma"],
]);

export const CURATED_DESCRIPTIONS = {
  "Windows User Account Control.wav": "UAC 提权弹窗音，存在感强（推荐确认音）",
  "Windows Notify System Generic.wav": "清脆两音节叮咚（系统通用提示）",
  "Windows Notify Messaging.wav": "清晰柔和的消息双音",
  "Windows Notify Calendar.wav": "偏亮一点的日历提醒音",
  "Windows Notify Email.wav": "邮件到达提示音，偏清亮",
  "Windows Notify.wav": "轻柔短促的默认通知音",
  "Windows Foreground.wav": "偏稳重的前台提示音",
  "Windows Balloon.wav": "气球气泡轻响",
  "Windows Ding.wav": "经典单声“叮”",
  "Windows Exclamation.wav": "感叹号提醒音",
  "chimes.wav": "经典 Windows 铃声（Chimes）",
  "chord.wav": "经典和弦短音",
  "ding.wav": "极简短“叮”",
  "notify.wav": "传统通知音",
  "tada.wav": "欢快完成音（推荐结束音）",
};

export const CURATED_DESCRIPTIONS_EN = {
  "Windows User Account Control.wav": "Distinct UAC prompt tone (default confirmation chime)",
  "Windows Notify System Generic.wav": "Crisp two-note chime (system generic notification)",
  "Windows Notify Messaging.wav": "Clear, gentle messaging double-tone",
  "Windows Notify Calendar.wav": "Bright calendar reminder chime",
  "Windows Notify Email.wav": "Bright email arrival notification",
  "Windows Notify.wav": "Soft, brief default notification tone",
  "Windows Foreground.wav": "Steady foreground alert tone",
  "Windows Balloon.wav": "Light balloon pop sound",
  "Windows Ding.wav": "Classic single ding (default all-steps-done chime)",
  "Windows Exclamation.wav": "Exclamation alert tone",
  "chimes.wav": "Classic Windows chimes",
  "chord.wav": "Classic short chord",
  "ding.wav": "Minimal short ding (default step chime)",
  "notify.wav": "Traditional notification tone",
  "tada.wav": "Cheerful completion fanfare (default turn-stop chime)",
};

export const VALID_LANGUAGES = new Set(["auto", "en", "zh"]);

export function sanitizeLanguage(value, fallback = "auto") {
  return typeof value === "string" && VALID_LANGUAGES.has(value) ? value : fallback;
}

export function resolveLocale(language = "auto") {
  if (language === "en" || language === "zh") return language;
  try {
    const sysLocale =
      process.env.LC_ALL ||
      process.env.LANG ||
      Intl.DateTimeFormat().resolvedOptions().locale ||
      "en";
    return /^zh\b/i.test(sysLocale) ? "zh" : "en";
  } catch {
    return "en";
  }
}

export function getDefaultDataDir() {
  return process.env.PLUGIN_DATA || path.join(os.tmpdir(), "agy-chime-data");
}

export function getDefaultConfig() {
  return {
    language: "auto",
    questionSound: {
      type: "system",
      name: "Windows User Account Control.wav",
      path: path.join(WINDOWS_MEDIA_DIR, "Windows User Account Control.wav"),
    },
    stopSound: {
      type: "system",
      name: "tada.wav",
      path: path.join(WINDOWS_MEDIA_DIR, "tada.wav"),
    },
    stepsDoneSound: {
      type: "system",
      name: "Windows Ding.wav",
      path: path.join(WINDOWS_MEDIA_DIR, "Windows Ding.wav"),
    },
    stepSound: {
      type: "system",
      name: "ding.wav",
      path: path.join(WINDOWS_MEDIA_DIR, "ding.wav"),
    },
    questionDelayMs: 400,
    permissionDelayMs: 1000,
    enabled: {
      question: true,
      permission: true,
      step: true,
      stop: true,
      stepsDone: true,
    },
    volume: {
      master: 80,
      question: 100,
      step: 100,
      stepsDone: 100,
      stop: 100,
    },
  };
}

function clampVolume(value, fallback = 100) {
  if (typeof value !== "number" || Number.isNaN(value)) return fallback;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function getEffectiveVolume(config, kind) {
  const master = clampVolume(config?.volume?.master, 100);
  const item = clampVolume(config?.volume?.[kind], 100);
  return Math.round((master * item) / 100);
}

function containsControlChars(value) {
  return /[\r\n\0]/.test(value);
}

export function writeFileAtomic(filePath, content, encoding = "utf8") {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = path.join(
    dir,
    `.${path.basename(filePath)}.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2)}.tmp`
  );
  try {
    fs.writeFileSync(tmpPath, content, encoding);
    fs.renameSync(tmpPath, filePath);
  } catch {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {
      // ignore cleanup errors
    }
    fs.writeFileSync(filePath, content, encoding);
  }
}

export function validateAudioFilePath(rawPath, locale = "zh") {
  const isEn = locale === "en";
  const trimmed = typeof rawPath === "string" ? rawPath.trim() : "";
  if (!trimmed || containsControlChars(trimmed)) {
    return {
      ok: false,
      error: isEn ? "Invalid audio file path" : "无效的音频文件路径",
    };
  }
  const resolved = path.resolve(trimmed);
  const ext = path.extname(resolved).toLowerCase();
  const mime = ALLOWED_AUDIO_EXTS.get(ext);
  if (!mime) {
    return {
      ok: false,
      error: isEn
        ? "Unsupported audio format (supported: .wav / .mp3 / .m4a / .wma)"
        : "不支持的音频格式（仅支持 .wav / .mp3 / .m4a / .wma）",
    };
  }
  let stat;
  try {
    stat = fs.statSync(resolved);
  } catch {
    return {
      ok: false,
      error: isEn ? `Audio file not found: ${resolved}` : `音频文件不存在：${resolved}`,
    };
  }
  if (!stat.isFile()) {
    return {
      ok: false,
      error: isEn ? `Path is not a valid audio file: ${resolved}` : `路径不是有效的音频文件：${resolved}`,
    };
  }
  return { ok: true, resolved, ext, mime, size: stat.size };
}

function sanitizeSoundEntry(entry, fallback) {
  if (!entry || typeof entry !== "object") return fallback;
  const p = typeof entry.path === "string" ? entry.path.trim() : "";
  if (!p || containsControlChars(p)) return fallback;
  const ext = path.extname(p).toLowerCase();
  if (!ALLOWED_AUDIO_EXTS.has(ext)) return fallback;
  const type = entry.type === "custom" ? "custom" : "system";
  const name =
    typeof entry.name === "string" && entry.name.trim()
      ? entry.name.trim()
      : path.basename(p);
  return { type, name, path: p };
}

export function loadConfig(dataDir = getDefaultDataDir()) {
  const defaults = getDefaultConfig();
  const configPath = path.join(dataDir, "config.json");
  try {
    if (!fs.existsSync(configPath)) return defaults;
    const raw = JSON.parse(fs.readFileSync(configPath, "utf8"));
    return {
      language: sanitizeLanguage(raw.language, defaults.language),
      questionSound: sanitizeSoundEntry(raw.questionSound, defaults.questionSound),
      stopSound: sanitizeSoundEntry(raw.stopSound, defaults.stopSound),
      stepsDoneSound: sanitizeSoundEntry(raw.stepsDoneSound, defaults.stepsDoneSound),
      stepSound: sanitizeSoundEntry(raw.stepSound, defaults.stepSound),
      questionDelayMs:
        typeof raw.questionDelayMs === "number" && raw.questionDelayMs >= 0 && raw.questionDelayMs <= 5000
          ? Math.round(raw.questionDelayMs)
          : defaults.questionDelayMs,
      permissionDelayMs:
        typeof raw.permissionDelayMs === "number" && raw.permissionDelayMs >= 200 && raw.permissionDelayMs <= 10000
          ? Math.round(raw.permissionDelayMs)
          : defaults.permissionDelayMs,
      enabled: {
        question: raw.enabled?.question !== false,
        permission: raw.enabled?.permission !== false,
        step: raw.enabled?.step !== false,
        stop: raw.enabled?.stop !== false,
        stepsDone: raw.enabled?.stepsDone !== false,
      },
      volume: {
        master: clampVolume(raw.volume?.master, defaults.volume.master),
        question: clampVolume(raw.volume?.question, defaults.volume.question),
        step: clampVolume(raw.volume?.step, defaults.volume.step),
        stepsDone: clampVolume(raw.volume?.stepsDone, defaults.volume.stepsDone),
        stop: clampVolume(raw.volume?.stop, defaults.volume.stop),
      },
    };
  } catch {
    return defaults;
  }
}

export function saveConfig(nextPartial, dataDir = getDefaultDataDir()) {
  const current = loadConfig(dataDir);
  const merged = {
    language: sanitizeLanguage(nextPartial?.language, current.language),
    questionSound: sanitizeSoundEntry(nextPartial?.questionSound, current.questionSound),
    stopSound: sanitizeSoundEntry(nextPartial?.stopSound, current.stopSound),
    stepsDoneSound: sanitizeSoundEntry(nextPartial?.stepsDoneSound, current.stepsDoneSound),
    stepSound: sanitizeSoundEntry(nextPartial?.stepSound, current.stepSound),
    questionDelayMs:
      typeof nextPartial?.questionDelayMs === "number"
        ? Math.max(0, Math.min(5000, Math.round(nextPartial.questionDelayMs)))
        : current.questionDelayMs,
    permissionDelayMs:
      typeof nextPartial?.permissionDelayMs === "number"
        ? Math.max(200, Math.min(10000, Math.round(nextPartial.permissionDelayMs)))
        : current.permissionDelayMs,
    enabled: {
      question:
        typeof nextPartial?.enabled?.question === "boolean"
          ? nextPartial.enabled.question
          : current.enabled.question,
      permission:
        typeof nextPartial?.enabled?.permission === "boolean"
          ? nextPartial.enabled.permission
          : current.enabled.permission,
      step:
        typeof nextPartial?.enabled?.step === "boolean"
          ? nextPartial.enabled.step
          : current.enabled.step,
      stop:
        typeof nextPartial?.enabled?.stop === "boolean"
          ? nextPartial.enabled.stop
          : current.enabled.stop,
      stepsDone:
        typeof nextPartial?.enabled?.stepsDone === "boolean"
          ? nextPartial.enabled.stepsDone
          : current.enabled.stepsDone,
    },
    volume: {
      master: clampVolume(nextPartial?.volume?.master, current.volume.master),
      question: clampVolume(nextPartial?.volume?.question, current.volume.question),
      step: clampVolume(nextPartial?.volume?.step, current.volume.step),
      stepsDone: clampVolume(nextPartial?.volume?.stepsDone, current.volume.stepsDone),
      stop: clampVolume(nextPartial?.volume?.stop, current.volume.stop),
    },
  };
  writeFileAtomic(path.join(dataDir, "config.json"), JSON.stringify(merged, null, 2), "utf8");
  return merged;
}

export function resetConfig(dataDir = getDefaultDataDir()) {
  const defaults = getDefaultConfig();
  writeFileAtomic(path.join(dataDir, "config.json"), JSON.stringify(defaults, null, 2), "utf8");
  return defaults;
}

export function listSystemSounds(mediaDir = WINDOWS_MEDIA_DIR) {
  try {
    if (!fs.existsSync(mediaDir)) return [];
    const files = fs
      .readdirSync(mediaDir, { withFileTypes: true })
      .filter((d) => d.isFile() && path.extname(d.name).toLowerCase() === ".wav")
      .map((d) => {
        const fullPath = path.join(mediaDir, d.name);
        let size = 0;
        try {
          size = fs.statSync(fullPath).size;
        } catch {
          // ignore
        }
        return {
          name: d.name,
          path: fullPath,
          size,
          description: CURATED_DESCRIPTIONS[d.name] || "",
          descriptionEn: CURATED_DESCRIPTIONS_EN[d.name] || "",
          recommended: Boolean(CURATED_DESCRIPTIONS[d.name]),
        };
      });
    files.sort((a, b) => {
      if (a.recommended !== b.recommended) return a.recommended ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    return files;
  } catch {
    return [];
  }
}

export function listCustomSounds(dataDir = getDefaultDataDir()) {
  const customDir = path.join(dataDir, "custom-sounds");
  try {
    if (!fs.existsSync(customDir)) return [];
    return fs
      .readdirSync(customDir, { withFileTypes: true })
      .filter((d) => d.isFile() && ALLOWED_AUDIO_EXTS.has(path.extname(d.name).toLowerCase()))
      .map((d) => {
        const fullPath = path.join(customDir, d.name);
        return {
          name: d.name,
          path: fullPath,
          size: fs.statSync(fullPath).size,
        };
      });
  } catch {
    return [];
  }
}

export function saveCustomSound(filename, base64Data, dataDir = getDefaultDataDir(), locale = "zh") {
  const isEn = locale === "en";
  const base = path.basename(String(filename || "").trim()).replace(/[^a-zA-Z0-9._\-\u4e00-\u9fa5 ]/g, "_");
  const ext = path.extname(base).toLowerCase();
  if (!base || !ALLOWED_AUDIO_EXTS.has(ext)) {
    throw new Error(
      isEn
        ? "Only .wav / .mp3 / .m4a / .wma audio formats are supported"
        : "仅支持 .wav / .mp3 / .m4a / .wma 音频格式"
    );
  }
  const cleanB64 = String(base64Data || "").replace(/^data:[^;]+;base64,/, "");
  const buf = Buffer.from(cleanB64, "base64");
  if (buf.length === 0) {
    throw new Error(isEn ? "Audio file is empty" : "音频文件为空");
  }
  if (buf.length > MAX_CUSTOM_AUDIO_BYTES) {
    throw new Error(isEn ? "Custom audio cannot exceed 5 MB" : "自定义音频不能超过 5 MB");
  }
  const customDir = path.join(dataDir, "custom-sounds");
  fs.mkdirSync(customDir, { recursive: true });
  const targetPath = path.join(customDir, base);
  fs.writeFileSync(targetPath, buf);
  return { name: base, path: targetPath, size: buf.length };
}

export function deleteCustomSound(filename, dataDir = getDefaultDataDir(), locale = "zh") {
  const isEn = locale === "en";
  const base = path.basename(String(filename || "").trim());
  const customDir = path.resolve(dataDir, "custom-sounds");
  const targetPath = path.resolve(customDir, base);
  if (!base || path.dirname(targetPath) !== customDir) {
    throw new Error(isEn ? "Invalid custom audio filename" : "无效的自定义音频文件名");
  }
  if (!fs.existsSync(targetPath)) {
    throw new Error(isEn ? `Custom audio not found: ${base}` : `自定义音频不存在：${base}`);
  }
  fs.unlinkSync(targetPath);

  const current = loadConfig(dataDir);
  const defaults = getDefaultConfig();
  const patch = {};
  for (const key of ["questionSound", "stepSound", "stepsDoneSound", "stopSound"]) {
    if (path.resolve(current[key].path).toLowerCase() === targetPath.toLowerCase()) {
      patch[key] = defaults[key];
    }
  }
  if (Object.keys(patch).length > 0) {
    saveConfig(patch, dataDir);
  }
  return { deleted: base };
}

const MAX_HOOK_LOG_BYTES = 200 * 1024;
const KEEP_HOOK_LOG_BYTES = 100 * 1024;

export function appendHookLog(dataDir, tag, msg) {
  try {
    fs.mkdirSync(dataDir, { recursive: true });
    const logPath = path.join(dataDir, "hook.log");
    fs.appendFileSync(logPath, `${new Date().toISOString()} [${tag}] ${msg}\n`, "utf8");
    const stat = fs.statSync(logPath);
    if (stat.size > MAX_HOOK_LOG_BYTES) {
      const buf = fs.readFileSync(logPath);
      const sliceStart = Math.max(0, buf.length - KEEP_HOOK_LOG_BYTES);
      const firstNewline = buf.indexOf(10, sliceStart);
      const trimmed = firstNewline >= 0 ? buf.subarray(firstNewline + 1) : buf.subarray(sliceStart);
      fs.writeFileSync(logPath, trimmed);
    }
  } catch {
    // non-fatal
  }
}

export function cleanupStalePendingFlags(pendingDir, maxAgeMs = 3600 * 1000) {
  try {
    if (!fs.existsSync(pendingDir)) return 0;
    const now = Date.now();
    let removed = 0;
    for (const entry of fs.readdirSync(pendingDir, { withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.endsWith(".flag")) continue;
      const fullPath = path.join(pendingDir, entry.name);
      try {
        const st = fs.statSync(fullPath);
        if (now - st.mtimeMs > maxAgeMs) {
          fs.unlinkSync(fullPath);
          removed += 1;
        }
      } catch {
        // ignore per-file race
      }
    }
    return removed;
  } catch {
    return 0;
  }
}

export function pruneStepsState(state, maxEntries = 50) {
  if (!state || typeof state !== "object" || Array.isArray(state)) return {};
  const keys = Object.keys(state);
  if (keys.length <= maxEntries) return state;
  const kept = {};
  for (const k of keys.slice(keys.length - maxEntries)) {
    kept[k] = state[k];
  }
  return kept;
}
