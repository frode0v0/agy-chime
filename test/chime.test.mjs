import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import {
  appendHookLog,
  cleanupStalePendingFlags,
  deleteCustomSound,
  getDefaultConfig,
  listCustomSounds,
  loadConfig,
  pruneStepsState,
  resetConfig,
  saveConfig,
  saveCustomSound,
  validateAudioFilePath,
} from "../src/config.mjs";
import {
  buildPowerShellPlayCommand,
  buildPowerShellPlayback,
  escapePowerShellSingleQuoted,
  playAudioSync,
  scalePcmWavBuffer,
  volumePercentToGain,
} from "../src/audio.mjs";

const REPO_ROOT = path.resolve(import.meta.dirname, "..");

function makeTempDir(t, prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });
  return dir;
}

function makeSamplePcmWav() {
  const buf = Buffer.alloc(48);
  buf.write("RIFF", 0, "ascii");
  buf.writeUInt32LE(40, 4);
  buf.write("WAVE", 8, "ascii");
  buf.write("fmt ", 12, "ascii");
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(44100, 24);
  buf.writeUInt32LE(88200, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36, "ascii");
  buf.writeUInt32LE(4, 40);
  buf.writeInt16LE(20000, 44);
  buf.writeInt16LE(-20000, 46);
  return buf;
}

