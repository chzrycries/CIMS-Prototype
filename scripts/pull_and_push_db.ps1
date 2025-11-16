<#
PowerShell helper: Pull the app database from a connected Android device/emulator and commit it to git.

Usage examples:
  # Pull sqlite DB from common locations and commit
  .\pull_and_push_db.ps1 -Type db

  # Pull JSON export (if you used in-app exportDatabaseAsJSON -> wrote to /sdcard or documentDirectory)
  .\pull_and_push_db.ps1 -Type json

  # Pull from a specific remote path then commit
  .\pull_and_push_db.ps1 -Type db -RemotePath "/data/data/host.exp.exponent/files/MySystemDB.db"

Notes:
- This script requires 'adb' and 'git' available on your PATH.
- It assumes you want to commit the pulled file into a folder named 'db_exports' at the repo root.
- Be very careful: committing DB files may expose sensitive data. Review and add `db_exports/` to `.gitignore` if you do NOT want to push.
- The script performs `git add`, `git commit`, and `git push` using your local git config/credentials.
#>

param(
    [ValidateSet('db','json')]
    [string]$Type = 'db',
    [string]$RemotePath = ''
)

function Fail($msg) {
    Write-Error $msg
    exit 1
}

if (-not (Get-Command adb -ErrorAction SilentlyContinue)) {
    Fail "adb not found in PATH. Install Android platform-tools and ensure 'adb' is available."
}
if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    Fail "git not found in PATH. Install git and ensure it's available."
}

$repoRoot = (Get-Location).ProviderPath
$exportDir = Join-Path $repoRoot 'db_exports'
if (-not (Test-Path $exportDir)) { New-Item -ItemType Directory -Path $exportDir | Out-Null }

$dest = ''

if ($Type -eq 'db') {
    if ($RemotePath -ne '') {
        $tryPaths = @($RemotePath)
    } else {
        $tryPaths = @(
            '/data/data/host.exp.exponent/files/MySystemDB.db',
            '/data/user/0/host.exp.exponent/files/MySystemDB.db',
            '/data/data/com.anonymous.CIMS_2/databases/MySystemDB.db',
            '/sdcard/MySystemDB.db',
            '/sdcard/Download/MySystemDB.db'
        )
    }

    $pulled = $false
    foreach ($p in $tryPaths) {
        Write-Host "Attempting adb pull $p ..."
        $dest = Join-Path $exportDir 'MySystemDB.db'
        & adb pull $p $dest
        if ($LASTEXITCODE -eq 0 -and (Test-Path $dest)) {
            Write-Host "Successfully pulled to $dest"
            $pulled = $true
            break
        } else {
            Write-Host "Not found at: $p"
        }
    }

    if (-not $pulled) {
        Write-Host "Could not pull DB from common locations. Searching device for file name..."
        $search = & adb shell "find /data -name MySystemDB.db 2>/dev/null"
        Write-Host $search
        Fail "DB not pulled. If you see a path in the search results, rerun script with -RemotePath '<that path>'"
    }
} else {
    # json
    if ($RemotePath -ne '') {
        $remote = $RemotePath
    } else {
        $remote = '/sdcard/MySystemDB.json'
    }
    $dest = Join-Path $exportDir 'MySystemDB.json'
    Write-Host "Attempting adb pull $remote ..."
    & adb pull $remote $dest
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path $dest)) {
        Fail "Failed to pull JSON export. Ensure you exported JSON to a public path (e.g., /sdcard/) or provide -RemotePath"
    }
    Write-Host "Pulled JSON to $dest"
}

# Commit & push
Write-Host "Preparing git commit..."
Set-Location $repoRoot
& git add $dest
$time = Get-Date -Format 'yyyy-MM-dd_HH-mm'
$ext = if ($Type -eq 'db') { 'db' } else { 'json' }
$msg = "chore(db): add latest MySystemDB.$ext - $time"
& git commit -m $msg
if ($LASTEXITCODE -ne 0) {
    Write-Host "Nothing to commit or commit failed. Ensure there are changes to commit."
    exit 0
}

Write-Host "Pushing to remote..."
& git push
if ($LASTEXITCODE -eq 0) {
    Write-Host "Push succeeded. File available in repo under db_exports/"
} else {
    Write-Host "Push failed. Check your git remote and authentication."
}
