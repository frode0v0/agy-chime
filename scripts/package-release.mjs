import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const distDir = path.join(repoRoot, "dist");
const releaseDir = path.join(repoRoot, "release");
const stageDir = path.join(releaseDir, "agy-chime-windows");
const zipPath = path.join(releaseDir, "agy-chime-windows.zip");

if (!fs.existsSync(path.join(distDir, "app.html")) || !fs.existsSync(path.join(distDir, "server.mjs"))) {
  const buildRes = spawnSync(process.execPath, [path.join(repoRoot, "build.mjs")], {
    cwd: repoRoot,
    stdio: "inherit",
  });
  if (buildRes.status !== 0) {
    process.exit(buildRes.status || 1);
  }
}

fs.rmSync(stageDir, { recursive: true, force: true });
fs.rmSync(zipPath, { force: true });
fs.mkdirSync(path.join(stageDir, "dist"), { recursive: true });
fs.mkdirSync(path.join(stageDir, "src"), { recursive: true });
fs.mkdirSync(path.join(stageDir, "scripts"), { recursive: true });

const filesToCopy = [
  "plugin.json",
  "mcp_config.json",
  "hooks.json",
  "SOUNDS.md",
  "SOUNDS.en.md",
  "LICENSE",
  "install.ps1",
  "uninstall.ps1",
  path.join("dist", "app.html"),
  path.join("dist", "server.mjs"),
  path.join("src", "config.mjs"),
  path.join("src", "audio.mjs"),
  path.join("scripts", "play-sound.mjs"),
  path.join("scripts", "watch-pending.mjs"),
];

for (const rel of filesToCopy) {
  fs.copyFileSync(path.join(repoRoot, rel), path.join(stageDir, rel));
}

// Emit a minimal runtime package.json without devDependencies
const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, "package.json"), "utf8"));
fs.writeFileSync(
  path.join(stageDir, "package.json"),
  JSON.stringify(
    {
      name: pkg.name,
      version: pkg.version,
      private: true,
      description: pkg.description,
      license: pkg.license,
      type: "module",
      engines: pkg.engines,
    },
    null,
    2
  ) + "\n",
  "utf8"
);

if (process.platform === "win32") {
  const psRes = spawnSync(
    "powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      "Add-Type -AssemblyName System.IO.Compression.FileSystem; [System.IO.Compression.ZipFile]::CreateFromDirectory($env:AGY_STAGE_DIR, $env:AGY_ZIP_OUT)",
    ],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        AGY_STAGE_DIR: stageDir,
        AGY_ZIP_OUT: zipPath,
      },
    }
  );
  if (psRes.status !== 0) {
    process.exit(psRes.status || 1);
  }
} else {
  const zipRes = spawnSync("zip", ["-r", "-q", zipPath, "."], {
    cwd: stageDir,
    stdio: "inherit",
  });
  if (zipRes.status !== 0) {
    process.exit(zipRes.status || 1);
  }
}

const stat = fs.statSync(zipPath);
console.log(`Packaged ${zipPath} (${(stat.size / 1024).toFixed(1)} KB)`);
