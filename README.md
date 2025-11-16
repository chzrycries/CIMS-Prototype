# CIMS 2 - Inventory Management System

A modern React Native + Expo inventory management application with offline-first SQLite database, real-time sync capability, and professional UI/UX.

## Features

✅ **Offline-First Architecture**
- Local SQLite database (expo-sqlite v16.0.9 async API)
- Works seamlessly without internet connection
- Automatic sync when network is restored

✅ **Core Inventory Operations**
- Add, edit, and delete products
- Track inventory levels with low-stock warnings
- Record stock transactions (receipt, sale, loss, adjustments, count)
- SKU generation and product search/filtering

✅ **User Authentication**
- Role-based login (Admin / Staff)
- Session management with logout capability

✅ **Data Synchronization**
- Background sync service with network detection
- Upload local changes to remote server
- Download remote updates to local database
- Conflict resolution with last-write-wins strategy

✅ **Professional UI/UX**
- Modern design system with enhanced colors and typography
- Smooth animations and transitions
- Responsive layouts optimized for mobile
- Dark/light mode support (expandable)
- Accessible touch targets (44x44dp minimum)

## Technology Stack

- **Framework**: React Native 0.81.5 + Expo 54.0.20
- **Database**: expo-sqlite v16.0.9 (async API)
- **Navigation**: React Native screen switching
- **State Management**: React hooks (useState, useRef, useCallback, useEffect)
- **Styling**: React Native StyleSheet
- **Networking**: @react-native-community/netinfo (network detection)
- **File System**: expo-file-system (exports and sharing)
- **ID Generation**: react-native-uuid
- **Sharing**: expo-sharing (native share dialog)

## Project Structure

```
CIMS_2/
├── App.js                  # Main application component (2586 lines)
├── database.js             # SQLite connection, migrations, exports
├── package.json            # Dependencies and scripts
├── app.json                # Expo app configuration
├── eas.json                # EAS Build configuration (optional)
├── scripts/
│   ├── pull_and_push_db.ps1  # PowerShell: pull DB from device & push to git
│   └── README              # Scripts documentation
├── db_exports/             # Database file snapshots (committed to repo)
│   └── MySystemDB.db       # Latest database export
├── android/                # Android native build files (not committed)
├── ios/                    # iOS native build files (not committed)
└── assets/                 # App icon and splash screen assets
```

## Getting Started

### Prerequisites

- Node.js 16+ and npm or yarn
- Expo CLI: `npm install -g expo-cli`
- Android emulator or physical device with Expo Go app (or development client)

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/yourusername/CIMS_2.git
   cd CIMS_2
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm start
   # or
   npx expo start
   ```

4. Open in Expo Go:
   - iOS: Press `i` to open in iOS simulator (requires macOS)
   - Android: Press `a` to open in Android emulator
   - QR Code: Scan with your device's camera (requires Expo Go app)

### Quick Test

**Demo Credentials:**
- **Admin**: username: `admin`, password: `password123`
- **Staff**: username: `staff`, password: `staffpass`

## Database Management

### Export & Retrieve Database

The database is automatically synchronized and committed to the `db_exports/` folder on your repo.

To manually pull the latest database from a connected device/emulator and commit to git:

**PowerShell (Windows):**
```powershell
# Pull sqlite database file
.\scripts\pull_and_push_db.ps1 -Type db

# Or pull JSON export (if you exported to /sdcard)
.\scripts\pull_and_push_db.ps1 -Type json

