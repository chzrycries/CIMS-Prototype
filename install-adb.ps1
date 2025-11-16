# Install ADB Script
# Downloads and installs Android platform-tools (adb)

param(
    [string]$InstallPath = "C:\Android\platform-tools"
)

Write-Host "Installing Android Platform Tools (adb)..." -ForegroundColor Cyan

# Create install directory
if (-not (Test-Path $InstallPath)) {
    New-Item -ItemType Directory -Path $InstallPath -Force | Out-Null
    Write-Host "Created directory: $InstallPath"
}

# Download URL
$url = "https://dl.google.com/android/repository/platform-tools-latest-windows.zip"
$zipPath = "$env:TEMP\platform-tools.zip"
$extractPath = "$env:TEMP\platform-tools-extracted"

Write-Host "Downloading from: $url" -ForegroundColor Yellow

try {
    # Download with retry logic
    $maxRetries = 3
    $retryCount = 0
    $downloaded = $false
    
    while ($retryCount -lt $maxRetries -and -not $downloaded) {
        try {
            [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
            $webClient = New-Object System.Net.WebClient
            $webClient.DownloadFile($url, $zipPath)
            $downloaded = $true
            Write-Host "✓ Downloaded successfully" -ForegroundColor Green
        }
        catch {
            $retryCount++
            if ($retryCount -lt $maxRetries) {
                Write-Host "Download attempt $retryCount failed, retrying..." -ForegroundColor Yellow
                Start-Sleep -Seconds 2
            }
        }
    }
    
    if (-not $downloaded) {
        throw "Failed to download after $maxRetries attempts"
    }
    
    # Verify download
    if (-not (Test-Path $zipPath)) {
        throw "Download file not found"
    }
    
    $zipSize = (Get-Item $zipPath).Length / 1MB
    Write-Host "Zip file size: $([math]::Round($zipSize, 2)) MB" -ForegroundColor Green
    
    # Extract
    Write-Host "Extracting..." -ForegroundColor Yellow
    if (Test-Path $extractPath) {
        Remove-Item $extractPath -Recurse -Force
    }
    Expand-Archive -Path $zipPath -DestinationPath $extractPath -Force
    Write-Host "✓ Extracted" -ForegroundColor Green
    
    # Move to install location
    Write-Host "Moving to $InstallPath..." -ForegroundColor Yellow
    $sourcePath = Join-Path $extractPath "platform-tools"
    if (Test-Path $sourcePath) {
        Get-ChildItem $sourcePath | ForEach-Object {
            Copy-Item -Path $_.FullName -Destination $InstallPath -Recurse -Force
        }
        Write-Host "✓ Moved files to $InstallPath" -ForegroundColor Green
    }
    
    # Verify adb.exe exists
    $adbPath = Join-Path $InstallPath "adb.exe"
    if (Test-Path $adbPath) {
        Write-Host "✓ adb.exe found at: $adbPath" -ForegroundColor Green
        
        # Add to PATH
        Write-Host "Adding to system PATH..." -ForegroundColor Yellow
        $currentPath = [Environment]::GetEnvironmentVariable("PATH", "Machine")
        if ($currentPath -notlike "*$InstallPath*") {
            [Environment]::SetEnvironmentVariable(
                "PATH",
                "$currentPath;$InstallPath",
                "Machine"
            )
            Write-Host "✓ Added to system PATH" -ForegroundColor Green
        }
        
        # Test adb
        Write-Host "Testing adb..." -ForegroundColor Yellow
        & $adbPath version | Select-Object -First 1
        Write-Host "✓ adb is working!" -ForegroundColor Green
    }
    else {
        throw "adb.exe not found after extraction"
    }
    
    # Cleanup
    Remove-Item $zipPath -Force -ErrorAction SilentlyContinue
    Remove-Item $extractPath -Recurse -Force -ErrorAction SilentlyContinue
    
    Write-Host ""
    Write-Host "═══════════════════════════════════════════" -ForegroundColor Cyan
    Write-Host "✓ Installation complete!" -ForegroundColor Green
    Write-Host "═══════════════════════════════════════════" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "adb location: $adbPath" -ForegroundColor Green
    Write-Host "Added to PATH: $InstallPath" -ForegroundColor Green
    Write-Host ""
    Write-Host "You may need to restart PowerShell for PATH changes to take effect."
}
catch {
    Write-Host "✗ Installation failed: $_" -ForegroundColor Red
    exit 1
}
