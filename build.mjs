import esbuild from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(__dirname, "dist");
fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

// 1. Bundle MCP App frontend into a single self-contained HTML file
const clientResult = await esbuild.build({
  entryPoints: [path.join(__dirname, "src", "app.ts")],
  bundle: true,
  minify: true,
  format: "iife",
  platform: "browser",
  target: "es2022",
  write: false,
});

const bundledJs = clientResult.outputFiles[0].text;
const htmlTemplate = fs.readFileSync(path.join(__dirname, "src", "app.html"), "utf8");
const finalHtml = htmlTemplate.replace(
  "<!-- APP_SCRIPT -->",
  () => `<script>\n${bundledJs}\n</script>`
);
fs.writeFileSync(path.join(distDir, "app.html"), finalHtml, "utf8");

// 2. Bundle MCP server into a single self-contained ESM file (zero runtime node_modules needed)
await esbuild.build({
  entryPoints: [path.join(__dirname, "src", "server.mjs")],
  bundle: true,
  minify: false,
  format: "esm",
  platform: "node",
  target: "node20",
  outfile: path.join(distDir, "server.mjs"),
  banner: {
    js: 'import { createRequire as __createRequire } from "node:module"; const require = __createRequire(import.meta.url);',
  },
});

console.log("Built self-contained dist/app.html and dist/server.mjs");
