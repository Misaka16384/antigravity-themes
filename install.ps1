<#
.SYNOPSIS
  Install Antigravity theme plugins (mortis-avemujica and/or agy-orbital) into ~/.gemini/config/plugins/.
.EXAMPLE
  .\install.ps1
  .\install.ps1 -Only mortis
  .\install.ps1 -Only agy
#>
[CmdletBinding()]
param(
    [ValidateSet('all', 'mortis', 'agy')]
    [string]$Only = 'all',
    [string]$PluginsDir = (Join-Path $HOME '.gemini\config\plugins')
)

$ErrorActionPreference = 'Stop'
$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$PluginsSrc = Join-Path $RepoRoot 'plugins'

$Targets = @()
if ($Only -eq 'all' -or $Only -eq 'mortis') { $Targets += 'mortis-avemujica' }
if ($Only -eq 'all' -or $Only -eq 'agy')    { $Targets += 'agy-orbital' }

if (-not (Test-Path $PluginsDir)) {
    New-Item -ItemType Directory -Path $PluginsDir -Force | Out-Null
}

foreach ($Name in $Targets) {
    $Src = Join-Path $PluginsSrc $Name
    $Dst = Join-Path $PluginsDir $Name
    if (-not (Test-Path $Src)) {
        throw "Plugin source folder not found: $Src"
    }
    if (Test-Path $Dst) {
        Remove-Item -Path $Dst -Recurse -Force
    }
    Copy-Item -Path $Src -Destination $Dst -Recurse -Force

    # Ensure clean default idle state with no stale runtime state marker
    $StateMarker = Join-Path $Dst 'assets\states\.current_state'
    if (Test-Path $StateMarker) {
        Remove-Item -Path $StateMarker -Force
    }
    Write-Host "[OK] Installed $Name -> $Dst" -ForegroundColor Green
}

$NodeCmd = Get-Command node -ErrorAction SilentlyContinue
if ($null -eq $NodeCmd) {
    Write-Host "[Note] 'node' was not found on PATH. Themes & seated idle pets work normally, but live 6-hook desk-pet transitions and Aux-Pane Studios require Node.js (20+) on PATH." -ForegroundColor Yellow
} else {
    Write-Host "[OK] Node.js detected ($($NodeCmd.Source)) — 6-hook desk pets & native Sidecar Studios enabled." -ForegroundColor Cyan
}

Write-Host ""
Write-Host "Next steps:"
Write-Host "  1. Restart/reload Antigravity."
Write-Host "  2. Open Settings > Appearance > Preset (or Customizations > Plugins) and select 'Mortis' or 'Agy Orbital'."
Write-Host "  3. Open Overview > Plugins > 'Mortis Studio' or 'Agy Orbital Studio' for interactive petting, live quota/CTX telemetry, and visual Theme Studio!"