describe("config", () => {
  test("returns expected defaults when config file is missing or corrupted", (t) => {
    const tmpDir = makeTempDir(t, "agy-chime-cfg-");
    const def = loadConfig(tmpDir);
    assert.equal(def.questionSound.name, "Windows User Account Control.wav");
    assert.equal(def.stepSound.name, "ding.wav");
    assert.equal(def.stepsDoneSound.name, "Windows Ding.wav");
    assert.equal(def.stopSound.name, "tada.wav");
    assert.equal(def.enabled.question, true);
    assert.equal(def.volume.master, 80);
    assert.equal(def.questionDelayMs, 400);
    assert.equal(def.permissionDelayMs, 1800);
    assert.equal(def.language, "auto");

    fs.writeFileSync(path.join(tmpDir, "config.json"), "{bad json", "utf8");
    assert.deepEqual(loadConfig(tmpDir), getDefaultConfig());
  });

  test("persists updates atomically and sanitizes invalid language or control-char paths", (t) => {
    const tmpDir = makeTempDir(t, "agy-chime-save-");
    const saved = saveConfig(
      { language: "en", questionDelayMs: 650, enabled: { stop: false } },
      tmpDir
    );
    assert.equal(saved.language, "en");
    assert.equal(saved.questionDelayMs, 650);
    assert.equal(saved.enabled.stop, false);
    assert.equal(saved.enabled.question, true);
    assert.equal(loadConfig(tmpDir).questionDelayMs, 650);
    assert.equal(loadConfig(tmpDir).language, "en");
    assert.equal(saveConfig({ language: "fr" }, tmpDir).language, "en");

    const afterBadPath = saveConfig(
      { questionSound: { type: "custom", name: "bad.wav", path: "C:\\bad\npath.wav" } },
      tmpDir
    );
    assert.equal(afterBadPath.questionSound.name, "Windows User Account Control.wav");

    saveConfig({ volume: { master: 25 } }, tmpDir);
    assert.equal(resetConfig(tmpDir).volume.master, 80);
  });

  test("validateAudioFilePath rejects directories, invalid formats, missing files, and control chars", (t) => {
    const tmpDir = makeTempDir(t, "agy-chime-val-");
    assert.equal(validateAudioFilePath(tmpDir).ok, false);

    const fakeWavDir = path.join(tmpDir, "folder.wav");
    fs.mkdirSync(fakeWavDir);
    assert.match(validateAudioFilePath(fakeWavDir, "en").error, /not a valid audio file/i);

    const txtFile = path.join(tmpDir, "notes.txt");
    fs.writeFileSync(txtFile, "hello", "utf8");
    assert.equal(validateAudioFilePath(txtFile).ok, false);
    assert.match(validateAudioFilePath(txtFile, "en").error, /Unsupported audio format/i);

    assert.equal(validateAudioFilePath(path.join(tmpDir, "missing.wav")).ok, false);
    assert.match(validateAudioFilePath(path.join(tmpDir, "missing.wav"), "en").error, /not found/i);
    assert.equal(validateAudioFilePath("C:\\bad\r\n.wav").ok, false);

    const wavFile = path.join(tmpDir, "ok.wav");
    fs.writeFileSync(wavFile, makeSamplePcmWav());
    const valid = validateAudioFilePath(wavFile);
    assert.equal(valid.ok, true);
    assert.equal(valid.ext, ".wav");
    assert.equal(valid.mime, "audio/wav");
    assert.equal(valid.size, 48);
  });

  test("saveCustomSound and deleteCustomSound validate inputs and restore fallback config", (t) => {
    const tmpDir = makeTempDir(t, "agy-chime-up-");

    assert.throws(
      () => saveCustomSound("evil.exe", Buffer.from("MZ").toString("base64"), tmpDir),
      /仅支持/
    );
    assert.throws(
      () => saveCustomSound("evil.exe", Buffer.from("MZ").toString("base64"), tmpDir, "en"),
      /Only \.wav/
    );
    assert.throws(() => saveCustomSound("empty.wav", "", tmpDir), /为空/);
    assert.throws(() => saveCustomSound("empty.wav", "", tmpDir, "en"), /empty/i);

    const saved = saveCustomSound(
      "../../my'chime.wav",
      Buffer.from("RIFFDATA").toString("base64"),
      tmpDir
    );
    assert.ok(fs.existsSync(saved.path));
    assert.ok(saved.path.startsWith(path.join(tmpDir, "custom-sounds")));
    assert.equal(listCustomSounds(tmpDir).length, 1);

    saveConfig({ stepSound: { type: "custom", name: saved.name, path: saved.path } }, tmpDir);
    assert.equal(loadConfig(tmpDir).stepSound.name, saved.name);

    deleteCustomSound(saved.name, tmpDir);
    assert.equal(listCustomSounds(tmpDir).length, 0);
    assert.equal(loadConfig(tmpDir).stepSound.name, "ding.wav");
  });

  test("rotates oversized hook logs, cleans stale pending flags, and prunes steps state", (t) => {
    const tmpDir = makeTempDir(t, "agy-chime-maint-");

    const logPath = path.join(tmpDir, "hook.log");
    fs.writeFileSync(logPath, "x".repeat(205 * 1024) + "\n", "utf8");
    appendHookLog(tmpDir, "test", "rotated-entry");
    const trimmed = fs.readFileSync(logPath, "utf8");
    assert.ok(trimmed.length < 150 * 1024);
    assert.match(trimmed, /rotated-entry/);

    const pendingDir = path.join(tmpDir, "pending");
    fs.mkdirSync(pendingDir, { recursive: true });
    const staleFlag = path.join(pendingDir, "old.flag");
    fs.writeFileSync(staleFlag, "old", "utf8");
    const twoHoursAgo = new Date(Date.now() - 2 * 3600 * 1000);
    fs.utimesSync(staleFlag, twoHoursAgo, twoHoursAgo);
    assert.equal(cleanupStalePendingFlags(pendingDir, 3600 * 1000), 1);
    assert.ok(!fs.existsSync(staleFlag));

    assert.deepEqual(pruneStepsState({ a: 1, b: 2, c: 3 }, 2), { b: 2, c: 3 });
  });
});

