# GitHub Push Instructions for CIMS_2

Your project is ready to push to GitHub! Follow these steps:

## Step 1: Create a New Repository on GitHub

1. Go to https://github.com/new
2. **Repository name**: `CIMS-2` (or your preferred name)
3. **Description**: "Inventory Management System - React Native + Expo with offline-first SQLite"
4. **Visibility**: Choose based on your preference:
   - **Private** (recommended): Only you and invited collaborators can see it
   - **Public**: Anyone can view it (but only you can push)
5. **Do NOT initialize** with README, license, or .gitignore (you already have them locally)
6. Click "Create repository"

## Step 2: Copy Your Repository URL

After creating the repo, GitHub will show you the URL. Copy either:
- **HTTPS** (easier, may prompt for credentials): `https://github.com/YOUR_USERNAME/CIMS-2.git`
- **SSH** (if you have SSH key configured): `git@github.com:YOUR_USERNAME/CIMS-2.git`

## Step 3: Add Remote & Push

Open PowerShell and run:

```powershell
cd C:\Users\Dell\CIMS_2

# Set default branch to main
git branch -M main

# Add GitHub as remote (replace with your actual URL)
git remote add origin https://github.com/YOUR_USERNAME/CIMS-2.git

# Push to GitHub
git push -u origin main
```

### Example with actual GitHub URL:
```powershell
cd C:\Users\Dell\CIMS_2
git branch -M main
git remote add origin https://github.com/delluser/CIMS-2.git
git push -u origin main
```

## Step 4: Verify Push

Check your GitHub repository at `https://github.com/YOUR_USERNAME/CIMS-2` — you should see all your files!

---

## Troubleshooting

### "Permission denied (publickey)"
- You're using SSH but don't have SSH key configured
- Solution: Use HTTPS URL instead, or set up SSH key: https://docs.github.com/en/authentication/connecting-to-github-with-ssh

### "Could not read Username for 'https://github.com': No such file or directory"
- Windows Credential Manager needs your GitHub credentials
- Solution: 
  1. Go to Control Panel → Credential Manager → Windows Credentials
  2. Add generic credential: `git:https://github.com`
  3. Username: your GitHub username
  4. Password: your personal access token (or password if enabled)

### "fatal: remote origin already exists"
- You already added the remote
- Solution: 
  ```powershell
  git remote remove origin
  # Then add it again with correct URL
  git remote add origin <your-url>
  ```

### "Everything up-to-date"
- Already pushed (check GitHub to verify)
- If needed, make a small change and commit: `git commit --allow-empty -m "test"`

---

## After Push: Using the Database Script

Once your repo is on GitHub, you can regularly pull the database from your device and commit it:

```powershell
cd C:\Users\Dell\CIMS_2
.\scripts\pull_and_push_db.ps1 -Type db
```

This will:
1. Pull `MySystemDB.db` from connected device/emulator
2. Save to `db_exports/MySystemDB.db`
3. Commit with timestamp: `chore(db): add latest MySystemDB.db - YYYY-MM-DD_HH-mm`
4. Push to GitHub

---

## What Was Committed

Your initial push includes:
- ✅ `App.js` - Main React Native app (2586 lines)
- ✅ `database.js` - SQLite connection & migrations
- ✅ `package.json` - Dependencies
- ✅ `README.md` - Comprehensive documentation
- ✅ `scripts/pull_and_push_db.ps1` - Database management script
- ✅ `scripts/README.md` - Database guide
- ✅ `app.json`, `eas.json`, `.gitignore` - Config files
- ✅ `db_exports/` - Folder for database snapshots

---

**Ready to push? Follow Steps 1-3 above!**
