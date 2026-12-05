# Patrol chain wrapper for Windows Task Scheduler.
#
# Runs the local-only patrol chain in order:
#   patrol:sources -> patrol:record -> patrol:sync
# and stops at the first failing step (exit code is logged and returned).
#
# Logs: var/patrol/scheduled-<yyyyMMdd>.log (local time, UTF-8, appended).
#
# Usage:
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts\patrol-scheduled.ps1

$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'

# Child processes (python/node) write UTF-8; PowerShell 5.1 decodes native
# stdout/stderr with the console code page by default, which mangles Chinese.
try {
  $consoleUtf8 = New-Object System.Text.UTF8Encoding($false)
  [Console]::OutputEncoding = $consoleUtf8
  $OutputEncoding = $consoleUtf8
} catch {
  # No console attached; PYTHONIOENCODING still keeps python readable.
}

$repoRoot = Split-Path -Parent $PSScriptRoot
$logDir = Join-Path $repoRoot 'var\patrol'
$logPath = Join-Path $logDir ('scheduled-' + (Get-Date -Format 'yyyyMMdd') + '.log')
New-Item -ItemType Directory -Force -Path $logDir | Out-Null

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$writer = New-Object System.IO.StreamWriter($logPath, $true, $utf8NoBom)
$writer.AutoFlush = $true

function Write-Log {
  param([string]$Message)
  $writer.WriteLine(('[{0}] {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $Message))
}

function Resolve-CommandPath {
  param([string]$Name, [string[]]$Fallbacks = @())
  $found = Get-Command $Name -ErrorAction SilentlyContinue
  if ($found) { return $found.Source }
  foreach ($candidate in $Fallbacks) {
    if ($candidate -and (Test-Path -LiteralPath $candidate)) { return $candidate }
  }
  return $null
}

$docker = Resolve-CommandPath -Name 'docker' -Fallbacks @(
  (Join-Path $env:ProgramFiles 'Docker\Docker\resources\bin\docker.exe')
)
$node = Resolve-CommandPath -Name 'node' -Fallbacks @(
  (Join-Path $env:ProgramFiles 'nodejs\node.exe')
)
$python = Resolve-CommandPath -Name 'python' -Fallbacks @(
  (Join-Path $env:LOCALAPPDATA 'Programs\Python\Python313\python.exe')
)
$pnpm = Resolve-CommandPath -Name 'pnpm.cmd'
$corepack = $null
if ($node) {
  $corepack = Join-Path (Split-Path -Parent $node) 'corepack.cmd'
  if (-not (Test-Path -LiteralPath $corepack)) { $corepack = Resolve-CommandPath -Name 'corepack.cmd' }
}

# The scheduler does not necessarily inherit the interactive PATH; put the
# resolved tool directories in front so pnpm's child processes find them.
foreach ($tool in @($docker, $node, $python)) {
  if ($tool) {
    $dir = Split-Path -Parent $tool
    if ($env:PATH -notlike "*$dir*") { $env:PATH = $dir + ';' + $env:PATH }
  }
}

# --- environment -----------------------------------------------------------
$env:PATROL_LIVE_AUTHORIZED = '1'   # capture authorization
$env:PATROL_LOCAL_WRITE = '1'       # operational-table write authorization
$env:PYTHONIOENCODING = 'utf-8'
$env:PYTHONUTF8 = '1'
$env:NODE_ENV = 'development'       # patrol refuses production

$noProxyHosts = 'localhost,127.0.0.1,::1'
$env:NO_PROXY = (@($noProxyHosts, $env:NO_PROXY) -join ',' -split ',' | Where-Object { $_ } | Select-Object -Unique) -join ','
$env:no_proxy = $env:NO_PROXY

if (-not $env:DATABASE_URL) {
  $envFile = Join-Path $repoRoot '.env'
  if (Test-Path -LiteralPath $envFile) {
    $line = Get-Content -LiteralPath $envFile |
      Where-Object { $_ -match '^\s*DATABASE_URL\s*=' } |
      Select-Object -First 1
    if ($line) { $env:DATABASE_URL = ($line -split '=', 2)[1].Trim().Trim('"').Trim("'") }
  }
}
if (-not $env:DATABASE_URL) {
  $env:DATABASE_URL = 'postgresql://postgres@127.0.0.1:55432/qualification_media'
}

$container = 'jpqm-pg18'
$exitCode = 0

try {
  Write-Log '============================================================'
  Write-Log ("patrol run start | user={0} | host={1} | cwd={2}" -f $env:USERNAME, $env:COMPUTERNAME, $repoRoot)
  Write-Log ("env: NODE_ENV={0} DATABASE_URL={1} NO_PROXY={2}" -f $env:NODE_ENV, $env:DATABASE_URL, $env:NO_PROXY)

  if (-not $docker) {
    Write-Log 'FATAL: docker not found; cannot check the local database container'
    $exitCode = 127
    exit $exitCode
  }
  if (-not $pnpm -and -not $corepack) {
    Write-Log 'FATAL: neither pnpm nor corepack found; cannot run the patrol chain'
    $exitCode = 127
    exit $exitCode
  }

  # --- ensure the local database container is up ---------------------------
  $running = (& $docker inspect -f '{{.State.Running}}' $container 2>&1)
  if ($LASTEXITCODE -ne 0) {
    Write-Log ("FATAL: container {0} not found: {1}" -f $container, ($running | Out-String).Trim())
    $exitCode = 1
    exit $exitCode
  }
  if (($running | Out-String).Trim() -ne 'true') {
    Write-Log ("container {0} is stopped; starting it" -f $container)
    & $docker start $container 2>&1 | ForEach-Object { $writer.WriteLine($_) }
    if ($LASTEXITCODE -ne 0) {
      Write-Log ("FATAL: docker start {0} failed with exit {1}" -f $container, $LASTEXITCODE)
      $exitCode = $LASTEXITCODE
      exit $exitCode
    }
  } else {
    Write-Log ("container {0} already running" -f $container)
  }

  $deadline = (Get-Date).AddSeconds(60)
  $ready = $false
  while ((Get-Date) -lt $deadline) {
    & $docker exec $container pg_isready -U postgres -d qualification_media *> $null
    if ($LASTEXITCODE -eq 0) { $ready = $true; break }
    Start-Sleep -Seconds 2
  }
  if (-not $ready) {
    Write-Log ("FATAL: {0} did not become ready within 60s" -f $container)
    $exitCode = 1
    exit $exitCode
  }
  Write-Log ("container {0} is ready" -f $container)

  # --- run the chain -------------------------------------------------------
  $steps = @('patrol:sources', 'patrol:record', 'patrol:sync')
  foreach ($step in $steps) {
    Write-Log ("---- START {0} ----" -f $step)
    if ($pnpm) {
      & $pnpm run $step 2>&1 | ForEach-Object { $writer.WriteLine($_) }
    } else {
      & $corepack pnpm run $step 2>&1 | ForEach-Object { $writer.WriteLine($_) }
    }
    $code = $LASTEXITCODE
    if ($code -ne 0) {
      Write-Log ("---- FAILED {0} exit={1}; stopping the chain ----" -f $step, $code)
      $exitCode = $code
      exit $exitCode
    }
    Write-Log ("---- OK {0} ----" -f $step)
  }

  Write-Log 'patrol run finished: all three steps succeeded'
} catch {
  Write-Log ("FATAL: unhandled error: {0}" -f ($_ | Out-String).Trim())
  $exitCode = 1
} finally {
  Write-Log ("patrol run end | exit={0}" -f $exitCode)
  $writer.Dispose()
}

exit $exitCode