describe("audio", () => {
  test("escapes ASCII quotes, Unicode curly quotes, and strips control chars", () => {
    assert.equal(escapePowerShellSingleQuoted("a'b\u2019c\nd"), "a''b\u2019\u2019cd");
  });

  test("builds safe env-based playback specs and encodes special URI characters", (t) => {
    const fallback = buildPowerShellPlayCommand("C:\\nonexistent\\missing.wav");
    assert.match(fallback, /SystemSounds/);

    const tmpDir = makeTempDir(t, "agy-chime-aud-");
    const wavFile = path.join(tmpDir, "o'ne#1 %20.wav");
    const mp3File = path.join(tmpDir, "tone#2\u2019s %.mp3");
    fs.writeFileSync(wavFile, makeSamplePcmWav());
    fs.writeFileSync(mp3File, "ID3");

    const wavCmd = buildPowerShellPlayCommand(wavFile);
    assert.match(wavCmd, /Media\.SoundPlayer/);
    assert.match(wavCmd, /o''ne#1 %20\.wav/);

    const mp3Cmd = buildPowerShellPlayCommand(mp3File);
    assert.match(mp3Cmd, /PresentationCore/);
    assert.match(mp3Cmd, /file:\/\/\//);
    assert.match(mp3Cmd, /%232/);

    const wavSpec = buildPowerShellPlayback(wavFile, 100);
    assert.match(wavSpec.command, /\$env:AGY_CHIME_AUDIO_PATH/);
    assert.equal(wavSpec.env.AGY_CHIME_AUDIO_PATH, path.resolve(wavFile));

    const mp3Spec = buildPowerShellPlayback(mp3File, 50);
    assert.match(mp3Spec.command, /\$env:AGY_CHIME_AUDIO_URI/);
    assert.ok(mp3Spec.env.AGY_CHIME_AUDIO_URI.startsWith("file:///"));
    assert.match(mp3Spec.env.AGY_CHIME_AUDIO_URI, /%232/);
  });

  test("scales 16-bit PCM WAV via quadratic loudness curve and respects dry-run", (t) => {
    assert.equal(volumePercentToGain(0), 0);
    assert.equal(volumePercentToGain(50), 0.25);
    assert.equal(volumePercentToGain(100), 1);

    const scaled = scalePcmWavBuffer(makeSamplePcmWav(), 50);
    assert.ok(scaled);
    assert.equal(scaled.readInt16LE(44), 5000);
    assert.equal(scaled.readInt16LE(46), -5000);

    const tmpDir = makeTempDir(t, "agy-chime-dry-");
    const wavFile = path.join(tmpDir, "sample.wav");
    fs.writeFileSync(wavFile, makeSamplePcmWav());

    const prevDryRun = process.env.AGY_CHIME_DRY_RUN;
    process.env.AGY_CHIME_DRY_RUN = "1";
    try {
      assert.equal(playAudioSync(wavFile, 1000, 80).status, 0);
    } finally {
      if (prevDryRun === undefined) delete process.env.AGY_CHIME_DRY_RUN;
      else process.env.AGY_CHIME_DRY_RUN = prevDryRun;
    }
  });
});

describe("hooks", () => {
  const script = path.join(REPO_ROOT, "scripts", "play-sound.mjs");
  const watcher = path.join(REPO_ROOT, "scripts", "watch-pending.mjs");

  test("watch-pending.mjs honors 0ms delay immediately", (t) => {
    const tmpDir = makeTempDir(t, "agy-chime-watch-");
    const env = { ...process.env, PLUGIN_DATA: tmpDir, AGY_CHIME_DRY_RUN: "1" };

    const start = Date.now();
    const res = spawnSync("node", [watcher, "--delay", "0", "step"], { encoding: "utf8", env });
    const elapsed = Date.now() - start;

    assert.equal(res.status, 0);
    assert.ok(elapsed < 350, `Expected --delay 0 to finish quickly, took ${elapsed}ms`);
    assert.match(fs.readFileSync(path.join(tmpDir, "hook.log"), "utf8"), /\[play\] kind=step/);
  });

  test("pre-tool and post-tool create and clear permission debounce flags cleanly", (t) => {
    const tmpDir = makeTempDir(t, "agy-chime-perm-");
    const env = { ...process.env, PLUGIN_DATA: tmpDir, AGY_CHIME_DRY_RUN: "1" };
    saveConfig({ enabled: { question: false, permission: true, stop: false } }, tmpDir);

    const preRes = spawnSync("node", [script, "pre-tool"], {
      input: JSON.stringify({ toolCall: { id: "t1", name: "write_file" } }),
      encoding: "utf8",
      env,
    });
    assert.equal(preRes.status, 0);
    assert.deepEqual(JSON.parse(preRes.stdout.trim()), { decision: "allow" });
    assert.ok(fs.existsSync(path.join(tmpDir, "pending", "t1.flag")));

    const postRes = spawnSync("node", [script, "post-tool"], {
      input: JSON.stringify({ toolCall: { id: "t1", name: "write_file" } }),
      encoding: "utf8",
      env,
    });
    assert.equal(postRes.status, 0);
    assert.deepEqual(JSON.parse(postRes.stdout.trim()), {});
    assert.ok(!fs.existsSync(path.join(tmpDir, "pending", "t1.flag")));
  });

  test("question and stop hooks return valid contract JSON", (t) => {
    const tmpDir = makeTempDir(t, "agy-chime-qs-");
    const env = { ...process.env, PLUGIN_DATA: tmpDir, AGY_CHIME_DRY_RUN: "1" };
    saveConfig({ enabled: { question: false, permission: false, stop: false } }, tmpDir);

    const qRes = spawnSync("node", [script, "question"], {
      input: JSON.stringify({ toolCall: { id: "q1", name: "ask_question" } }),
      encoding: "utf8",
      env,
    });
    assert.equal(qRes.status, 0);
    assert.deepEqual(JSON.parse(qRes.stdout.trim()), { decision: "allow" });

    const stopRes = spawnSync("node", [script, "stop"], {
      input: JSON.stringify({ terminationReason: "NO_TOOL_CALL" }),
      encoding: "utf8",
      env,
    });
    assert.equal(stopRes.status, 0);
    assert.deepEqual(JSON.parse(stopRes.stdout.trim()), {});
  });

  test("steps-done distinguishes intermediate step vs all-steps-done toggles", (t) => {
    const tmpDir = makeTempDir(t, "agy-chime-steps-");
    const env = { ...process.env, PLUGIN_DATA: tmpDir, AGY_CHIME_DRY_RUN: "1" };

    saveConfig({ enabled: { question: false, permission: false, step: false, stop: false, stepsDone: true } }, tmpDir);
    const partialDisabled = spawnSync("node", [script, "steps-done"], {
      input: JSON.stringify({
        conversationId: "conv-test",
        toolCall: {
          name: "update_steps",
          args: { steps: [{ title: "s1", status: "done" }, { title: "s2", status: "in_progress" }] },
        },
      }),
      encoding: "utf8",
      env,
    });
    assert.equal(partialDisabled.status, 0);
    assert.deepEqual(JSON.parse(partialDisabled.stdout.trim()), {});
    const logAfterDisabled = fs.existsSync(path.join(tmpDir, "hook.log"))
      ? fs.readFileSync(path.join(tmpDir, "hook.log"), "utf8")
      : "";
    assert.doesNotMatch(logAfterDisabled, /done=1/);

    saveConfig({ enabled: { step: true } }, tmpDir);
    const partialEnabled = spawnSync("node", [script, "steps-done"], {
      input: JSON.stringify({
        conversationId: "conv-test",
        toolCall: {
          name: "update_steps",
          args: {
            steps: [
              { title: "s1", status: "done" },
              { title: "s2", status: "done" },
              { title: "s3", status: "in_progress" },
            ],
          },
        },
      }),
      encoding: "utf8",
      env,
    });
    assert.equal(partialEnabled.status, 0);
    assert.match(fs.readFileSync(path.join(tmpDir, "hook.log"), "utf8"), /done=2 \(prev=1\)/);

    const allDone = spawnSync("node", [script, "steps-done"], {
      input: JSON.stringify({
        toolCall: {
          name: "update_steps",
          args: { steps: [{ title: "s1", status: "done" }, { title: "s2", status: "done" }] },
        },
      }),
      encoding: "utf8",
      env,
    });
    assert.equal(allDone.status, 0);
    assert.match(fs.readFileSync(path.join(tmpDir, "hook.log"), "utf8"), /\[steps-done\] steps=2 all done/);
  });

  test("logs diagnostic warnings on malformed JSON, missing steps array, or unknown mode", (t) => {
    const tmpDir = makeTempDir(t, "agy-chime-warn-");
    const env = { ...process.env, PLUGIN_DATA: tmpDir, AGY_CHIME_DRY_RUN: "1" };

    const unknownRes = spawnSync("node", [script, "mystery-mode"], {
      input: "{not-json",
      encoding: "utf8",
      env,
    });
    assert.equal(unknownRes.status, 0);
    assert.deepEqual(JSON.parse(unknownRes.stdout.trim()), {});

    const missingStepsRes = spawnSync("node", [script, "steps-done"], {
      input: JSON.stringify({ toolCall: { name: "update_steps", args: {} } }),
      encoding: "utf8",
      env,
    });
    assert.equal(missingStepsRes.status, 0);

    const log = fs.readFileSync(path.join(tmpDir, "hook.log"), "utf8");
    assert.match(log, /warn: failed to parse hook stdin JSON payload/);
    assert.match(log, /warn: unrecognized hook mode "mystery-mode"/);
    assert.match(log, /warn: update_steps payload missing args\.steps/);
  });

  test("hooks.json covers call_mcp_tool approval prompts alongside file and command tools", () => {
    const hooks = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "hooks.json"), "utf8"));
    const preMatcher = hooks["permission-prompt-chime"].PreToolUse[0].matcher;
    const postMatcher = hooks["permission-prompt-chime"].PostToolUse[0].matcher;
    for (const tool of ["write_file", "edit_file", "run_command", "call_mcp_tool"]) {
      assert.ok(preMatcher.split("|").includes(tool), `PreToolUse matcher missing ${tool}`);
      assert.ok(postMatcher.split("|").includes(tool), `PostToolUse matcher missing ${tool}`);
    }
  });
});

