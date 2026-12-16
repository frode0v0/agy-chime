import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

export function escapePowerShellSingleQuoted(value) {
  return String(value)
    .replace(/[\r\n\0]/g, "")
    .replace(/['\u2018\u2019\u201A\u201B]/g, "$&$&");
}

export function volumePercentToGain(volumePercent = 100) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(volumePercent) ? volumePercent : 100));
  if (clamped === 0) return 0;
  if (clamped >= 100) return 1;
  // Quadratic curve aligns better with human logarithmic loudness perception
  const ratio = clamped / 100;
  return ratio * ratio;
}

export function scalePcmWavBuffer(buf, volumePercent = 100) {
  const gain = volumePercentToGain(volumePercent);
  if (gain >= 1) return buf;
  if (!Buffer.isBuffer(buf) || buf.length < 44) return null;
  if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") {
    return null;
  }

  let offset = 12;
  let audioFormat = 0;
  let bitsPerSample = 0;
  let dataStart = -1;
  let dataSize = 0;

  while (offset + 8 <= buf.length) {
    const chunkId = buf.toString("ascii", offset, offset + 4);
    const chunkSize = buf.readUInt32LE(offset + 4);
    const bodyStart = offset + 8;
    if (chunkId === "fmt " && chunkSize >= 16 && bodyStart + 16 <= buf.length) {
      audioFormat = buf.readUInt16LE(bodyStart);
      bitsPerSample = buf.readUInt16LE(bodyStart + 14);
    } else if (chunkId === "data") {
      dataStart = bodyStart;
      dataSize = Math.min(chunkSize, buf.length - bodyStart);
      break;
    }
    offset = bodyStart + chunkSize + (chunkSize % 2);
  }

  if (audioFormat !== 1 || bitsPerSample !== 16 || dataStart < 0 || dataSize < 2) {
    return null;
  }

  const out = Buffer.from(buf);
  const sampleEnd = dataStart + (dataSize - (dataSize % 2));
  for (let i = dataStart; i < sampleEnd; i += 2) {
    const sample = out.readInt16LE(i);
    const scaled = Math.max(-32768, Math.min(32767, Math.round(sample * gain)));
    out.writeInt16LE(scaled, i);
  }
  return out;
}

export function buildPowerShellPlayCommand(audioPath, volumePercent = 100) {
  const vol = Math.max(0, Math.min(100, Number.isFinite(volumePercent) ? volumePercent : 100));
  if (vol === 0) {
    return "";
  }
  if (!audioPath || !fs.existsSync(audioPath)) {
    return `[System.Media.SystemSounds]::Asterisk.Play(); Start-Sleep -Milliseconds 500`;
  }
  const resolved = path.resolve(audioPath);
  const ext = path.extname(resolved).toLowerCase();

  if (ext === ".wav" && vol >= 100) {
    const escaped = escapePowerShellSingleQuoted(resolved);
    return `(New-Object Media.SoundPlayer '${escaped}').PlaySync()`;
  }

  // Use WPF MediaPlayer for non-PCM or mp3 / m4a / wma with perceptual volume curve
  const escapedUri = escapePowerShellSingleQuoted(pathToFileURL(resolved).href);
  const volScalar = volumePercentToGain(vol).toFixed(4);
  return [
    "Add-Type -AssemblyName PresentationCore;",
    "$p = New-Object System.Windows.Media.MediaPlayer;",
    `$p.Open([Uri]'${escapedUri}');`,
    "$sw = [Diagnostics.Stopwatch]::StartNew();",
    "while (-not $p.NaturalDuration.HasTimeSpan -and $sw.ElapsedMilliseconds -lt 1500) { Start-Sleep -Milliseconds 50 };",
    `$p.Volume = ${volScalar};`,
    "$ms = if ($p.NaturalDuration.HasTimeSpan) { [Math]::Min(8000, [int]$p.NaturalDuration.TimeSpan.TotalMilliseconds + 150) } else { 2500 };",
    "$p.Play();",
    "Start-Sleep -Milliseconds $ms;",
    "$p.Close()",
  ].join(" ");
}

