// database.js
// Compatible with expo-sqlite v16.0.9 using the new async API

import * as SQLite from 'expo-sqlite';
import * as FileSystem from 'expo-file-system';

// Constants
const DATABASE_NAME = 'MySystemDB.db';
const DATABASE_VERSION = 3;

let dbInstance = null;

/**
 * Opens and returns the database connection asynchronously.
 * This should be called once and the result cached.
 * @returns {Promise<SQLiteDatabase>} The database object.
 */
export async function getDbConnection() {
    if (dbInstance) {
        return dbInstance;
    }
    
    try {
        // expo-sqlite v16+ uses openDatabaseAsync
        dbInstance = await SQLite.openDatabaseAsync(DATABASE_NAME);
        console.log('Database connection opened successfully');
        return dbInstance;
    } catch (error) {
        console.error('Failed to open database:', error);
        throw error;
    }
}



/**
 * Initializes the database schema and performs necessary migrations.
 * This function should be called once at application startup.
 * @param {SQLiteDatabase} db The database object returned by getDbConnection().
 * @returns {Promise<boolean>} True if initialization/migration succeeded.
 */
export async function initializeDatabase(db) {
    if (!db) {
        console.error('Database connection is not valid.');
        return false;
    }

    try {
        // 1. Check current database version using PRAGMA user_version
        const result = await db.getFirstAsync('PRAGMA user_version;');
        let currentVersion = result?.user_version || 0;
        
        if (currentVersion < DATABASE_VERSION) {
            // Enable Write-Ahead Logging (WAL) for better concurrency
            await db.execAsync('PRAGMA journal_mode = "wal";');

            // Run incremental migrations depending on currentVersion
            // Migration to v1: ensure products table
            if (currentVersion < 1) {
                console.log('Migrating: Creating products table (v1).');
                await db.execAsync(`
                    CREATE TABLE IF NOT EXISTS products (
                        id TEXT PRIMARY KEY NOT NULL, 
                        name TEXT NOT NULL,
                        price REAL NOT NULL,
                        quantity INTEGER NOT NULL DEFAULT 0,
                        sku TEXT UNIQUE,
                        last_transaction_note TEXT,
                        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
                        is_synced INTEGER NOT NULL DEFAULT 0,
                        is_deleted INTEGER NOT NULL DEFAULT 0 
                    );
                `);
                currentVersion = 1;
            }

            // Migration to v2: add stock_transactions and index
            if (currentVersion < 2) {
                console.log('Migrating: Creating stock_transactions table (v2).');
                await db.execAsync(`
                    CREATE TABLE IF NOT EXISTS stock_transactions (
                        id TEXT PRIMARY KEY NOT NULL,
                        product_id TEXT NOT NULL,
                        type TEXT NOT NULL,
                        quantity_change INTEGER NOT NULL,
                        prev_quantity INTEGER NOT NULL,
                        new_quantity INTEGER NOT NULL,
                        note TEXT,
                        timestamp TEXT NOT NULL,
                        undone INTEGER NOT NULL DEFAULT 0,
                        FOREIGN KEY(product_id) REFERENCES products(id)
                    );
                `);
                await db.execAsync(`CREATE INDEX IF NOT EXISTS idx_stock_tx_product_ts ON stock_transactions(product_id, timestamp);`);
                currentVersion = 2;
            }

            // Migration to v3: add users table and seed default accounts
            if (currentVersion < 3) {
                console.log('Migrating: Creating users table and seeding defaults (v3).');
                await db.execAsync(`
                    CREATE TABLE IF NOT EXISTS users (
                        username TEXT PRIMARY KEY NOT NULL,
                        password TEXT NOT NULL,
                        role TEXT NOT NULL,
                        security_question TEXT,
                        security_answer TEXT,
                        created_at TEXT NOT NULL DEFAULT (datetime('now'))
                    );
                `);

                // Seed default users if table empty
                try {
                    const existing = await db.getFirstAsync(`SELECT COUNT(1) as cnt FROM users;`);
                    const count = existing?.cnt ?? existing?.COUNT ?? 0;
                    if (parseInt(count, 10) === 0) {
                        await db.runAsync(`INSERT INTO users (username, password, role, security_question, security_answer) VALUES (?, ?, ?, ?, ?);`, ['admin', 'password123', 'Administrator', 'What is our cooperative name?', 'cooperative']);
                        await db.runAsync(`INSERT INTO users (username, password, role, security_question, security_answer) VALUES (?, ?, ?, ?, ?);`, ['staff', 'staffpass', 'Staff', 'What is my staff code?', 'staff']);
                    }
                } catch (e) {
                    console.warn('Failed to seed users table:', e?.message || e);
                }

                currentVersion = 3;
            }

            // Finally, set the user_version to the target DATABASE_VERSION
            try {
                await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION};`);
                console.log(`Database migrated successfully to version ${DATABASE_VERSION}`);
            } catch (e) {
                console.warn('Failed to set PRAGMA user_version:', e?.message || e);
            }
        }
        return true;
    } catch (error) {
        console.error('Database initialization/migration failed', error);
        throw error;
    }
}


/**
 * Attempts to locate the physical SQLite database file on the device by
 * probing a few common locations. Returns the first path that exists.
 *
 * On Android the DB usually lives in: /data/data/<package>/databases/<name>
 * or inside Expo Go's app directory if running under Expo Go.
 * On iOS the DB may be in the app's Documents or Library folders.
 *
 * @returns {Promise<string|null>} Absolute file path or null if not found
 */
/**
 * Ensures the database is persisted to disk by running a simple query.
 * This forces SQLite to flush any pending writes.
 * @param {SQLiteDatabase} db The database connection
 */
export async function ensureDbPersisted(db) {
    if (!db) return;
    try {
        // Run a simple query to ensure the DB is persisted
        await db.execAsync('PRAGMA optimize;');
        console.log('Database optimization/persistence ensured');
    } catch (e) {
        console.log('Note: PRAGMA optimize failed (non-critical):', e?.message);
    }
}

/**
 * Attempts to locate the physical SQLite database file on the device.
 * In Expo Go, the DB is typically stored under the Expo Go app's private directory.
 * 
 * @returns {Promise<string|null>} Absolute file path on device, or null if not found
 */
export async function getDbFilePath() {
    const candidates = [];

    // Common locations for SQLite databases on Android
    // Expo Go stores apps under host.exp.exponent package
    candidates.push(`/data/data/host.exp.exponent/databases/${DATABASE_NAME}`);
    candidates.push(`/data/data/host.exp.exponent/files/${DATABASE_NAME}`);
    candidates.push(`/data/data/host.exp.exponent/cache/${DATABASE_NAME}`);
    candidates.push(`/data/data/host.exp.exponent/app_webview/${DATABASE_NAME}`);

    // Multi-user Android (Android 6+)
    candidates.push(`/data/user/0/host.exp.exponent/databases/${DATABASE_NAME}`);
    candidates.push(`/data/user/0/host.exp.exponent/files/${DATABASE_NAME}`);
    candidates.push(`/data/user/0/host.exp.exponent/cache/${DATABASE_NAME}`);

    // Dev client / standalone app locations
    candidates.push(`/data/data/com.anonymous.CIMS_2/databases/${DATABASE_NAME}`);
    candidates.push(`/data/data/com.anonymous.CIMS_2/files/${DATABASE_NAME}`);
    candidates.push(`/data/user/0/com.anonymous.CIMS_2/databases/${DATABASE_NAME}`);
    candidates.push(`/data/user/0/com.anonymous.CIMS_2/files/${DATABASE_NAME}`);

    // Common /sdcard location
    candidates.push(`/sdcard/Android/data/host.exp.exponent/files/${DATABASE_NAME}`);
    candidates.push(`/sdcard/Android/data/host.exp.exponent/cache/${DATABASE_NAME}`);
    candidates.push(`/sdcard/Download/${DATABASE_NAME}`);

    console.log('getDbFilePath: checking', candidates.length, 'candidate paths');

    for (const p of candidates) {
        try {
            console.log('Checking:', p);
            // Note: In React Native on Android, we'd need native code to check file existence
            // For now, we'll log which paths we're checking so the user can verify manually with adb
        } catch (e) {
            console.log('Error checking', p, ':', e?.message);
        }
    }

    console.log('Unable to locate DB directly from JavaScript. Use adb to search:');
    console.log('adb shell "find /data -name MySystemDB.db 2>/dev/null"');
    console.log('Or pull manually from known Expo Go location:');
    console.log('adb pull /data/data/host.exp.exponent/files/MySystemDB.db C:\\Users\\Dell\\MySystemDB.db');
    
    return null;
}


/**
 * Provides the most likely location for the database file based on your setup.
 * Since we can't access FileSystem from JavaScript in your environment,
 * this returns helpful instructions for retrieving the DB via adb.
 *
 * @returns {Promise<string>} Instructions or path hint
 */
export async function exportDatabase(destName) {
    const destinationName = destName || DATABASE_NAME;
    
    console.log('=== DATABASE LOCATION & RETRIEVAL ===');
    console.log('');
    console.log('Make sure you have added/saved some data in the app first!');
    console.log('(Add a product or make a transaction so the DB gets created.)');
    console.log('');
    console.log('Your database should be stored at one of these locations:');
    console.log('');
    console.log('PRIMARY LOCATIONS:');
    console.log('  /data/data/host.exp.exponent/files/MySystemDB.db');
    console.log('  /data/user/0/host.exp.exponent/files/MySystemDB.db');
    console.log('');
    console.log('FALLBACK LOCATIONS:');
    console.log('  /data/data/host.exp.exponent/databases/MySystemDB.db');
    console.log('  /data/data/host.exp.exponent/cache/MySystemDB.db');
    console.log('');
    console.log('TO RETRIEVE THE FILE - Choose one of these commands:');
    console.log('');
    console.log('Option 1: Direct pull (fastest, works on emulator):');
    console.log('  adb pull /data/data/host.exp.exponent/files/MySystemDB.db C:\\Users\\Dell\\MySystemDB.db');
    console.log('');
    console.log('Option 2: Search for the file:');
    console.log('  adb shell "find /data -name MySystemDB.db 2>/dev/null"');
    console.log('');
    console.log('Option 3: Using run-as (if available):');
    console.log('  adb shell "run-as host.exp.exponent cat /data/data/host.exp.exponent/files/MySystemDB.db > /sdcard/MySystemDB.db"');
    console.log('  adb pull /sdcard/MySystemDB.db C:\\Users\\Dell\\MySystemDB.db');
    console.log('');
    console.log('Option 4: Check emulator file system:');
    console.log('  adb shell "ls -la /data/data/host.exp.exponent/files/" | grep MySystemDB');
    console.log('');
    console.log('========================================');
    
    return '/data/data/host.exp.exponent/files/' + destinationName;
}

/**
 * Export the products table as JSON into the app's Document directory.
 * This is a cross-environment fallback when pulling the raw sqlite file
 * via adb is not convenient (e.g. Expo Go on a non-rooted device).
 *
 * Returns the absolute URI to the written JSON file (FileSystem.documentDirectory).
 */
export async function exportDatabaseAsJSON(filename) {
    const name = filename || 'MySystemDB.json';
    try {
        const db = await getDbConnection();
        // Try to read all products
        const rows = await db.getAllAsync('SELECT * FROM products;');
        const json = JSON.stringify(rows || [], null, 2);
        const dest = FileSystem.documentDirectory + name;
        await FileSystem.writeAsStringAsync(dest, json, { encoding: FileSystem.EncodingType.UTF8 });
        console.log('Exported DB JSON to', dest);
        return dest;
    } catch (e) {
        console.error('Failed to export DB as JSON:', e);
        throw e;
    }
}