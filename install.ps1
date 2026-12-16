param(
  [string]$PluginDir = "$env:USERPROFILE\.gemini\config\plugins\agy-chime",
  [string]$ReleaseUrl = "https://github.com/frode0v0/agy-chime/releases/latest/download/agy-chime-windows.zip",
  [switch]$SkipTests
)

$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"

Write-Host "==> Checking Node.js (>= 20.11.0 required)..."
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw "Node.js not found in PATH. Please install Node.js 20.11.0 or later from https://nodejs.org/"
}
$nodeVer = (node -v).Trim()
Write-Host "    Node.js $nodeVer"
if ($nodeVer -match '^v(\d+)\.(\d+)\.(\d+)') {
  $major = [int]$Matches[1]
  $minor = [int]$Matches[2]
  if ($major -lt 20 -or ($major -eq 20 -and $minor -lt 11)) {
    throw "Node.js $nodeVer is too old. AGY Chime requires Node.js >= 20.11.0."
  }
}

function Deploy-AgyChimeRuntime {
  param(
    [Parameter(Mandatory = $true)][string]$SourceDir,
    [Parameter(Mandatory = $true)][string]$TargetDir
  )

  Write-Host "==> Deploying to $TargetDir..."
  New-Item -ItemType Directory -Force -Path $TargetDir | Out-Null

  # Copy runtime files in place so upgrades do not fail when background hooks hold directory handles
  New-Item -ItemType Directory -Force -Path (Join-Path $TargetDir "dist") | Out-Null
  New-Item -ItemType Directory -Force -Path (Join-Path $TargetDir "src") | Out-Null
  New-Item -ItemType Directory -Force -Path (Join-Path $TargetDir "scripts") | Out-Null

  $rootFiles = @("plugin.json", "mcp_config.json", "hooks.json", "SOUNDS.md", "SOUNDS.en.md", "package.json", "LICENSE")
  foreach ($f in $rootFiles) {
    $srcFile = Join-Path $SourceDir $f
    if (Test-Path $srcFile) {
      Copy-Item -Force $srcFile $TargetDir
    }
  }
  Copy-Item -Force (Join-Path $SourceDir "dist\app.html"), (Join-Path $SourceDir "dist\server.mjs") (Join-Path $TargetDir "dist\")
  Copy-Item -Force (Join-Path $SourceDir "src\config.mjs"), (Join-Path $SourceDir "src\audio.mjs") (Join-Path $TargetDir "src\")
  Copy-Item -Force (Join-Path $SourceDir "scripts\play-sound.mjs"), (Join-Path $SourceDir "scripts\watch-pending.mjs") (Join-Path $TargetDir "scripts\")
}

$ScriptDir = if ($MyInvocation.MyCommand.Path) { Split-Path -Parent $MyInvocation.MyCommand.Path } else { "" }
$HasSourceBuild = $ScriptDir -and (Test-Path (Join-Path $ScriptDir "build.mjs"))
$HasPrebuiltDist = $ScriptDir -and (Test-Path (Join-Path $ScriptDir "dist\server.mjs")) -and (Test-Path (Join-Path $ScriptDir "dist\app.html"))

if ($HasSourceBuild) {
  # Mode 1: Source repository build & deploy
  Push-Location $ScriptDir
  try {
    if (-not (Test-Path "node_modules")) {
      Write-Host "==> Installing build dependencies..."
      if (Test-Path "package-lock.json") {
        npm ci
      } else {
        npm install
      }
      if ($LASTEXITCODE -ne 0) { throw "npm install failed with exit code $LASTEXITCODE" }
    }

    Write-Host "==> Building self-contained MCP App & Server..."
    npm run build
    if ($LASTEXITCODE -ne 0) { throw "npm run build failed with exit code $LASTEXITCODE" }

    if (-not $SkipTests) {
      Write-Host "==> Running automated tests..."
      npm test
      if ($LASTEXITCODE -ne 0) { throw "npm test failed with exit code $LASTEXITCODE" }
    }

    Deploy-AgyChimeRuntime -SourceDir $ScriptDir -TargetDir $PluginDir
  } finally {
    Pop-Location
  }
} elseif ($HasPrebuiltDist) {
  # Mode 2: Local prebuilt release zip (no Git / npm required)
  Write-Host "==> Prebuilt package detected (skipping build)..."
  Deploy-AgyChimeRuntime -SourceDir $ScriptDir -TargetDir $PluginDir
} else {
  # Mode 3: Remote one-liner installer (irm ... | iex)
  $tmpRoot = Join-Path ([System.IO.Path]::GetTempPath()) ("agy-chime-install-" + [guid]::NewGuid().ToString("N"))
  $zipPath = Join-Path $tmpRoot "agy-chime-windows.zip"
  $extractDir = Join-Path $tmpRoot "extracted"
  New-Item -ItemType Directory -Force -Path $tmpRoot | Out-Null
  try {
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
    Write-Host "==> Downloading latest prebuilt AGY Chime release..."
    Write-Host "    $ReleaseUrl"
    Invoke-WebRequest -UseBasicParsing -Uri $ReleaseUrl -OutFile $zipPath

    Write-Host "==> Extracting package..."
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [System.IO.Compression.ZipFile]::ExtractToDirectory($zipPath, $extractDir)

    Deploy-AgyChimeRuntime -SourceDir $extractDir -TargetDir $PluginDir
  } finally {
    if (Test-Path $tmpRoot) {
      Remove-Item -Recurse -Force $tmpRoot -ErrorAction SilentlyContinue
    }
  }
}

Write-Host ""
Write-Host "AGY Chime installed successfully!" -ForegroundColor Green
Write-Host "Open Antigravity -> Customizations -> AGY Chime (toggle off/on once if upgrading)."
