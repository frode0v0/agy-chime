import fs from "node:fs";
import path from "node:path";
import { appendHookLog, getDefaultDataDir, getEffectiveVolume, loadConfig } from "../src/config.mjs";
import { playAudioSync } from "../src/audio.mjs";

const DATA_DIR = getDefaultDataDir();
const args = process.argv.slice(2);

let kind = "question";

if (args[0] === "--delay") {
  const parsed = Number(args[1]);
  const delayMs = Number.isFinite(parsed) ? Math.max(0, parsed) : 400;
  kind = args[2] || "question";
  if (delayMs > 0) {
    await new Promise((r) => setTimeout(r, delayMs));
  }
} else {
  const flagPath = args[0];
  const toolName = args[1] || "unknown";
  const parsed = Number(args[2]);
  const delayMs = Number.isFinite(parsed) ? Math.max(200, parsed) : 1800;
  if (!flagPath) process.exit(0);

  await new Promise((r) => setTimeout(r, delayMs));
  if (!fs.existsSync(flagPath)) {
    process.exit(0);
  }
  appendHookLog(DATA_DIR, "watch-pending", `${toolName} still pending after ${delayMs}ms -> playing chime`);
}

const config = loadConfig(DATA_DIR);
const sound =
  kind === "stop"
    ? config.stopSound
    : kind === "stepsDone"
      ? config.stepsDoneSound
      : kind === "step"
        ? config.stepSound
        : config.questionSound;
const volKind =
  kind === "stop" || kind === "stepsDone" || kind === "step" ? kind : "question";
const vol = getEffectiveVolume(config, volKind);
appendHookLog(DATA_DIR, "play", `kind=${kind} file=${path.basename(sound.path)} vol=${vol}%`);
playAudioSync(sound.path, 9500, vol);
