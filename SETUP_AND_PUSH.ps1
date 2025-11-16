# CIMS_2 GitHub Push Setup Script
# This script will initialize git (if needed) and prepare for GitHub push

Write-Host "╔════════════════════════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║  CIMS_2 GitHub Setup & Push Script                        ║" -ForegroundColor Cyan
Write-Host "╚════════════════════════════════════════════════════════════╝" -ForegroundColor Cyan
Write-Host ""

$projectPath = "C:\Users\Dell\CIMS_2"
Set-Location $projectPath

# Step 1: Check if .git exists
Write-Host "📋 Step 1: Checking git repository..." -ForegroundColor Yellow
if (Test-Path ".git") {
    Write-Host "✓ Git repository found!" -ForegroundColor Green
} else {
    Write-Host "✗ Git repository not found. Initializing..." -ForegroundColor Yellow
    git init
    git add .
    git commit -m "feat: initial CIMS_2 inventory app with database schema and modern UI"
    Write-Host "✓ Repository initialized and initial commit created!" -ForegroundColor Green
}

Write-Host ""

# Step 2: Check git configuration
Write-Host "📋 Step 2: Checking git configuration..." -ForegroundColor Yellow
$userName = git config --global user.name
$userEmail = git config --global user.email

if ([string]::IsNullOrEmpty($userName)) {
    Write-Host "⚠ Git user not configured globally. Setting up..." -ForegroundColor Yellow
    git config --global user.name "CIMS Developer"
    git config --global user.email "dev@cims.local"
    Write-Host "✓ Git user configured!" -ForegroundColor Green
} else {
    Write-Host "✓ Git configured as: $userName <$userEmail>" -ForegroundColor Green
}

Write-Host ""

# Step 3: Check for existing remote
Write-Host "📋 Step 3: Checking for existing GitHub remote..." -ForegroundColor Yellow
$remoteExists = git remote get-url origin 2>$null
if ($remoteExists -and $remoteExists -ne "") {
    Write-Host "✓ Remote already configured: $remoteExists" -ForegroundColor Green
    $addRemote = $false
} else {
    Write-Host "✗ No remote configured yet" -ForegroundColor Yellow
    $addRemote = $true
}

Write-Host ""

# Step 4: Show what will be pushed
Write-Host "📋 Step 4: Files to be pushed:" -ForegroundColor Yellow
git ls-files | ForEach-Object { Write-Host "  ✓ $_" -ForegroundColor Green }

Write-Host ""

# Step 5: Display instructions
Write-Host "╔════════════════════════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║  NEXT STEPS: Configure GitHub Remote                      ║" -ForegroundColor Cyan
Write-Host "╚════════════════════════════════════════════════════════════╝" -ForegroundColor Cyan

Write-Host ""
Write-Host "1️⃣  Create a new repository on GitHub:" -ForegroundColor White
Write-Host "   • Visit: https://github.com/new" -ForegroundColor Cyan
Write-Host "   • Name: CIMS-2" -ForegroundColor Cyan
Write-Host "   • Description: Inventory Management System - React Native + Expo" -ForegroundColor Cyan
Write-Host "   • Visibility: Private (recommended)" -ForegroundColor Cyan
Write-Host "   • DO NOT initialize with README/license (you already have them)" -ForegroundColor Cyan

Write-Host ""
Write-Host "2️⃣  After creating the repo, GitHub will show you a URL like:" -ForegroundColor White
Write-Host "   https://github.com/YOUR_USERNAME/CIMS-2.git" -ForegroundColor Yellow

Write-Host ""
Write-Host "3️⃣  Run these commands to push:" -ForegroundColor White
Write-Host "   git branch -M main" -ForegroundColor Yellow
Write-Host "   git remote add origin <YOUR_URL>" -ForegroundColor Yellow
Write-Host "   git push -u origin main" -ForegroundColor Yellow

Write-Host ""
Write-Host "📌 COPY & PASTE TEMPLATE:" -ForegroundColor Cyan
Write-Host ""
Write-Host "   git branch -M main" -ForegroundColor Gray
Write-Host "   git remote add origin https://github.com/YOUR_USERNAME/CIMS-2.git" -ForegroundColor Gray
Write-Host "   git push -u origin main" -ForegroundColor Gray

Write-Host ""
Write-Host "💡 TIP: Replace YOUR_USERNAME with your GitHub username" -ForegroundColor Green

Write-Host ""
Write-Host "✅ Once pushed, your database can be updated anytime with:" -ForegroundColor Green
Write-Host "   .\scripts\pull_and_push_db.ps1 -Type db" -ForegroundColor Cyan

Write-Host ""