describe("mcp server (standalone without node_modules)", () => {
  test("initializes, serves bundled HTML, validates paths, auditions, uploads, and resets", async (t) => {
    const tmpDir = makeTempDir(t, "agy-chime-mcp-");
    const isolatedPluginDir = path.join(tmpDir, "plugin");
    const dataDir = path.join(tmpDir, "data");
    fs.mkdirSync(path.join(isolatedPluginDir, "dist"), { recursive: true });

    const builtServer = path.join(REPO_ROOT, "dist", "server.mjs");
    const builtHtml = path.join(REPO_ROOT, "dist", "app.html");
    assert.ok(fs.existsSync(builtServer), "dist/server.mjs must be built before running tests");
    assert.ok(fs.existsSync(builtHtml), "dist/app.html must be built before running tests");

    fs.copyFileSync(builtServer, path.join(isolatedPluginDir, "dist", "server.mjs"));
    fs.copyFileSync(builtHtml, path.join(isolatedPluginDir, "dist", "app.html"));
    fs.copyFileSync(path.join(REPO_ROOT, "SOUNDS.md"), path.join(isolatedPluginDir, "SOUNDS.md"));
    fs.copyFileSync(path.join(REPO_ROOT, "SOUNDS.en.md"), path.join(isolatedPluginDir, "SOUNDS.en.md"));
    fs.writeFileSync(path.join(isolatedPluginDir, "package.json"), JSON.stringify({ type: "module" }), "utf8");

    const sampleWav = path.join(tmpDir, "sample.wav");
    const sampleTxt = path.join(tmpDir, "not-audio.txt");
    fs.writeFileSync(sampleWav, makeSamplePcmWav());
    fs.writeFileSync(sampleTxt, "plain text", "utf8");

    const child = spawn("node", [path.join(isolatedPluginDir, "dist", "server.mjs"), `--data_dir=${dataDir}`], {
      stdio: ["pipe", "pipe", "pipe"],
      env: { ...process.env, AGY_CHIME_DRY_RUN: "1" },
    });

    let buf = "";
    const responses = new Map();
    child.stdout.on("data", (chunk) => {
      buf += chunk.toString("utf8");
      const lines = buf.split("\n");
      buf = lines.pop() || "";
      for (const line of lines) {
        if (!line.trim()) continue;
        const msg = JSON.parse(line);
        if (msg.id !== undefined) responses.set(msg.id, msg);
      }
    });

    const send = (msg) => child.stdin.write(JSON.stringify(msg) + "\n");
    const waitFor = async (id) => {
      const start = Date.now();
      while (!responses.has(id)) {
        if (Date.now() - start > 5000) throw new Error(`Timeout for ${id}`);
        await new Promise((r) => setTimeout(r, 20));
      }
      return responses.get(id);
    };

    try {
      send({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2024-11-05",
          capabilities: {},
          clientInfo: { name: "test", version: "1.0.0" },
        },
      });
      const init = await waitFor(1);
      assert.ok(init.result?.capabilities?.resources);
      assert.ok(init.result?.capabilities?.tools);
      send({ jsonrpc: "2.0", method: "notifications/initialized" });

      send({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} });
      const tools = (await waitFor(2)).result.tools.map((tool) => tool.name);
      for (const expected of [
        "open_chime_settings",
        "set_chime_config",
        "reset_chime_config",
        "upload_custom_sound",
        "delete_custom_sound",
        "audition_sound",
        "read_sounds_md",
      ]) {
        assert.ok(tools.includes(expected), `missing tool ${expected}`);
      }

      send({
        jsonrpc: "2.0",
        id: 3,
        method: "resources/read",
        params: { uri: "ui://agy-chime/app.html" },
      });
      const htmlRes = await waitFor(3);
      assert.equal(htmlRes.result.contents[0].mimeType, "text/html;profile=mcp-app");
      assert.ok(htmlRes.result.contents[0].text.includes("<script>"));

      send({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "open_chime_settings", arguments: {} } });
      const openRes = await waitFor(4);
      assert.ok(!openRes.result.isError);
      assert.ok(openRes.result.structuredContent.config);

      send({
        jsonrpc: "2.0",
        id: 5,
        method: "tools/call",
        params: { name: "read_sounds_md", arguments: { locale: "en" } },
      });
      const mdEnRes = await waitFor(5);
      assert.ok(!mdEnRes.result.isError);
      assert.equal(mdEnRes.result.structuredContent.filename, "SOUNDS.en.md");
      assert.match(mdEnRes.result.structuredContent.content, /Curated Windows System Notification Sounds/);

      send({
        jsonrpc: "2.0",
        id: 50,
        method: "tools/call",
        params: { name: "read_sounds_md", arguments: { locale: "zh" } },
      });
      const mdZhRes = await waitFor(50);
      assert.ok(!mdZhRes.result.isError);
      assert.equal(mdZhRes.result.structuredContent.filename, "SOUNDS.md");
      assert.match(mdZhRes.result.structuredContent.content, /Windows 系统提示音试听清单/);

      send({
        jsonrpc: "2.0",
        id: 6,
        method: "tools/call",
        params: { name: "set_chime_config", arguments: { language: "en", volume: { master: 60, step: 50 } } },
      });
      const volRes = await waitFor(6);
      assert.ok(!volRes.result.isError);
      assert.equal(volRes.result.structuredContent.config.language, "en");
      assert.equal(volRes.result.structuredContent.config.volume.master, 60);
      assert.equal(volRes.result.structuredContent.config.volume.step, 50);
      assert.match(volRes.result.content[0].text, /^Saved AGY Chime settings:/);

      send({
        jsonrpc: "2.0",
        id: 7,
        method: "tools/call",
        params: {
          name: "set_chime_config",
          arguments: { questionSound: { type: "custom", name: "not-audio.txt", path: sampleTxt } },
        },
      });
      const badExtRes = await waitFor(7);
      assert.equal(badExtRes.result.isError, true);
      assert.match(badExtRes.result.content[0].text, /Unsupported audio format/i);

      send({
        jsonrpc: "2.0",
        id: 8,
        method: "tools/call",
        params: {
          name: "set_chime_config",
          arguments: { questionSound: { type: "custom", name: "dir", path: tmpDir } },
        },
      });
      assert.equal((await waitFor(8)).result.isError, true);

      send({
        jsonrpc: "2.0",
        id: 9,
        method: "tools/call",
        params: { name: "audition_sound", arguments: { path: sampleWav, volumePercent: 75 } },
      });
      const auditionRes = await waitFor(9);
      assert.ok(!auditionRes.result.isError);
      assert.match(auditionRes.result.structuredContent.dataUrl, /^data:audio\/wav;base64,/);

      send({
        jsonrpc: "2.0",
        id: 10,
        method: "tools/call",
        params: { name: "audition_sound", arguments: { path: sampleWav, useSystemSpeaker: true, volumePercent: 75 } },
      });
      const hostAuditionRes = await waitFor(10);
      assert.ok(!hostAuditionRes.result.isError);
      assert.equal(hostAuditionRes.result.structuredContent.playedOnHost, true);

      send({
        jsonrpc: "2.0",
        id: 11,
        method: "tools/call",
        params: {
          name: "upload_custom_sound",
          arguments: { filename: "custom-ding.wav", base64Data: makeSamplePcmWav().toString("base64") },
        },
      });
      const upRes = await waitFor(11);
      assert.ok(!upRes.result.isError);
      assert.equal(upRes.result.structuredContent.customSounds.length, 1);

      send({
        jsonrpc: "2.0",
        id: 12,
        method: "tools/call",
        params: { name: "delete_custom_sound", arguments: { filename: "custom-ding.wav" } },
      });
      const delRes = await waitFor(12);
      assert.ok(!delRes.result.isError);
      assert.equal(delRes.result.structuredContent.customSounds.length, 0);

      send({
        jsonrpc: "2.0",
        id: 13,
        method: "tools/call",
        params: { name: "reset_chime_config", arguments: { locale: "en" } },
      });
      const resetRes = await waitFor(13);
      assert.ok(!resetRes.result.isError);
      assert.equal(resetRes.result.structuredContent.config.volume.master, 80);
      assert.equal(resetRes.result.structuredContent.config.language, "en");
    } finally {
      child.kill();
    }
  });
});
