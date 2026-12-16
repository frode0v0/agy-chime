import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  appendHookLog,
  cleanupStalePendingFlags,
  getDefaultDataDir,
  getEffectiveVolume,
  loadConfig,
  pruneStepsState,
  writeFileAtomic,
} from "../src/config.mjs";
import { playAudioSync } from "../src/audio.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = getDefaultDataDir();
const PENDING_DIR = path.join(DATA_DIR, "pending");

const mode = process.argv[2] || "question";

let stdinData = "";
process.stdin.setEncoding("utf8");
for await (const chunk of process.stdin) {
  stdinData += chunk;
}

let payload = {};
let payloadParseFailed = false;
try {
  if (stdinData.trim()) payload = JSON.parse(stdinData);
} catch {
  payloadParseFailed = true;
}

function logLine(msg) {
  appendHookLog(DATA_DIR, mode, msg);
}

if (payloadParseFailed) {
  logLine("warn: failed to parse hook stdin JSON payload");
}

const config = loadConfig(DATA_DIR);
const toolId = String(payload?.toolCall?.id || payload?.stepIdx || "default").replace(
  /[^a-zA-Z0-9_-]/g,
  "_"
);
const toolName = payload?.toolCall?.name || "";
const watcherPath = path.join(__dirname, "watch-pending.mjs");

if (mode === "question") {
  if (config.enabled.question) {
    logLine(`tool=${toolName} scheduling delayed question chime (${config.questionDelayMs}ms)`);
    const child = spawn(
      "node",
      [watcherPath, "--delay", String(config.questionDelayMs), "question"],
      { detached: true, stdio: "ignore", windowsHide: true }
    );
    child.unref();
  }
  process.stdout.write(JSON.stringify({ decision: "allow" }) + "\n");
} else if (mode === "stop") {
  if (config.enabled.stop) {
    const vol = getEffectiveVolume(config, "stop");
    logLine(`reason=${payload?.terminationReason || ""} playing ${config.stopSound.name} (vol=${vol}%)`);
    playAudioSync(config.stopSound.path, 9500, vol);
  }
  process.stdout.write("{}\n");
} else if (mode === "pre-tool") {
  if (config.enabled.permission) {
    cleanupStalePendingFlags(PENDING_DIR);
    fs.mkdirSync(PENDING_DIR, { recursive: true });
    const flagPath = path.join(PENDING_DIR, `${toolId}.flag`);
    fs.writeFileSync(flagPath, `${Date.now()} ${toolName}`, "utf8");
    logLine(`created pending flag for ${toolName} (${toolId})`);

    const child = spawn(
      "node",
      [watcherPath, flagPath, toolName, String(config.permissionDelayMs)],
      { detached: true, stdio: "ignore", windowsHide: true }
    );
    child.unref();
  }
  process.stdout.write(JSON.stringify({ decision: "allow" }) + "\n");
} else if (mode === "post-tool") {
  const flagPath = path.join(PENDING_DIR, `${toolId}.flag`);
  try {
    if (fs.existsSync(flagPath)) {
      fs.unlinkSync(flagPath);
      logLine(`cleared pending flag for ${toolName} (${toolId})`);
    }
  } catch {
    // ignore
  }
  process.stdout.write("{}\n");
} else if (mode === "steps-done") {
  const steps = payload?.toolCall?.args?.steps;
  if (!Array.isArray(steps)) {
    logLine(`warn: update_steps payload missing args.steps (tool=${toolName || "unknown"})`);
    process.stdout.write("{}\n");
    process.exit(0);
  }
  const convId = String(payload?.conversationId || "default");
  const statePath = path.join(DATA_DIR, "steps-state.json");
  let state = {};
  try {
    if (fs.existsSync(statePath)) {
      state = JSON.parse(fs.readFileSync(statePath, "utf8")) || {};
    }
  } catch {
    state = {};
  }

  const doneCount = Array.isArray(steps)
    ? steps.filter((s) => s?.status === "done").length
    : 0;
  let prevDoneCount = typeof state[convId] === "number" ? state[convId] : 0;
  if (doneCount < prevDoneCount) {
    prevDoneCount = 0;
  }

  delete state[convId];
  state[convId] = doneCount;
  try {
    writeFileAtomic(statePath, JSON.stringify(pruneStepsState(state)), "utf8");
  } catch {
    // non-fatal
  }

  const allFinished =
    Array.isArray(steps) &&
    steps.length > 0 &&
    doneCount > 0 &&
    steps.every((s) => s?.status === "done" || s?.status === "skipped");

  if (allFinished) {
    if (config.enabled.stepsDone) {
      logLine(`steps=${steps.length} all done -> playing ${config.stepsDoneSound.name}`);
      const child = spawn(
        "node",
        [watcherPath, "--delay", "0", "stepsDone"],
        { detached: true, stdio: "ignore", windowsHide: true }
      );
      child.unref();
    }
  } else if (doneCount > prevDoneCount && config.enabled.step) {
    logLine(`steps=${steps.length} done=${doneCount} (prev=${prevDoneCount}) -> playing ${config.stepSound.name}`);
    const child = spawn(
      "node",
      [watcherPath, "--delay", "0", "step"],
      { detached: true, stdio: "ignore", windowsHide: true }
    );
    child.unref();
  }
  process.stdout.write("{}\n");
} else {
  logLine(`warn: unrecognized hook mode "${mode}" (tool=${toolName || "unknown"})`);
  process.stdout.write("{}\n");
}