# Pull from specific path
.\scripts\pull_and_push_db.ps1 -Type db -RemotePath "/data/user/0/host.exp.exponent/files/MySystemDB.db"
```

See `scripts/README` for detailed usage and troubleshooting.

### Database Schema

**Products Table:**
```sql
CREATE TABLE products (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    price REAL NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 0,
    sku TEXT UNIQUE,
    last_transaction_note TEXT,
    updated_at TEXT NOT NULL,
    is_synced INTEGER NOT NULL DEFAULT 0,
    is_deleted INTEGER NOT NULL DEFAULT 0
);
```

## UI/UX Features

### Modern Design System

**Color Palette:**
- Primary Blue (#2563EB) - Main actions and focus
- Accent Green (#10B981) - Success and synced state
- Dark Blue (#1E40AF) - Headers and text contrast
- Error Red (#EF4444) - Destructive actions and warnings
- Warning Orange (#F59E0B) - Pending sync state
- Grays (#F3F4F6 to #6B7280) - Text hierarchy and borders
- Pure White (#FFFFFF) - Clean backgrounds

**Typography:**
- Font weights: 500–800 for clear visual hierarchy
- Consistent spacing: 14-16px padding, 8px gaps
- Border radius: 12-14px for modern appearance
- Shadows: Enhanced depth with iOS and Android platforms

### Screens

1. **Login Screen** - Role-based authentication
2. **Inventory Summary** - Dashboard with stats and quick actions
3. **Inventory List** - Searchable product list with filters
4. **Add/Edit Product** - Form for product management with validation
5. **Stock Operations** - 5 transaction types (Receipt, Sale, Loss, Manual Adjustment, Count)

### Key Components

- **ProductCard** - Displays product with sync status and quick actions
- **ProductSelector** - Search and select products for transactions
- **FilterChips** - Categorize products (All, Low Stock, Pending Sync)
- **Menu** - Side navigation with user info and logout
- **FAB** - Floating action button for quick operations

## Development

### Code Standards

- ESLint configured (extend if needed in future)
- Async/await pattern for database operations
- useCallback for performance optimization
- Consistent error handling with console logging

### Common Tasks

**Reload the app:**
- In terminal: Press `r` to reload
- In device: Shake phone and select "Reload"

**View console logs:**
- In Expo: Press `j` to open debugger
- USB device: `adb logcat | grep React`

**Clear cache:**
```bash
npm start -- --clear
# or
expo start -c
```

## Sync & Offline Features

The app automatically:
- Detects network status via NetInfo
- Uploads local changes when online
- Downloads remote updates
- Marks products as synced/pending
- Handles conflicts with last-write-wins strategy

Mock API calls simulate a 1-2 second backend response. Replace with real endpoints in production.

## Database Export & Backup

The `db_exports/` folder contains periodic snapshots of `MySystemDB.db` committed to git:
- Pull latest DB from device with `scripts/pull_and_push_db.ps1`
- Backup and version control via git commits
- Share or analyze database snapshots

⚠️ **Security Note:** Database files may contain sensitive product/user data. If you push to a public repo, consider:
- Adding `db_exports/` to `.gitignore` to prevent accidental commits
- Using a private repository for development
- Removing sensitive data before public sharing

## Troubleshooting

**App won't start:**
- Ensure Expo CLI is installed: `npm install -g expo-cli`
- Clear cache: `npm start -- --clear`
- Reinstall dependencies: `rm -r node_modules && npm install`

**Database errors:**
- Check that data was added before exporting
- Use `adb shell` to verify DB file exists on device
- Restart app to force database reinitialization

**Sync not working:**
- Verify network is connected (check status in menu)
- Ensure mock backend responses are configured
- Check console logs for API errors

**Can't access database file:**
- Use the `pull_and_push_db.ps1` script (Windows PowerShell)
- Or manually pull with adb: `adb pull /data/data/host.exp.exponent/files/MySystemDB.db`
- See `scripts/README` for detailed adb commands

## Future Enhancements

- [ ] Loading states and skeleton screens
- [ ] Empty state illustrations
- [ ] Smooth screen transitions
- [ ] Advanced animations (Reanimated)
- [ ] Push notifications
- [ ] Barcode scanner integration
- [ ] Photo attachments for products
- [ ] Multi-language support
- [ ] Dark mode toggle
- [ ] Reporting and analytics dashboard

## License

This project is provided as-is for inventory management purposes.

## Support

For issues, feature requests, or contributions, please open an issue or submit a pull request on GitHub.

---

**Version**: 1.0.0  
**Last Updated**: November 16, 2025  
**Maintainer**: Development Team
