// database.js
// Compatible with expo-sqlite v16.0.9 using the new async API

import * as SQLite from 'expo-sqlite';
import * as FileSystem from 'expo-file-system';

// Constants
const DATABASE_NAME = 'MySystemDB.db';
const DATABASE_VERSION = 13;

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
                    } else {
                        // Ensure admin exists on older DBs — add if missing (non-destructive)
                        try {
                            const adminRow = await db.getFirstAsync(`SELECT username FROM users WHERE username = 'admin';`);
                            if (!adminRow) {
                                await db.runAsync(`INSERT OR REPLACE INTO users (username, password, role, security_question, security_answer) VALUES (?, ?, ?, ?, ?);`, ['admin', 'password123', 'Administrator', 'What is our cooperative name?', 'cooperative']);
                                console.log('Inserted fallback admin account (username: admin / password: password123)');
                            }
                        } catch (e) {
                            // ignore
                        }
                    }
                } catch (e) {
                    console.warn('Failed to seed users table:', e?.message || e);
                }

                currentVersion = 3;
            }

            // Migration to v4: add undo_entries table to persist per-product undo history
            if (currentVersion < 4) {
                console.log('Migrating: Creating undo_entries table (v4).');
                await db.execAsync(`
                    CREATE TABLE IF NOT EXISTS undo_entries (
                        id TEXT PRIMARY KEY NOT NULL,
                        product_id TEXT NOT NULL,
                        type TEXT NOT NULL,
                        prev_snapshot TEXT,
                        tx_id TEXT,
                        note TEXT,
                        timestamp TEXT NOT NULL,
                        undone INTEGER NOT NULL DEFAULT 0,
                        FOREIGN KEY(product_id) REFERENCES products(id)
                    );
                `);
                await db.execAsync(`CREATE INDEX IF NOT EXISTS idx_undo_product_ts ON undo_entries(product_id, timestamp);`);
                currentVersion = 4;
            }

            // Migration to v5: add sales and sale_items tables for recording sales/receipts
            if (currentVersion < 5) {
                console.log('Migrating: Creating sales and sale_items tables (v5).');
                await db.execAsync(`
                    CREATE TABLE IF NOT EXISTS sales (
                        id TEXT PRIMARY KEY NOT NULL,
                        timestamp TEXT NOT NULL,
                        total REAL NOT NULL DEFAULT 0,
                        cashier TEXT,
                        note TEXT,
                        is_synced INTEGER NOT NULL DEFAULT 0
                    );
                `);
                await db.execAsync(`
                    CREATE TABLE IF NOT EXISTS sale_items (
                        id TEXT PRIMARY KEY NOT NULL,
                        sale_id TEXT NOT NULL,
                        product_id TEXT NOT NULL,
                        quantity INTEGER NOT NULL,
                        price REAL NOT NULL,
                        FOREIGN KEY(sale_id) REFERENCES sales(id),
                        FOREIGN KEY(product_id) REFERENCES products(id)
                    );
                `);
                await db.execAsync(`CREATE INDEX IF NOT EXISTS idx_sales_ts ON sales(timestamp);`);
                currentVersion = 5;
            }

            // Migration to v6: suppliers table and add supplier_id to products
            if (currentVersion < 6) {
                console.log('Migrating: Creating suppliers table and adding supplier_id to products (v6).');
                await db.execAsync(`
                    CREATE TABLE IF NOT EXISTS suppliers (
                        id TEXT PRIMARY KEY NOT NULL,
                        name TEXT NOT NULL,
                        contact TEXT,
                        address TEXT,
                        notes TEXT,
                        created_at TEXT NOT NULL DEFAULT (datetime('now'))
                    );
                `);
                // Add supplier_id column to products if not present
                try {
                    await db.execAsync(`ALTER TABLE products ADD COLUMN supplier_id TEXT;`);
                } catch (e) {
                    // Older SQLite may throw if column exists — ignore
                }
                await db.execAsync(`CREATE INDEX IF NOT EXISTS idx_product_supplier ON products(supplier_id);`);
                currentVersion = 6;
            }

            // Migration to v7: add expiration_date column and expirations index
            if (currentVersion < 7) {
                console.log('Migrating: Adding expiration_date to products (v7).');
                try {
                    await db.execAsync(`ALTER TABLE products ADD COLUMN expiration_date TEXT;`);
                } catch (e) {
                    // ignore if exists
                }
                await db.execAsync(`CREATE INDEX IF NOT EXISTS idx_products_expiration ON products(expiration_date);`);
                currentVersion = 7;
            }

            // Migration to v8: add config (key/value) table for system settings
            if (currentVersion < 8) {
                console.log('Migrating: Creating config table (v8).');
                await db.execAsync(`
                    CREATE TABLE IF NOT EXISTS config (
                        key TEXT PRIMARY KEY NOT NULL,
                        value TEXT,
                        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
                    );
                `);
                currentVersion = 8;
            }

            // Migration to v9: add backups table for recording local backups
            if (currentVersion < 9) {
                console.log('Migrating: Creating backups table (v9).');
                await db.execAsync(`
                    CREATE TABLE IF NOT EXISTS backups (
                        id TEXT PRIMARY KEY NOT NULL,
                        path TEXT NOT NULL,
                        created_at TEXT NOT NULL DEFAULT (datetime('now'))
                    );
                `);
                currentVersion = 9;
            }

            // Migration to v10: add sync_queue for queued sync work management
            if (currentVersion < 10) {
                console.log('Migrating: Creating sync_queue (v10).');
                await db.execAsync(`
                    CREATE TABLE IF NOT EXISTS sync_queue (
                        id TEXT PRIMARY KEY NOT NULL,
                        item_type TEXT NOT NULL,
                        item_id TEXT NOT NULL,
                        action TEXT NOT NULL,
                        payload TEXT,
                        status TEXT NOT NULL DEFAULT 'PENDING',
                        created_at TEXT NOT NULL DEFAULT (datetime('now'))
                    );
                `);
                await db.execAsync(`CREATE INDEX IF NOT EXISTS idx_sync_queue_status ON sync_queue(status);`);
                currentVersion = 10;
            }

            // Migration to v11: anomalies table for detected inventory anomalies / flags
            if (currentVersion < 11) {
                console.log('Migrating: Creating anomalies table (v11).');
                await db.execAsync(`
                    CREATE TABLE IF NOT EXISTS anomalies (
                        id TEXT PRIMARY KEY NOT NULL,
                        product_id TEXT NOT NULL,
                        type TEXT NOT NULL,
                        score REAL NOT NULL DEFAULT 0,
                        details TEXT,
                        resolved INTEGER NOT NULL DEFAULT 0,
                        created_at TEXT NOT NULL DEFAULT (datetime('now'))
                    );
                `);
                await db.execAsync(`CREATE INDEX IF NOT EXISTS idx_anomalies_product ON anomalies(product_id);`);
                currentVersion = 11;
            }

            // Migration to v12: add product category to support categorisation and search
            if (currentVersion < 12) {
                console.log('Migrating: Adding category column to products (v12).');
                try {
                    await db.execAsync(`ALTER TABLE products ADD COLUMN category TEXT;`);
                } catch (e) {
                    // ignore if column exists or older SQLite throws
                }
                try {
                    await db.execAsync(`CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);`);
                } catch (e) { /* ignore */ }
                currentVersion = 12;
            }

            // Migration to v13: add explicit loss_records bucket for damaged/loss tracking
            if (currentVersion < 13) {
                console.log('Migrating: Creating loss_records table (v13).');
                await db.execAsync(`
                    CREATE TABLE IF NOT EXISTS loss_records (
                        id TEXT PRIMARY KEY NOT NULL,
                        product_id TEXT NOT NULL,
                        quantity INTEGER NOT NULL,
                        reason TEXT,
                        timestamp TEXT NOT NULL,
                        source_tx_id TEXT,
                        created_by TEXT,
                        undone INTEGER NOT NULL DEFAULT 0,
                        FOREIGN KEY(product_id) REFERENCES products(id)
                    );
                `);
                await db.execAsync(`CREATE INDEX IF NOT EXISTS idx_loss_records_product_ts ON loss_records(product_id, timestamp);`);
                currentVersion = 13;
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
        if (FileSystem && typeof FileSystem.writeAsStringAsync === 'function' && FileSystem.documentDirectory) {
            await FileSystem.writeAsStringAsync(dest, json, { encoding: FileSystem.EncodingType.UTF8 });
        } else {
            console.warn('exportDatabaseAsJSON: expo-file-system.writeAsStringAsync not available in this environment; skipping JSON export to file.');
            // fallback: return the JSON string for the caller to handle
            // but keep return value consistent by returning null path
            return null;
        }
        console.log('Exported DB JSON to', dest);
        return dest;
    } catch (e) {
        console.error('Failed to export DB as JSON:', e);
        throw e;
    }
}

