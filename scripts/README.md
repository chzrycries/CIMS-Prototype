# Database Management Scripts

## pull_and_push_db.ps1

Automated PowerShell script to pull the app database (or JSON export) from a connected Android device/emulator and commit it to your git repository.

### Prerequisites

- **Windows PowerShell 5.1+** (or PowerShell Core 7+)
- **adb** (Android Debug Bridge) - install via Android platform-tools
- **git** - already installed on your machine
- Execution policy: `Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser` (if needed)

### Usage

Open PowerShell in the repo root and run:

```powershell
# Pull sqlite database and commit to git
.\scripts\pull_and_push_db.ps1 -Type db

# Pull JSON export instead
.\scripts\pull_and_push_db.ps1 -Type json

# Pull from a specific remote path
.\scripts\pull_and_push_db.ps1 -Type db -RemotePath "/data/user/0/host.exp.exponent/files/MySystemDB.db"
```

### What the Script Does

1. **Validates** that `adb` and `git` are available on your PATH
2. **Attempts to pull** the database from common device locations:
   - `/data/data/host.exp.exponent/files/MySystemDB.db` (Expo Go default)
   - `/data/user/0/host.exp.exponent/files/MySystemDB.db` (multi-user Android)
   - `/data/data/com.anonymous.CIMS_2/databases/MySystemDB.db` (standalone build)
   - `/sdcard/` locations (if copied there)
3. **Saves** the pulled file to `db_exports/` folder
4. **Commits** the file with timestamp to git: `chore(db): add latest MySystemDB.db - YYYY-MM-DD_HH-mm`
5. **Pushes** the commit to your configured git remote

### Examples

**Scenario 1: Pull from emulator (easiest)**
```powershell
# Start your Android emulator, run the app, add some data
# Then:
.\scripts\pull_and_push_db.ps1 -Type db
# Result: MySystemDB.db copied to db_exports/ and committed to git
```

**Scenario 2: Pull JSON export**
```powershell
# If you manually exported JSON to /sdcard via the app
.\scripts\pull_and_push_db.ps1 -Type json
# Result: MySystemDB.json copied to db_exports/ and committed
```

**Scenario 3: Search for file first, then pull**
```powershell
# Unsure where the DB is stored?
adb shell "find /data -name MySystemDB.db 2>/dev/null"
# Note the path, e.g., /data/user/0/host.exp.exponent/files/MySystemDB.db
# Then pull from that specific path:
.\scripts\pull_and_push_db.ps1 -Type db -RemotePath "/data/user/0/host.exp.exponent/files/MySystemDB.db"
```

### Troubleshooting

#### "adb not found in PATH"
- Ensure Android platform-tools are installed
- Add `C:\Android\platform-tools` to your PATH via:
  ```powershell
  setx PATH "$($env:PATH);C:\Android\platform-tools"
  # Then restart PowerShell
  ```

#### "git not found in PATH"
- Reinstall or verify Git is installed: `git --version`
- Add Git's bin folder to PATH if needed

#### "File not found" error on pull
- The script auto-probes common locations; if all fail, it prompts you to search:
  ```powershell
  adb shell "find /data -name MySystemDB.db 2>/dev/null"
  # Copy the result path and use -RemotePath parameter
  ```

#### "Permission denied" on device
- Emulator: typically has full access; ensure emulator is running
- Physical device: requires root or `run-as` permission (rare on Expo Go)
- Workaround: export JSON via the app UI and save to `/sdcard/`, then pull JSON

#### "Nothing to commit"
- The pulled file may be identical to what's already in `db_exports/`
- Script exits gracefully; safe to ignore

#### "Push failed"
- Verify git remote is configured: `git remote -v`
- Check authentication: `git push -u origin main` (may prompt for credentials)
- On Windows, use Git Credential Manager or SSH key if configured

### Security & Best Practices

⚠️ **Important**: Database files can contain sensitive product and user data.

1. **Private Repository**: Keep your repo private during development if using `db_exports/` folder
2. **Gitignore Option**: If you don't want to commit DB snapshots, add to `.gitignore`:
   ```
   db_exports/
   ```
3. **Data Sanitization**: Before making the repo public, remove or anonymize test data
4. **Branch Strategy**: Consider creating a separate `debug` branch for DB commits
5. **Credentials**: Never commit `.env` files or hardcoded passwords (already in `.gitignore`)

### Manual Alternative (No Script)

If you prefer to pull and commit manually:

```powershell
# 1. Pull directly
adb pull /data/data/host.exp.exponent/files/MySystemDB.db db_exports/MySystemDB.db

# 2. Check the file
ls db_exports/

# 3. Commit manually
git add db_exports/MySystemDB.db
git commit -m "chore(db): add MySystemDB.db snapshot"
git push
```

---

**Last Updated**: November 16, 2025
