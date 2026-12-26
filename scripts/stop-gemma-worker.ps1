# Stop Lado Organics Local Gemma worker and unload gemma4:e4b from RAM immediately.
# Usage (PowerShell 5.1): powershell -ExecutionPolicy Bypass -File scripts\stop-gemma-worker.ps1

$ErrorActionPreference = "Continue"
$RepoRoot = Split-Path -Parent $PSScriptRoot
$PidFile = Join-Path $RepoRoot ".local-gemma-worker.pid"

if (Test-Path $PidFile) {
  $WorkerPid = (Get-Content $PidFile -Raw).Trim()
  if ($WorkerPid -and (Get-Process -Id ([int]$WorkerPid) -ErrorAction SilentlyContinue)) {
    Write-Output "Stopping Local Gemma worker (PID $WorkerPid)..."
    Stop-Process -Id ([int]$WorkerPid) -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 2
    if (Get-Process -Id ([int]$WorkerPid) -ErrorAction SilentlyContinue) {
      Stop-Process -Id ([int]$WorkerPid) -Force -ErrorAction SilentlyContinue
    }
  }
  Remove-Item $PidFile -Force -ErrorAction SilentlyContinue
} else {
  Write-Output "No worker PID file found."
}

# Mark worker offline cleanly in Supabase (uses .env.local-worker if present, else authenticated Supabase CLI).
$EnvFile = Join-Path $RepoRoot ".env.local-worker"
if ((Test-Path $EnvFile) -or (Get-Command supabase -ErrorAction SilentlyContinue)) {
  node (Join-Path $RepoRoot "scripts\local-gemma-worker.mjs") --offline 2>$null
}

# Immediately unload model weights from RAM (~2.9 GB freed on this laptop).
if (Get-Command ollama -ErrorAction SilentlyContinue) {
  Write-Output "Unloading gemma4:e4b from RAM..."
  ollama stop gemma4:e4b 2>&1 | Out-Null
}

Write-Output "Local Gemma worker stopped and model unloaded."