export function buildPowerShellPlayback(audioPath, volumePercent = 100) {
  const vol = Math.max(0, Math.min(100, Number.isFinite(volumePercent) ? volumePercent : 100));
  if (vol === 0) {
    return { command: "", env: {} };
  }
  if (!audioPath || !fs.existsSync(audioPath)) {
    return {
      command: `[System.Media.SystemSounds]::Asterisk.Play(); Start-Sleep -Milliseconds 500`,
      env: {},
    };
  }
  const resolved = path.resolve(audioPath);
  const ext = path.extname(resolved).toLowerCase();

  if (ext === ".wav" && vol >= 100) {
    return {
      command: `(New-Object Media.SoundPlayer $env:AGY_CHIME_AUDIO_PATH).PlaySync()`,
      env: { AGY_CHIME_AUDIO_PATH: resolved },
    };
  }

  // Pass file:// URI via environment variable to avoid shell quoting issues (#, %, ', Unicode quotes)
  const volScalar = volumePercentToGain(vol).toFixed(4);
  return {
    command: [
      "Add-Type -AssemblyName PresentationCore;",
      "$p = New-Object System.Windows.Media.MediaPlayer;",
      "$p.Open([Uri]$env:AGY_CHIME_AUDIO_URI);",
      "$sw = [Diagnostics.Stopwatch]::StartNew();",
      "while (-not $p.NaturalDuration.HasTimeSpan -and $sw.ElapsedMilliseconds -lt 1500) { Start-Sleep -Milliseconds 50 };",
      `$p.Volume = ${volScalar};`,
      "$ms = if ($p.NaturalDuration.HasTimeSpan) { [Math]::Min(8000, [int]$p.NaturalDuration.TimeSpan.TotalMilliseconds + 150) } else { 2500 };",
      "$p.Play();",
      "Start-Sleep -Milliseconds $ms;",
      "$p.Close()",
    ].join(" "),
    env: { AGY_CHIME_AUDIO_URI: pathToFileURL(resolved).href },
  };
}

export function playAudioSync(audioPath, timeoutMs = 9500, volumePercent = 100) {
  const vol = Math.max(0, Math.min(100, Number.isFinite(volumePercent) ? volumePercent : 100));
  if (vol === 0 || process.env.AGY_CHIME_DRY_RUN === "1") {
    return { status: 0 };
  }

  let targetPath = audioPath;
  let tempPath = null;
  let effectiveVol = vol;

  if (vol < 100 && audioPath && fs.existsSync(audioPath) && path.extname(audioPath).toLowerCase() === ".wav") {
    try {
      const scaledBuf = scalePcmWavBuffer(fs.readFileSync(audioPath), vol);
      if (scaledBuf) {
        tempPath = path.join(os.tmpdir(), `agy-chime-${process.pid}-${crypto.randomBytes(4).toString("hex")}.wav`);
        fs.writeFileSync(tempPath, scaledBuf);
        targetPath = tempPath;
        effectiveVol = 100; // Already scaled in PCM, play via fast & reliable SoundPlayer
      }
    } catch {
      // Fallback to MediaPlayer path
    }
  }

  try {
    const { command, env } = buildPowerShellPlayback(targetPath, effectiveVol);
    if (!command) {
      return { status: 0 };
    }
    // Uses Windows PowerShell 5.1 (powershell.exe) because WPF PresentationCore is built-in there
    return spawnSync(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", command],
      {
        stdio: "ignore",
        windowsHide: true,
        timeout: timeoutMs,
        env: { ...process.env, ...env },
      }
    );
  } finally {
    if (tempPath) {
      try {
        fs.unlinkSync(tempPath);
      } catch {
        // ignore cleanup errors
      }
    }
  }
}
