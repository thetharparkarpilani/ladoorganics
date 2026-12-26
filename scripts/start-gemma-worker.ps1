# Start Lado Organics Local Gemma (gemma4:e4b) pull-queue worker with CPU-only safe guardrails.
# Usage (PowerShell 5.1): powershell -ExecutionPolicy Bypass -File scripts\start-gemma-worker.ps1

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot
$PidFile = Join-Path $RepoRoot ".local-gemma-worker.pid"
$LogFile = Join-Path $RepoRoot ".local-gemma-worker.log"
$EnvFile = Join-Path $RepoRoot ".env.local-worker"

if (-not (Test-Path $EnvFile) -and -not (Test-Path (Join-Path $RepoRoot ".env.local"))) {
  if (Get-Command supabase -ErrorAction SilentlyContinue) {
    Write-Output "No .env.local-worker found — using authenticated local Supabase CLI transport (zero password needed)."
  } else {
    Write-Error "Missing .env.local-worker (with DATABASE_URL=...) and supabase CLI is not available."
    exit 1
  }
}

if (Test-Path $PidFile) {
  $ExistingPid = (Get-Content $PidFile -Raw).Trim()
  if ($ExistingPid -and (Get-Process -Id ([int]$ExistingPid) -ErrorAction SilentlyContinue)) {
    Write-Output "Local Gemma worker is already running (PID $ExistingPid)."
    exit 0
  }
  Remove-Item $PidFile -Force -ErrorAction SilentlyContinue
}

# Enforce CPU-only safe Ollama settings (i5-5200U / AMD R5 M330 Vulkan crash guard).
$env:OLLAMA_VULKAN = "0"
$env:GGML_VK_VISIBLE_DEVICES = "-1"
$env:OLLAMA_CONTEXT_LENGTH = "4096"
$env:OLLAMA_KEEP_ALIVE = "5m"
$env:OLLAMA_NUM_PARALLEL = "1"

# Check if Ollama HTTP API is already listening; start `ollama serve` if not.
$OllamaReady = $false
try {
  $null = Invoke-RestMethod -Uri "http://127.0.0.1:11434/api/tags" -TimeoutSec 2
  $OllamaReady = $true
} catch {
  Write-Output "Starting Ollama server (CPU-only safe mode)..."
  Start-Process -FilePath "ollama" -ArgumentList "serve" -WindowStyle Hidden | Out-Null
  for ($i = 0; $i -lt 15; $i++) {
    Start-Sleep -Seconds 1
    try {
      $null = Invoke-RestMethod -Uri "http://127.0.0.1:11434/api/tags" -TimeoutSec 2
      $OllamaReady = $true
      break
    } catch {}
  }
}

if (-not $OllamaReady) {
  Write-Error "Ollama server did not come up on http://127.0.0.1:11434."
  exit 1
}

$WorkerScript = Join-Path $RepoRoot "scripts\local-gemma-worker.mjs"
$Proc = Start-Process -FilePath "node" `
  -ArgumentList @($WorkerScript) `
  -WorkingDirectory $RepoRoot `
  -RedirectStandardOutput $LogFile `
  -RedirectStandardError "$LogFile.err" `
  -WindowStyle Hidden `
  -PassThru

Set-Content -Path $PidFile -Value $Proc.Id
Start-Sleep -Seconds 2

if ($Proc.HasExited) {
  Write-Error "Worker exited immediately. Check $LogFile and $LogFile.err"
  exit 1
}

Write-Output "Local Gemma worker started (PID $($Proc.Id)). Log: $LogFile"
