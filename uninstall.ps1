param(
  [string]$PluginDir = "$env:USERPROFILE\.gemini\config\plugins\agy-chime",
  [string]$DataDir = "$env:USERPROFILE\.gemini\antigravity\plugin_data\agy-chime",
  [switch]$RemoveData
)

$ErrorActionPreference = "Stop"

if (Test-Path $PluginDir) {
  Write-Host "==> Removing AGY Chime plugin from $PluginDir..."
  Remove-Item -Recurse -Force $PluginDir
  Write-Host "    Plugin removed." -ForegroundColor Green
} else {
  Write-Host "==> Plugin directory not found: $PluginDir (already uninstalled)."
}

if ($RemoveData) {
  if (Test-Path $DataDir) {
    Write-Host "==> Removing saved config and custom sounds at $DataDir..."
    Remove-Item -Recurse -Force $DataDir
    Write-Host "    Plugin data removed." -ForegroundColor Green
  } else {
    Write-Host "==> No plugin data directory found at $DataDir."
  }
} else {
  Write-Host "    Note: Your saved config and uploaded custom sounds are preserved. Pass -RemoveData to delete them as well."
}