/**
 * Import DB content from a JSON file created by exportDatabaseAsJSON
 * The JSON should be an object with named arrays for tables, e.g. { products: [...], sales: [...], sale_items: [...], ... }
 * This performs a best-effort upsert within a single transaction when possible.
 * @param {string} uri Absolute URI to JSON file (FileSystem.documentDirectory + filename)
 */
export async function importDatabaseFromJSON(uri) {
    try {
        if (!FileSystem || typeof FileSystem.readAsStringAsync !== 'function') throw new Error('expo-file-system.readAsStringAsync not available');
        const jsonStr = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.UTF8 });
        const payload = JSON.parse(jsonStr || '{}');
        const db = await getDbConnection();
        if (!db) throw new Error('DB connection not available');

        await db.withTransactionAsync(async () => {
            // Import products
            if (Array.isArray(payload.products)) {
                for (const p of payload.products) {
                    // Upsert (simple approach): try update, if no changes then insert
                    try {
                        await db.runAsync(`UPDATE products SET name = ?, price = ?, quantity = ?, sku = ?, last_transaction_note = ?, updated_at = ?, is_synced = ?, is_deleted = ?, supplier_id = ?, expiration_date = ? WHERE id = ?;`, [p.name, p.price, p.quantity, p.sku, p.last_transaction_note, p.updated_at, p.is_synced || 0, p.is_deleted || 0, p.supplier_id || null, p.expiration_date || null, p.id]);
                        const found = await db.getFirstAsync(`SELECT id FROM products WHERE id = ?;`, [p.id]);
                        if (!found) {
                            await db.runAsync(`INSERT INTO products (id, name, price, quantity, sku, last_transaction_note, updated_at, is_synced, is_deleted, supplier_id, expiration_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`, [p.id, p.name, p.price, p.quantity, p.sku, p.last_transaction_note, p.updated_at || (new Date()).toISOString(), p.is_synced || 0, p.is_deleted || 0, p.supplier_id || null, p.expiration_date || null]);
                        }
                    } catch (e) {
                        console.warn('Failed upsert product', p?.id, e?.message || e);
                    }
                }
            }

            // Import suppliers
            if (Array.isArray(payload.suppliers)) {
                for (const s of payload.suppliers) {
                    try {
                        await db.runAsync(`REPLACE INTO suppliers (id, name, contact, address, notes, created_at) VALUES (?, ?, ?, ?, ?, ?);`, [s.id, s.name, s.contact || null, s.address || null, s.notes || null, s.created_at || (new Date()).toISOString()]);
                    } catch (e) {
                        console.warn('Failed import supplier', s?.id, e?.message || e);
                    }
                }
            }

            // Import sales and sale_items
            if (Array.isArray(payload.sales)) {
                for (const sale of payload.sales) {
                    try {
                        await db.runAsync(`REPLACE INTO sales (id, timestamp, total, cashier, note, is_synced) VALUES (?, ?, ?, ?, ?, ?);`, [sale.id, sale.timestamp || (new Date()).toISOString(), sale.total || 0, sale.cashier || null, sale.note || null, sale.is_synced || 0]);
                    } catch (e) {
                        console.warn('Failed import sale', sale?.id, e?.message || e);
                    }
                }
            }

            if (Array.isArray(payload.sale_items)) {
                for (const si of payload.sale_items) {
                    try {
                        await db.runAsync(`REPLACE INTO sale_items (id, sale_id, product_id, quantity, price) VALUES (?, ?, ?, ?, ?);`, [si.id, si.sale_id, si.product_id, si.quantity, si.price]);
                    } catch (e) {
                        console.warn('Failed import sale_item', si?.id, e?.message || e);
                    }
                }
            }

            // Import stock_transactions if provided
            if (Array.isArray(payload.stock_transactions)) {
                for (const tx of payload.stock_transactions) {
                    try {
                        await db.runAsync(`REPLACE INTO stock_transactions (id, product_id, type, quantity_change, prev_quantity, new_quantity, note, timestamp, undone) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`, [tx.id, tx.product_id, tx.type, tx.quantity_change, tx.prev_quantity, tx.new_quantity, tx.note || null, tx.timestamp || (new Date()).toISOString(), tx.undone || 0]);
                    } catch (e) {
                        console.warn('Failed import stock tx', tx?.id, e?.message || e);
                    }
                }
            }

            // Import undo_entries if provided
            if (Array.isArray(payload.undo_entries)) {
                for (const u of payload.undo_entries) {
                    try {
                        await db.runAsync(`REPLACE INTO undo_entries (id, product_id, type, prev_snapshot, tx_id, note, timestamp, undone) VALUES (?, ?, ?, ?, ?, ?, ?, ?);`, [u.id, u.product_id, u.type, u.prev_snapshot || null, u.tx_id || null, u.note || null, u.timestamp || (new Date()).toISOString(), u.undone || 0]);
                    } catch (e) {
                        console.warn('Failed import undo entry', u?.id, e?.message || e);
                    }
                }
            }

            // Import anomalies if present
            if (Array.isArray(payload.anomalies)) {
                for (const a of payload.anomalies) {
                    try {
                        await db.runAsync(`REPLACE INTO anomalies (id, product_id, type, score, details, resolved, created_at) VALUES (?, ?, ?, ?, ?, ?, ?);`, [a.id, a.product_id, a.type, a.score || 0, a.details || null, a.resolved || 0, a.created_at || (new Date()).toISOString()]);
                    } catch (e) {
                        console.warn('Failed import anomaly', a?.id, e?.message || e);
                    }
                }
            }

        });
        console.log('Import completed from', uri);
        return true;
    } catch (err) {
        console.error('Failed to import DB JSON:', err);
        throw err;
    }
}