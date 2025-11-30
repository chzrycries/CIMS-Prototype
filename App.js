const REPORT_AUTO_REFRESH_MS = 15000;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const INVENTORY_TAB_SCREENS = new Set(['inventorySummary', 'inventoryList', 'add', 'edit', 'productDetails', 'batchRestock', 'search', 'expiringItems', 'aboutToExpire', 'expiredItems', 'expiryOverview', 'damagedItems']);
const SALES_TAB_SCREENS = new Set(['sellProduct', 'salesSummary']);
/**
 * ========================================
 * CIMS 2 - INVENTORY MANAGEMENT SYSTEM
 * ========================================
 * 
 * COMPLETE APP OVERVIEW:
 * 
 * 🎯 PURPOSE: Full-featured React Native inventory management app for tracking stock,
 *    managing expiry dates, processing sales, and monitoring product health.
 * 
 * ⚙️ CORE FEATURES:
 * 
 * 1. AUTHENTICATION & USER ROLES
 *    - LoginScreen: User login with secure password/security question recovery
 *    - ForgotPasswordModal: Reset password if username + security answer match
 *    - UsersScreen (Admin only): Create, edit, delete users with role assignment
 *    - Roles: 'Administrator', 'Manager', 'Staff' with permission levels
 * 
 * 2. INVENTORY MANAGEMENT - THE MAIN CORE
 *    - InventorySummaryScreen: Dashboard showing total items, low stock count, unsynced count
 *    - InventoryListScreen: Browse all products, filter by expiry/category, search, sell, edit
 *    - AddEditForm: Add new products or modify existing ones; includes stock management
 *    - ProductDetailsScreen: Deep view of single product with full transaction history
 * 
 * 3. STOCK OPERATIONS (All queued to sync_queue for later synchronization)
 *    - RESTOCK: Increase quantity with supplier/batch info (add to stock_transactions table)
 *    - SELL: Decrease quantity, record cash/notes, create receipt
 *    - COUNT: Physical inventory count - updates quantity directly
 *    - DAMAGED: Mark units as damaged, reduce quantity, log reason
 * 
 * 4. BATCH OPERATIONS
 *    - BatchRestockScreen: Two modes:
 *      a) BY CATEGORY: Select category → view all products → add quantities to batch
 *      b) BY PRODUCT: Search for products → tap to add to batch → set quantities
 *    - Supports modes (RESTOCK, DAMAGED) with single queue/sync at end
 * 
 * 5. EXPIRY / FRESHNESS MANAGEMENT
 *    - ExpiredItemsScreen: Shows products past expiration date
 *    - ExpiringItemsScreen: Shows products expiring within 7 days
 *    - AboutToExpireScreen: Shows products expiring within 30 days
 *    - Clear Expiration: Reset expiry date to recover expired products
 *    - Edit-only Expiry Quick Actions: +7 days, Mark Expired, Clear date
 * 
 * 6. DAMAGE TRACKING
 *    - DamagedItemsScreen: Lists all products marked as damaged
 *    - Mark As Damaged: Records damage with notes, queues stock reduction
 *    - Restore by Category: Jump to batch RESTOCK for damaged category
 * 
 * 7. SALES & RECEIPTS
 *    - RecentSalesScreen: View recent sales with timestamps and notes
 *    - SalesSummaryScreen: Daily/weekly sales totals, revenue tracking
 *    - Receipt Overview: Modal showing recent stock_transactions for a product
 * 
 * 8. STOCK HISTORY & AUDIT TRAIL
 *    - Shows: Type (RESTOCK/SELL/COUNT/DAMAGED), qty change, timestamp, user, notes
 * 
 * 9. REPORTS & MONITORING
 *    - ReportScreen: Inventory health metrics, low stock alerts, sync status
 *    - SyncQueueScreen: View pending sync items waiting to upload
 *    - Network Sync: Cloud icon in header; auto-syncs when internet restored
 * 10. SYSTEM CONFIGURATION
 *     - SystemConfigScreen (Admin): Set low stock threshold, currency, store info
 * 
 *     - SearchScreen: Global product search by name with same filters as list
 * 
 * Bottom Tab Bar (Always Visible):
 *   - INVENTORY: View All, Low Stock, Unsynced → These are FILTERS to InventoryListScreen
 *   - SALES: Recent Sales, Sales Summary
 *   - [Logout] [Switch User Role for Testing]
 *   - Login Screen (initial)
 *   - Add Product
 *   - Edit Product
 *   - Product Details
 *   - Specific screens: Expired Items, Damaged Items, Expiring Soon, etc.
 * 
 * 🔄 SYNC & DATA FLOW:
 * 
 * 1. All stock operations (RESTOCK, SELL, COUNT, DAMAGED) record to stock_transactions table
 * 2. Each operation also pushes a record to sync_queue with status='PENDING'
 * 3. User taps Cloud (☁️) icon in header → calls handleSync():
 *    - Sets state.isSyncing = true to prevent duplicate syncs
 *    - Simulates 1.2s network delay
 *    - Marks all products + sync_queue items as synced
 *    - Network listener auto-syncs if internet returns after being lost
 * 4. Batched operations sync only ONCE at the end (not per item)
 * 
 * 💾 DATABASE STRUCTURE:
 * 
 * - products: id, name, sku, category, quantity, price, expiration_date, is_deleted, is_synced, created_at, updated_at
 * - stock_transactions: id, product_id, type (RESTOCK/SELL/COUNT/DAMAGED), qty_change, notes, timestamp, user_id
 * - sales_transactions: id, product_id, qty_sold, price_sold, cash_received, notes, timestamp, user_id
 * - sync_queue: id, item_type, item_id, action, payload, status (PENDING/SYNCED), created_at
 * - users: id, username, password_hash, role, security_question, security_answer, created_at
 * 
 * 🎨 COLOR PALETTE (Defined in App.js):
 * - PRIMARY_BLUE (#1A73E8): Buttons, primary actions
 * - DARK_BLUE (#0B3A66): Headings, main text
 * - ACCENT_GREEN (#16A34A): Success, restore actions
 * - WARNING_ORANGE (#FF8A00): Expiry warnings
 * - ERROR_RED (#D62828): Damaged, critical issues
 * - GRAY shades: UI structure and disabled states
 * 
 * 🔐 PERMISSIONS BY ROLE:
 * - Administrator: Full access to all screens, user management, system config
 * - Manager: Inventory, Sales, Stock History, Reports (no user/system config)
 * - Staff: View inventory, process sales, receive stock, see history (read-mostly)
 * 
 * 📝 KEY HELPERS & UTILITIES:
 * - syncData(): Simulate cloud sync with queue updates
 * - pushToSyncQueue(): Add item to pending work queue
 * - loadProductsFromDb(): Fetch all non-deleted products with sync status
 * - userHasAnyRole(): Check if user has specific permission
 * - userIsAdmin(): Determine if admin (shortcut for role checking)
 * - computeDaysLeft(): Calculate days until expiration (from utils/expiry.js)
 * 
 * 🚀 QUICK HOW-TO:
 * 
 * A. RECEIVE STOCK:
 *    1. Products → Find product → Edit → Add Qty (RESTOCK mode)
 *    OR Batch icon → Select Category → Pick products → Enter quantities → Submit
 * 
 * B. PROCESS SALE:
 *    1. Products → Tap Sell on product card (quick modal) → Enter qty + notes → Save
 *    OR Edit product → StockOpsInline → SELL mode
 * 
 * C. COUNT INVENTORY:
 *    1. Products → Find product → Edit → COUNT mode → Enter exact count → Submit
 * 
 * D. MARK ITEM DAMAGED:
 *    1. Products → Find product → Edit → Mark As Damaged → Enter qty + reason
 *    OR Edit product → StockOpsInline → DAMAGED mode
 * 
 * E. VIEW EXPIRY ALERTS:
 *    1. Products → Low Stock filter to see expiring items (custom badges shown on cards)
 *    OR Side Menu → Monitoring → Expired Items / Expiring Soon
 * 
 * F. SYNC DATA TO CLOUD:
 *    1. Any time → Tap ☁️ (Cloud icon) in header
 *    2. App automatically syncs when internet returns after outage
 * 
 * 🐛 DEBUGGING:
 * - Check console for sync logs (console.log, console.warn, console.error)
 * - SyncQueueScreen shows exact pending items awaiting upload
 * - Stock History shows full audit trail of all changes
 * - ProductDetailsScreen → Receipt tab shows transaction details
 * 
 */

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
    View,
    Text,
    ScrollView,
    TouchableOpacity,
    TouchableWithoutFeedback,
    TextInput,
    StyleSheet,
    Alert,
    Platform,
    Dimensions,
    Keyboard,
    Modal,
    Animated,
    ActivityIndicator,
    StatusBar as RNStatusBar,
    KeyboardAvoidingView,
    AccessibilityInfo,
    BackHandler
} from 'react-native';
import * as Crypto from 'expo-crypto';
import { SafeAreaProvider, useSafeAreaInsets, SafeAreaView as SafeAreaContextView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import uuid from 'react-native-uuid';
import { getDbConnection, initializeDatabase } from './database';
import { computeDaysLeft, severityFor, formatShortDate, formatDate, getExpiryStatus } from './utils/expiry';

// Fallback hook to provide screenWidth in any component
function useScreenWidth() {
    const [screenWidth, setScreenWidth] = useState(Dimensions.get('window').width);
    useEffect(() => {
        const sub = Dimensions.addEventListener('change', ({ window: { width } }) => setScreenWidth(width));
        return () => sub?.remove?.();
    }, []);
    return screenWidth;
}

// Fallback: Load all products from the database
async function loadProductsFromDb(db) {
    if (!db) return [];
    try {
        const rows = await db.getAllAsync('SELECT * FROM products WHERE is_deleted = 0 ORDER BY name COLLATE NOCASE ASC;');
        return rows || [];
    } catch (e) {
        console.error('Failed to load products from DB:', e);
        return [];
    }
}

// Normalize string for search: casefold + remove diacritics
function normalizeForSearch(s) {
    try {
        if (!s) return '';
        const raw = String(s);
        // Try using Unicode property escape first (may not be supported in older JS engines)
        try {
            const str = raw.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
            return str;
        } catch (_) {
            // Fallback: remove combining diacritic marks by explicit range
            try {
                return raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
            } catch (__) {
                return raw.toLowerCase();
            }
        }
    } catch (e) {
        return String(s).toLowerCase();
    }
}

// Helper to check if a user has any of the given roles
function userHasAnyRole(user, roles) {
    if (!user || !roles || !Array.isArray(roles)) return false;
    const normalizeRole = (value) => {
        const raw = String(value || '').trim().toLowerCase();
        if (!raw) return '';
        if (['admin', 'administrator', 'adm'].includes(raw)) return 'administrator';
        if (['manager', 'mgr'].includes(raw)) return 'manager';
        if (['staff', 'clerk'].includes(raw)) return 'staff';
        return raw;
    };
    const role = normalizeRole(user.role);
    return roles.some(r => normalizeRole(r) === role);
}

// Helper to check if a user is an admin
function userIsAdmin(user) {
    return user && (user.role === 'Administrator' || user.role === 'admin');
}

function createSessionToken() {
    try {
        const raw = uuid?.v4?.();
        const normalized = Array.isArray(raw) ? raw.join('') : String(raw || '');
        if (normalized) return `sess_${normalized}`;
    } catch (_) {}
    return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

// Hash a password using SHA-256 (hex). Used to avoid storing raw plaintext passwords.
async function hashPassword(password) {
    try {
        const normalized = String(password || '').trim();
        if (!normalized) return '';
        const digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, normalized);
        return String(digest || '').toLowerCase();
    } catch (e) {
        console.warn('Password hashing failed:', e);
        return String(password || '');
    }
}

// --- Expired Items Screen (Custom UI) ---

// --- TRANSLATION SYSTEM ---
const TRANSLATIONS = {
    en: {
        // Login & Auth
        loginTitle: 'Cooperative Inventory Management System',
        username: 'Username',
        password: 'Password',
        login: 'Login',
        logout: 'Logout',
        forgotPassword: 'Forgot Password?',
        securityQuestion: 'Security Question',
        answer: 'Answer',
        resetPassword: 'Reset Password',
        newPassword: 'New Password',
        
        // Inventory
        inventory: 'Inventory',
        inventoryList: 'Inventory List',
        addProduct: 'Add Product',
        trackStockExpirySyncStatus: 'Track stock, expiry, and sync status',
        products: 'Products',
        product: 'Product',
        productName: 'Product Name',
        sku: 'Code',
        category: 'Category',
        quantity: 'Quantity',
        unitPrice: 'Unit Price',
        expiryDate: 'Expiry Date',
        notes: 'Notes',
        search: 'Search',
        total: 'Total',
        count: 'Count',
        lowStock: 'Low Stock',
        pending: 'Pending',
        expiring: 'Expiring',
        expired: 'Expired',
        damaged: 'Damaged',
        
        // Batch Operations
        batch: 'Batch',
        batchRestock: 'Batch Restock',
        selectOperation: 'Select Operation',
        addToStock: 'Add to Stock',
        markAsDamaged: 'Mark as Damaged',
        selectProducts: 'Select Products',
        enterQuantities: 'Enter Quantities',
        next: 'Next',
        submit: 'Submit',
        cancel: 'Cancel',
        
        // Sales
        sales: 'Sales',
        recentSales: 'Recent Sales',
        salesSummary: 'Sales Summary',
        sellProduct: 'Sell Product',
        quickSell: 'Quick Sell',
        recordSale: 'Record Sale',
        
        // Admin & Configuration
        settings: 'Settings',
        systemSettings: 'System Settings',
        configureAppPreferences: 'Configure app preferences and thresholds',
        adminSettings: 'Admin Settings',
        lowStockThreshold: 'Low Stock Threshold',
        alertWhenItemsFallBelow: 'Alert when items fall below this level',
        regionalFormat: 'Regional Format',
        dateTimeCurrencyDisplay: 'Date, time, and currency display',
        language: 'Language',
        selectAppLanguage: 'Select app language',
        english: 'English',
        tagalog: 'Tagalog',
        dailySummary: 'Daily Summary',
        generateDailyInventoryReports: 'Generate daily inventory reports',
        enabled: 'Enabled',
        disabled: 'Disabled',
        summaryTime: 'Summary Time (HH:MM)',
        reportThreshold: 'Report Threshold',
        usedByReportingThresholds: 'Used by reporting thresholds (%)',
        saveSettings: 'Save Settings',
        revert: 'Revert',
        triggerSync: 'Trigger Sync',
        saving: 'Saving…',
        
        // Screens
        expiredItems: 'Expired Items',
        productsListPastExpiration: 'Products past their expiration date',
        damagedItems: 'Damaged Items',
        productsMarkedAsDamaged: 'Products marked as damaged',
        expiringItems: 'Expiring Items',
        expiringWithinDays: 'Products expiring within 7 days',
        noItemsFound: 'No items found',
        
        // Messages
        success: 'Success',
        error: 'Error',
        warning: 'Warning',
        settingsSaved: 'Settings saved to device',
        operationComplete: 'Operation complete',
        defaultsLoaded: 'Defaults loaded — press Save Settings to persist to the device.',
        
        // Headers
        summary: 'Summary',
        inventory: 'Inventory',
        batch: 'Batch',
        sales: 'Sales',
        sell: 'Sell',
        more: 'More',
    },
    tl: {
        // Login & Auth
        loginTitle: 'Kooperatibong Sistema ng Pamamahala ng Imbentaryo',
        username: 'Pangalan ng Gumagamit',
        password: 'Password',
        login: 'Mag-login',
        logout: 'Mag-logout',
        forgotPassword: 'Nakalimutan ang Password?',
        securityQuestion: 'Tanong sa Seguridad',
        answer: 'Sagot',
        resetPassword: 'I-reset ang Password',
        newPassword: 'Bagong Password',
        
        // Inventory
        inventory: 'Imbentaryo',
        inventoryList: 'Listahan ng Imbentaryo',
        addProduct: 'Magdagdag ng Produkto',
        trackStockExpirySyncStatus: 'Subaybayan ang stock, expiry, at status ng sync',
        products: 'Mga Produkto',
        product: 'Produkto',
        productName: 'Pangalan ng Produkto',
        sku: 'Code',
        category: 'Kategorya',
        quantity: 'Dami',
        unitPrice: 'Presyo Bawat Yunit',
        expiryDate: 'Petsa ng Pag-expire',
        notes: 'Mga Tala',
        search: 'Maghanap',
        total: 'Kabuuan',
        count: 'Bilang',
        lowStock: 'Kaunting Stock',
        pending: 'Naghihintay',
        expiring: 'Malapit nang mag-expire',
        expired: 'Nag-expire na',
        damaged: 'Sira',
        
        // Batch Operations
        batch: 'Batch',
        batchRestock: 'Batch Restock',
        selectOperation: 'Pumili ng Operasyon',
        addToStock: 'Magdagdag sa Stock',
        markAsDamaged: 'Markahan bilang Sira',
        selectProducts: 'Pumili ng Mga Produkto',
        enterQuantities: 'Ipasok ang Mga Dami',
        next: 'Susunod',
        submit: 'Ipadala',
        cancel: 'Kanselahin',
        
        // Sales
        sales: 'Benta',
        recentSales: 'Kamakalaang Benta',
        salesSummary: 'Buod ng Benta',
        sellProduct: 'Ipagbenta ang Produkto',
        quickSell: 'Mabilis na Benta',
        recordSale: 'Itala ang Benta',
        
        // Admin & Configuration
        settings: 'Mga Setting',
        systemSettings: 'Mga Setting ng Sistema',
        configureAppPreferences: 'I-configure ang mga kagustuhan at threshold ng app',
        adminSettings: 'Mga Setting ng Admin',
        lowStockThreshold: 'Madaling Maubos ang Stock Threshold',
        alertWhenItemsFallBelow: 'Mag-alert kapag ang mga item ay bumaba sa ibaba',
        regionalFormat: 'Format ng Rehiyon',
        dateTimeCurrencyDisplay: 'Display ng petsa, oras, at currency',
        language: 'Wika',
        selectAppLanguage: 'Pumili ng wika ng app',
        english: 'Ingles',
        tagalog: 'Tagalog',
        dailySummary: 'Pang-araw-araw na Buod',
        generateDailyInventoryReports: 'Lumikha ng pang-araw-araw na mga ulat ng imbentaryo',
        enabled: 'Naka-enable',
        disabled: 'Naka-disable',
        summaryTime: 'Oras ng Buod (HH:MM)',
        reportThreshold: 'Report Threshold',
        usedByReportingThresholds: 'Ginagamit ng mga reporting threshold (%)',
        saveSettings: 'Panatilihin ang Mga Setting',
        revert: 'Ibalik',
        triggerSync: 'Mag-trigger ng Sync',
        saving: 'Sinisiguro…',
        
        // Screens
        expiredItems: 'Mga Nag-expire na Item',
        productsListPastExpiration: 'Mga produktong lumampas na sa petsa ng pag-expire',
        damagedItems: 'Mga Sirang Item',
        productsMarkedAsDamaged: 'Mga produktong markahan bilang sira',
        expiringItems: 'Mga Produktong Malapit na Mag-expire',
        expiringWithinDays: 'Mga produktong mag-e-expire sa loob ng 7 araw',
        noItemsFound: 'Walang item na nahanap',
        
        // Messages
        success: 'Matagumpay',
        error: 'Kamalian',
        warning: 'Babala',
        settingsSaved: 'Ang mga setting ay nagsave sa device',
        operationComplete: 'Kumpleto ang operasyon',
        defaultsLoaded: 'Ang mga default ay na-load — pindutin ang Panatilihin ang Mga Setting upang mapanatili sa device.',
        
        // Headers
        summary: 'Buod',
        inventory: 'Imbentaryo',
        batch: 'Batch',
        sales: 'Benta',
        sell: 'Ipagbenta',
        more: 'Higit Pa',
    }
};

// Helper function to get translated text
function t(key, language = 'en') {
    return TRANSLATIONS[language]?.[key] || TRANSLATIONS['en']?.[key] || key;
}

// --- App-wide color/constants palette (Professional Inventory Theme) ---
const PURE_WHITE = '#FFFFFF';
const LIGHT_OFF_WHITE = '#F9FAFB';
const PRIMARY_BLUE = '#1F2937';        // Deep slate (professional, neutral)
const DARK_BLUE = '#111827';            // Almost black (maximum legibility)
const LIGHT_BLUE = '#F0F4F8';           // Light neutral background
const ACCENT_GREEN = '#10B981';         // Emerald (success/inventory in-stock)
const WARNING_ORANGE = '#F59E0B';       // Amber (attention/expiring soon)
const WARNING_LIGHT = '#FEF3C7';        // Light amber background
const ERROR_RED = '#EF4444';            // Bright red (critical/expired)
const ERROR_LIGHT = '#FEE2E2';          // Light red background
const GRAY_50 = '#F9FAFB';
const GRAY_100 = '#F3F4F6';
const GRAY_200 = '#E5E7EB';
const GRAY_300 = '#D1D5DB';
const GRAY_400 = '#9CA3AF';
const GRAY_500 = '#6B7280';
const GRAY_600 = '#4B5563';
const CURRENCY_SYMBOL = '₱';
const DEFAULT_CATEGORY = 'Uncategorized';
const DEFAULT_STORE_CATEGORIES = [
    'Cooking Oils & Bottled Sauces',
    'Ginger, Garlic, Onion, & Spices',
    'Instant Noodles & Canned Fish',
    '3-in-1 Coffee & Powdered Drinks',
    'Bottled Soda & Chilled Drinks',
    'Cold Cuts & Processed Meats',
    'Rice & Grains',
    'LPG & Charcoal (Uling)',
    'Hanging Sachet Shampoos & Soap',
    'Detergent Powder & Fabric Conditioner',
    'Diapers & Baby Wipes',
    'Cigarettes & Cold Beer',
    'Junk Food & Crackers',
    'Candies & Sweet Snacks',
    'Headache & Fever Medicine',
    'Paper, Pens, & School Needs',
    'Flashlights, Batteries, & Bulbs',
    'Small Toys & Trinkets',
    'Dog & Cat Food Pouches',
    'G-Cash & Mobile Load',
    'Bread, Loaves, & Spreads',
    'Pisonet & Drinking Water',
    'Ice Cubes & Plastic Bags (Ice Candy size)',
    'Feminine Care & Hygiene',
    'Toothpaste & Toothbrushes',
    'Mosquito Coils (Katol) & Insecticides',
    'Disposable Plates, Cups, & Utensils',
    'Matches & Lighters',
    'Retail Hardware',
    'First Aid',
    'Seasonal Items',
    'Scrubbers & Dishwashing Paste'
];

// Fallback mock users for offline/demo mode
const MOCK_USERS = [
    { username: 'admin', password: 'password123', role: 'Administrator' },
    { username: 'staff', password: 'staffpass', role: 'Staff' }
];
// Format a price value as currency (fallback, uses CURRENCY_SYMBOL)
function formatPrice(val) {
    const num = Number(val);
    if (!isFinite(num)) return '—';
    return CURRENCY_SYMBOL + num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
// Width used for the slide-out side menu (fallback)
const MENU_SLIDE_WIDTH = 320;
// Secondary blue used for smaller accents (fallback)
const SECONDARY_BLUE = '#2563EB';

// Expiry helpers moved to ./utils/expiry.js

const ExpiredItemsScreen = ({ products, setScreen, onClearExpiration }) => {
    const expiredProducts = useMemo(() => {
        return (products || [])
            .filter(p => p.expiration_date && computeDaysLeft(p.expiration_date) < 0)
            .map(p => {
                const daysLeft = Number(computeDaysLeft(p.expiration_date) || 0);
                return {
                    ...p,
                    daysOverdue: Math.abs(Math.min(0, daysLeft)),
                };
            })
            .sort((a, b) => {
                const aDays = Number(a.daysOverdue || 0);
                const bDays = Number(b.daysOverdue || 0);
                return bDays - aDays;
            });
    }, [products]);

    const totalUnits = useMemo(() => {
        return expiredProducts.reduce((sum, p) => sum + (Number(p.quantity || 0) || 0), 0);
    }, [expiredProducts]);

    const oldestExpiry = useMemo(() => {
        if (expiredProducts.length === 0) return null;
        const sorted = [...expiredProducts].sort((a, b) => {
            const da = new Date(a.expiration_date || 0).getTime();
            const db = new Date(b.expiration_date || 0).getTime();
            return da - db;
        });
        return sorted[0]?.expiration_date || null;
    }, [expiredProducts]);

    return (
        <SafeAreaContextView style={[styles.fullScreen, { backgroundColor: LIGHT_OFF_WHITE }]}>
            <View style={[styles.dashboardHeader, { backgroundColor: PURE_WHITE, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: GRAY_200 }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                    <View style={{ width: 52, height: 52, borderRadius: 14, backgroundColor: ERROR_LIGHT, alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name="alert-circle-outline" size={28} color={ERROR_RED} />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text style={[styles.headerMainTitle, { color: DARK_BLUE }]}>Expired Items</Text>
                        <Text style={[styles.headerSubTitle, { color: GRAY_500 }]}>Products already past expiration • {expiredProducts.length} items</Text>
                    </View>
                </View>
            </View>

            <ScrollView contentContainerStyle={{ paddingTop: 16, paddingHorizontal: 16, paddingBottom: 20 }} style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
                    <View style={{ flex: 1, backgroundColor: PURE_WHITE, borderRadius: 12, borderWidth: 1, borderColor: GRAY_200, padding: 12 }}>
                        <Text style={{ fontSize: 11, fontWeight: '700', color: GRAY_500 }}>EXPIRED PRODUCTS</Text>
                        <Text style={{ fontSize: 21, fontWeight: '900', color: ERROR_RED, marginTop: 4 }}>{expiredProducts.length}</Text>
                    </View>
                    <View style={{ flex: 1, backgroundColor: PURE_WHITE, borderRadius: 12, borderWidth: 1, borderColor: GRAY_200, padding: 12 }}>
                        <Text style={{ fontSize: 11, fontWeight: '700', color: GRAY_500 }}>EXPIRED UNITS</Text>
                        <Text style={{ fontSize: 21, fontWeight: '900', color: WARNING_ORANGE, marginTop: 4 }}>{totalUnits}</Text>
                    </View>
                </View>

                {oldestExpiry ? (
                    <View style={{ marginBottom: 12, backgroundColor: PURE_WHITE, borderRadius: 10, borderWidth: 1, borderColor: GRAY_200, padding: 10 }}>
                        <Text style={{ fontSize: 12, color: GRAY_600 }}>
                            Oldest expiry date: <Text style={{ fontWeight: '800', color: DARK_BLUE }}>{formatShortDate(oldestExpiry)}</Text>
                        </Text>
                    </View>
                ) : null}

                {expiredProducts.length === 0 ? (
                    <View style={[styles.emptyStateContainer, { backgroundColor: PURE_WHITE, borderRadius: 14, padding: 32, marginTop: 24 }]}>
                        <Ionicons name="checkmark-circle-outline" size={72} color={ACCENT_GREEN} />
                        <Text style={[styles.emptyStateText, { marginTop: 14, color: DARK_BLUE }]}>No expired items</Text>
                        <Text style={[styles.emptyStateSubText, { color: GRAY_500, marginTop: 8 }]}>No products are currently expired.</Text>
                    </View>
                ) : (
                    <View style={{ gap: 12 }}>
                        {expiredProducts.map(p => (
                            <View key={p.id} style={{ backgroundColor: PURE_WHITE, borderRadius: 14, borderWidth: 1, borderColor: GRAY_200, padding: 14 }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                                    <View style={{ width: 46, height: 46, borderRadius: 12, backgroundColor: ERROR_LIGHT, alignItems: 'center', justifyContent: 'center' }}>
                                        <Ionicons name="alert-circle-outline" size={22} color={ERROR_RED} />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={{ fontWeight: '800', fontSize: 16, color: DARK_BLUE }} numberOfLines={1}>{p.name}</Text>
                                        <Text style={[styles.helperText, { marginTop: 2, color: GRAY_500 }]}>{p.quantity} pcs</Text>
                                    </View>
                                    <View style={{ backgroundColor: ERROR_LIGHT, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: ERROR_RED }}>
                                        <Text style={{ color: ERROR_RED, fontWeight: '800', fontSize: 12 }}>{p.daysOverdue}d overdue</Text>
                                    </View>
                                </View>

                                <View style={{ marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                    <Ionicons name="calendar-outline" size={14} color={GRAY_400} />
                                    <Text style={[styles.helperText, { color: GRAY_600 }]}>Expired on: {p.expiration_date ? formatDate(p.expiration_date) : '—'}</Text>
                                </View>

                                <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                                    <TouchableOpacity
                                        activeOpacity={0.7}
                                        style={[styles.smallPill, { flex: 1, backgroundColor: ERROR_LIGHT, borderWidth: 1.5, borderColor: ERROR_RED }]}
                                        onPress={() => onClearExpiration && onClearExpiration(p.id)}
                                    >
                                        <Ionicons name="close-circle-outline" size={14} color={ERROR_RED} />
                                        <Text style={{ color: ERROR_RED, fontWeight: '700', marginLeft: 6, fontSize: 12 }}>Clear Expiration</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        activeOpacity={0.7}
                                        style={[styles.smallPill, { flex: 1, backgroundColor: LIGHT_BLUE, borderWidth: 1.5, borderColor: PRIMARY_BLUE }]}
                                        onPress={() => setScreen && setScreen('edit', p)}
                                    >
                                        <Ionicons name="create-outline" size={14} color={PRIMARY_BLUE} />
                                        <Text style={{ color: PRIMARY_BLUE, fontWeight: '700', marginLeft: 6, fontSize: 12 }}>Edit</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        ))}
                    </View>
                )}
            </ScrollView>
        </SafeAreaContextView>
    );
};

const ExpiryOverviewScreen = ({ products, setScreen, onClearExpiration }) => {
    const expiryRows = useMemo(() => {
        return (products || [])
            .filter(p => Number(p.is_deleted || 0) === 0 && p.expiration_date)
            .map(p => {
                const daysLeft = computeDaysLeft(p.expiration_date);
                return { ...p, daysLeft };
            })
            .filter(p => p.daysLeft != null)
            .sort((a, b) => Number(a.daysLeft) - Number(b.daysLeft));
    }, [products]);

    const expired = useMemo(() => expiryRows.filter(p => p.daysLeft < 0), [expiryRows]);
    const expiringSoon = useMemo(() => expiryRows.filter(p => p.daysLeft >= 0 && p.daysLeft <= 7), [expiryRows]);
    const aboutToExpire = useMemo(() => expiryRows.filter(p => p.daysLeft > 7 && p.daysLeft <= 30), [expiryRows]);
    const [activeExpirySection, setActiveExpirySection] = useState('expired');
    const totalTracked = expiryRows.length;
    const urgentAndExpired = expired.length + expiringSoon.length;

    const activeRows = useMemo(() => {
        if (activeExpirySection === 'expired') return expired;
        if (activeExpirySection === 'urgent') return expiringSoon;
        return aboutToExpire;
    }, [activeExpirySection, expired, expiringSoon, aboutToExpire]);

    const activeMeta = useMemo(() => {
        if (activeExpirySection === 'expired') {
            return { title: 'Expired Items', subtitle: 'Past expiry date', tone: 'expired', empty: 'No expired items.' };
        }
        if (activeExpirySection === 'urgent') {
            return { title: 'Expiring in 7 Days', subtitle: 'Needs immediate action', tone: 'urgent', empty: 'No items expiring in the next 7 days.' };
        }
        return { title: 'About to Expire (8-30 Days)', subtitle: 'Monitor and prepare', tone: 'near', empty: 'No items in this range.' };
    }, [activeExpirySection]);

    const renderRow = (p) => {
        const isExpired = p.daysLeft < 0;
        const isUrgent = p.daysLeft >= 0 && p.daysLeft <= 7;
        const badgeBg = isExpired ? ERROR_LIGHT : isUrgent ? WARNING_LIGHT : LIGHT_BLUE;
        const badgeColor = isExpired ? ERROR_RED : isUrgent ? WARNING_ORANGE : PRIMARY_BLUE;
        const statusLabel = isExpired
            ? `Expired ${Math.abs(Number(p.daysLeft || 0))}d`
            : isUrgent
                ? `${p.daysLeft}d left`
                : `${p.daysLeft}d left`;

        return (
            <TouchableOpacity
                key={p.id}
                activeOpacity={0.8}
                onPress={() => setScreen && setScreen('edit', p)}
                style={{
                    backgroundColor: PURE_WHITE,
                    borderRadius: 14,
                    padding: 14,
                    borderWidth: 1,
                    borderColor: isExpired ? '#FECACA' : GRAY_200,
                    marginBottom: 10,
                }}
            >
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <View style={{ width: 42, height: 42, borderRadius: 11, backgroundColor: badgeBg, alignItems: 'center', justifyContent: 'center', marginRight: 10 }}>
                        <Ionicons name={isExpired ? 'alert-circle-outline' : isUrgent ? 'time-outline' : 'calendar-outline'} size={18} color={badgeColor} />
                    </View>

                    <View style={{ flex: 1, paddingRight: 8 }}>
                        <Text style={{ fontWeight: '800', color: DARK_BLUE, fontSize: 15 }} numberOfLines={1}>{p.name}</Text>
                        <Text style={{ color: GRAY_500, fontSize: 12, marginTop: 2 }} numberOfLines={1}>{p.quantity} pcs • {formatShortDate(p.expiration_date)}</Text>
                    </View>

                    <View style={{ backgroundColor: badgeBg, borderWidth: 1, borderColor: badgeColor, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 }}>
                        <Text style={{ fontWeight: '800', color: badgeColor, fontSize: 11 }}>{statusLabel}</Text>
                    </View>
                </View>

                <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                    <TouchableOpacity
                        style={[styles.smallPill, { backgroundColor: LIGHT_BLUE, borderWidth: 1, borderColor: PRIMARY_BLUE, paddingHorizontal: 10, paddingVertical: 6, minHeight: 30 }]}
                        onPress={() => setScreen && setScreen('edit', p)}
                    >
                        <Ionicons name="create-outline" size={12} color={PRIMARY_BLUE} />
                        <Text style={{ color: PRIMARY_BLUE, fontWeight: '700', marginLeft: 4, fontSize: 11 }}>Edit</Text>
                    </TouchableOpacity>

                    {isExpired ? (
                        <TouchableOpacity
                            style={[styles.smallPill, { flex: 1, justifyContent: 'center', backgroundColor: ERROR_LIGHT, borderWidth: 1, borderColor: ERROR_RED }]}
                            onPress={() => onClearExpiration && onClearExpiration(p.id)}
                        >
                            <Ionicons name="close-circle-outline" size={14} color={ERROR_RED} />
                            <Text style={{ color: ERROR_RED, fontWeight: '700', fontSize: 12 }}>Clear Expiration</Text>
                        </TouchableOpacity>
                    ) : null}
                </View>
            </TouchableOpacity>
        );
    };

    return (
        <SafeAreaContextView style={[styles.fullScreen, { backgroundColor: LIGHT_OFF_WHITE }]} edges={['bottom']}>
            <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.inventoryListPageContent}>
                <View style={[styles.screenHeader, styles.inventoryHeaderCard]}>
                    <View style={styles.screenHeaderRow}>
                        <View style={[styles.inventoryTitleWrap, { flex: 1 }]}>
                            <View style={[styles.inventoryTitleIconWrap, { backgroundColor: WARNING_LIGHT, borderColor: '#FFD9A8' }]}>
                                <Ionicons name="calendar-outline" size={18} color={WARNING_ORANGE} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.screenTitle}>Expiry Overview</Text>
                                <Text style={styles.screenSubtitle}>{totalTracked} tracked products with expiration dates</Text>
                            </View>
                        </View>
                    </View>
                </View>

                <View style={styles.inventoryListBodyCard}>
                    <View style={{ padding: 14, paddingBottom: 8 }}>
                        <View style={{ backgroundColor: '#F8FBFF', borderRadius: 12, borderWidth: 1, borderColor: '#E7EEF9', padding: 12, marginBottom: 10 }}>
                            <Text style={{ color: DARK_BLUE, fontWeight: '800', fontSize: 14 }}>Expiry Risk Snapshot</Text>
                            <Text style={{ color: GRAY_500, fontSize: 12, marginTop: 4 }}>Items needing attention now: {urgentAndExpired}</Text>
                        </View>

                        <View style={{ flexDirection: 'row', gap: 8, marginTop: 2 }}>
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => setActiveExpirySection('near')}
                                style={{ flex: 1, backgroundColor: activeExpirySection === 'near' ? '#EAF2FF' : LIGHT_BLUE, borderRadius: 10, padding: 10, borderWidth: 1, borderColor: activeExpirySection === 'near' ? PRIMARY_BLUE : GRAY_200 }}
                            >
                                <Text style={{ color: GRAY_500, fontSize: 11, fontWeight: '700' }}>About to Expire</Text>
                                <Text style={{ color: DARK_BLUE, fontWeight: '900', fontSize: 18 }}>{aboutToExpire.length}</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => setActiveExpirySection('urgent')}
                                style={{ flex: 1, backgroundColor: activeExpirySection === 'urgent' ? '#FFF0DC' : WARNING_LIGHT, borderRadius: 10, padding: 10, borderWidth: 1, borderColor: activeExpirySection === 'urgent' ? WARNING_ORANGE : GRAY_200 }}
                            >
                                <Text style={{ color: GRAY_500, fontSize: 11, fontWeight: '700' }}>Expiring (7d)</Text>
                                <Text style={{ color: WARNING_ORANGE, fontWeight: '900', fontSize: 18 }}>{expiringSoon.length}</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => setActiveExpirySection('expired')}
                                style={{ flex: 1, backgroundColor: activeExpirySection === 'expired' ? '#FFE7E7' : ERROR_LIGHT, borderRadius: 10, padding: 10, borderWidth: 1, borderColor: activeExpirySection === 'expired' ? ERROR_RED : GRAY_200 }}
                            >
                                <Text style={{ color: GRAY_500, fontSize: 11, fontWeight: '700' }}>Expired</Text>
                                <Text style={{ color: ERROR_RED, fontWeight: '900', fontSize: 18 }}>{expired.length}</Text>
                            </TouchableOpacity>
                        </View>
                    </View>

                    <View style={styles.listSectionHeaderInline}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                            <View>
                                <Text style={styles.listTitle}>{activeMeta.title}</Text>
                                <Text style={styles.listSubtitle}>{activeMeta.subtitle} • {activeRows.length} item{activeRows.length !== 1 ? 's' : ''}</Text>
                            </View>
                            <View style={styles.inventoryActiveFilterPill}>
                                <Ionicons name={activeMeta.tone === 'expired' ? 'alert-circle-outline' : activeMeta.tone === 'urgent' ? 'time-outline' : 'calendar-outline'} size={13} color={PRIMARY_BLUE} />
                                <Text style={styles.inventoryActiveFilterText}>{activeMeta.tone === 'expired' ? 'Expired' : activeMeta.tone === 'urgent' ? 'Urgent' : 'Near-term'}</Text>
                            </View>
                        </View>
                    </View>

                    <View style={styles.listContentContainer}>
                        {activeRows.length === 0 ? (
                            <View style={{ backgroundColor: '#FAFCFF', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#E7EEF9', alignItems: 'center' }}>
                                <Ionicons name="checkmark-circle-outline" size={24} color={ACCENT_GREEN} style={{ marginBottom: 6 }} />
                                <Text style={{ color: GRAY_500 }}>{activeMeta.empty}</Text>
                            </View>
                        ) : activeRows.map(p => renderRow(p))}
                    </View>
                </View>
            </ScrollView>
        </SafeAreaContextView>
    );
};

// ===============================================================
// === END ExpiredItemsScreen ===
// ===============================================================

// --- Damaged Items Screen (uniform UI style) ---
const DamagedItemsScreen = ({ products, setScreen, onUndoDamaged, db }) => {
    const [activeDamagedMap, setActiveDamagedMap] = useState({});
    const [hasTransactionMetrics, setHasTransactionMetrics] = useState(false);

    useEffect(() => {
        let isCancelled = false;

        const loadDamagedMetrics = async () => {
            if (!db) {
                if (!isCancelled) {
                    setActiveDamagedMap({});
                    setHasTransactionMetrics(false);
                }
                return;
            }

            try {
                const rows = await db.getAllAsync(
                    `SELECT product_id, SUM(ABS(quantity_change)) AS affected_units
                     FROM stock_transactions
                     WHERE type = 'DAMAGED' AND undone = 0
                     GROUP BY product_id;`
                );

                if (isCancelled) return;

                const nextMap = {};
                (rows || []).forEach(r => {
                    const productId = String(r?.product_id || '');
                    const units = Number(r?.affected_units || 0) || 0;
                    if (!productId || units <= 0) return;
                    nextMap[productId] = units;
                });

                setActiveDamagedMap(nextMap);
                setHasTransactionMetrics(true);
            } catch (e) {
                if (!isCancelled) {
                    setActiveDamagedMap({});
                    setHasTransactionMetrics(false);
                }
            }
        };

        loadDamagedMetrics();

        return () => {
            isCancelled = true;
        };
    }, [db, products]);

    const damaged = useMemo(() => {
        if (hasTransactionMetrics) {
            return (products || []).filter(p => Number(activeDamagedMap[p.id] || 0) > 0);
        }

        return (products || []).filter(p => {
            try {
                return String(p.last_transaction_note || '').toLowerCase().includes('damaged');
            } catch (e) { return false; }
        });
    }, [products, activeDamagedMap, hasTransactionMetrics]);

    const damagedUnits = useMemo(() => {
        if (hasTransactionMetrics) {
            return Object.values(activeDamagedMap).reduce((sum, units) => sum + (Number(units || 0) || 0), 0);
        }
        return 0;
    }, [activeDamagedMap, hasTransactionMetrics]);

    const openCategoryRestore = (p) => {
        const cat = String(p?.category || '').trim() || 'ALL';
        if (typeof setScreen !== 'function') return;
        setScreen('batchRestock', { initialCategory: cat, initialMode: 'RESTOCK' });
    };

    const renderRow = (p) => (
        <TouchableOpacity
            key={p.id}
            style={{
                backgroundColor: PURE_WHITE,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: GRAY_200,
                padding: 12,
                marginBottom: 10,
            }}
            activeOpacity={0.8}
            onPress={() => setScreen && setScreen('edit', p)}
            accessibilityRole="button"
            accessibilityLabel={`${p.name}, damaged`}
            accessibilityHint="Open edit screen for this product"
        >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={{ fontWeight: '800', color: DARK_BLUE, fontSize: 14 }} numberOfLines={1}>{p.name}</Text>
                    <Text style={{ color: GRAY_500, fontSize: 12, marginTop: 2 }}>{p.quantity} pcs</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ fontWeight: '700', color: ERROR_RED, fontSize: 12 }}>Damaged</Text>
                    <Text style={{ color: GRAY_500, fontSize: 11, marginTop: 2 }}>{p.quantity} pcs</Text>
                </View>
            </View>

            {p.last_transaction_note ? (
                <Text style={{ marginTop: 8, fontSize: 12, color: GRAY_600 }} numberOfLines={2}>
                    {String(p.last_transaction_note)}
                </Text>
            ) : null}

            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                <TouchableOpacity
                    style={[styles.smallPill, { backgroundColor: LIGHT_BLUE, borderWidth: 1, borderColor: PRIMARY_BLUE }]}
                    onPress={() => setScreen && setScreen('edit', p)}
                >
                    <Ionicons name="create-outline" size={14} color={PRIMARY_BLUE} />
                    <Text style={{ marginLeft: 6, color: PRIMARY_BLUE, fontSize: 12, fontWeight: '700' }}>Edit</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.smallPill, { backgroundColor: ACCENT_GREEN + '15', borderWidth: 1, borderColor: ACCENT_GREEN }]}
                    onPress={() => openCategoryRestore(p)}
                >
                    <Ionicons name="checkmark-circle-outline" size={14} color={ACCENT_GREEN} />
                    <Text style={{ marginLeft: 6, color: ACCENT_GREEN, fontSize: 12, fontWeight: '700' }}>Restore by Category</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.smallPill, { backgroundColor: WARNING_LIGHT, borderWidth: 1, borderColor: WARNING_ORANGE, justifyContent: 'center' }]}
                    onPress={() => {
                        if (typeof onUndoDamaged !== 'function') return;
                        Alert.alert(
                            'Undo Damaged',
                            `Undo last damaged action for ${p.name}?`,
                            [
                                { text: 'Cancel', style: 'cancel' },
                                { text: 'Undo', onPress: () => onUndoDamaged(p.id) }
                            ]
                        );
                    }}
                >
                    <Ionicons name="arrow-undo-outline" size={14} color={WARNING_ORANGE} />
                    <Text style={{ marginLeft: 6, color: WARNING_ORANGE, fontSize: 12, fontWeight: '700' }}>Undo Damaged</Text>
                </TouchableOpacity>
            </View>
        </TouchableOpacity>
    );

    return (
        <SafeAreaContextView style={[styles.fullScreen, { backgroundColor: LIGHT_OFF_WHITE }]} edges={['bottom']}>
            <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.inventoryListPageContent}>
                <View style={[styles.screenHeader, styles.inventoryHeaderCard]}>
                    <View style={styles.screenHeaderRow}>
                        <View style={[styles.inventoryTitleWrap, { flex: 1 }]}>
                            <View style={[styles.inventoryTitleIconWrap, { backgroundColor: WARNING_LIGHT }]}>
                                <Ionicons name="warning-outline" size={18} color={WARNING_ORANGE} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.screenTitle}>Damaged Overview</Text>
                                <Text style={styles.screenSubtitle}>All damaged-product monitoring in one place</Text>
                            </View>
                        </View>
                    </View>
                </View>

                <View style={styles.inventoryListBodyCard}>
                    <View style={{ padding: 14, paddingBottom: 10 }}>
                        <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                            <View style={{ flex: 1, backgroundColor: ERROR_LIGHT, borderRadius: 10, padding: 10 }}>
                                <Text style={{ color: GRAY_500, fontSize: 11, fontWeight: '700' }}>Damaged Products</Text>
                                <Text style={{ color: ERROR_RED, fontWeight: '900', fontSize: 18 }}>{damaged.length}</Text>
                            </View>
                            <View style={{ flex: 1, backgroundColor: LIGHT_BLUE, borderRadius: 10, padding: 10 }}>
                                <Text style={{ color: GRAY_500, fontSize: 11, fontWeight: '700' }}>Affected Units</Text>
                                <Text style={{ color: DARK_BLUE, fontWeight: '900', fontSize: 18 }}>{damagedUnits}</Text>
                            </View>
                            <View style={{ flex: 1, backgroundColor: WARNING_LIGHT, borderRadius: 10, padding: 10 }}>
                                <Text style={{ color: GRAY_500, fontSize: 11, fontWeight: '700' }}>Restore Ready</Text>
                                <Text style={{ color: WARNING_ORANGE, fontWeight: '900', fontSize: 18 }}>{damaged.length}</Text>
                            </View>
                        </View>
                    </View>

                    <View style={styles.listSectionHeaderInline}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                            <View>
                                <Text style={styles.listTitle}>Damaged Items</Text>
                                <Text style={styles.listSubtitle}>Showing {damaged.length} result{damaged.length !== 1 ? 's' : ''}</Text>
                            </View>
                            <View style={styles.inventoryActiveFilterPill}>
                                <Ionicons name="warning-outline" size={13} color={PRIMARY_BLUE} />
                                <Text style={styles.inventoryActiveFilterText}>Damaged</Text>
                            </View>
                        </View>
                    </View>

                    <View style={styles.listContentContainer}>
                        {damaged.length === 0 ? (
                            <View style={{ backgroundColor: PURE_WHITE, borderRadius: 10, padding: 12, borderWidth: 1, borderColor: GRAY_200 }}>
                                <Text style={{ color: GRAY_500 }}>No damaged items right now.</Text>
                            </View>
                        ) : damaged.map(p => renderRow(p))}
                    </View>
                </View>
            </ScrollView>
        </SafeAreaContextView>
    );
};

// === END DamagedItemsScreen ===


// --- Custom Screen Components (from DRAFT 1) ---

const LoginScreen = ({ handleLogin, openForgot, isLoggingIn, language = 'en' }) => {
    // ... (LoginScreen content remains the same)
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    // Login screen state

    return (
        <KeyboardAvoidingView
            style={styles.fullScreenCenter}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
            <ScrollView
                style={{ flex: 1, width: '100%' }}
                contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 24 }}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
            >
                <View style={styles.loginContainer}>
                    <Ionicons name="lock-closed" size={48} color={PRIMARY_BLUE} style={{ marginBottom: 20 }} />

                    <Text style={styles.loginTitle}>{t('loginTitle', language)}</Text>

                    <View style={styles.inputGroup}>
                        <Ionicons name="person-circle-outline" size={24} color="#666" style={styles.inputIcon} />
                        <TextInput
                            style={styles.input}
                            placeholder="Username (admin or staff)"
                            placeholderTextColor={GRAY_500}
                            value={username}
                            onChangeText={setUsername}
                            autoCapitalize="none"
                            autoCorrect={false}
                            selectionColor={PRIMARY_BLUE}
                            editable={!isLoggingIn}
                        />
                    </View>

                    <View style={[styles.inputGroup, { marginBottom: 30 }]}>
                        <Ionicons name="key-outline" size={24} color="#666" style={styles.inputIcon} />
                        <TextInput
                             style={styles.input}
                            placeholder="Password"
                            placeholderTextColor={GRAY_500}
                            value={password}
                            onChangeText={setPassword}
                            secureTextEntry={!showPassword}
                            autoCorrect={false}
                            selectionColor={PRIMARY_BLUE}
                            editable={!isLoggingIn}
                    />


                        <TouchableOpacity
                            style={styles.togglePassword}
                            activeOpacity={0.6}
                            onPress={() => setShowPassword(!showPassword)}
                        >
                            <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={24} color="#666" />
                        </TouchableOpacity>
                    </View>

                    <TouchableOpacity
                        style={[styles.loginButton, isLoggingIn ? styles.loginButtonDisabled : null]}
                        onPress={() => !isLoggingIn && handleLogin(username, password)}
                        disabled={isLoggingIn}
                        activeOpacity={0.7}
                        accessibilityRole="button"
                        accessibilityLabel={isLoggingIn ? 'Signing in, please wait' : 'Sign in'}
                    >
                        {isLoggingIn ? (
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                <ActivityIndicator size="small" color="#FFF" />
                                <Text style={styles.loginButtonText}>Signing in...</Text>
                            </View>
                        ) : (
                            <Text style={styles.loginButtonText}>Sign In</Text>
                        )}
                    </TouchableOpacity>

                    <TouchableOpacity activeOpacity={0.7} onPress={() => openForgot && openForgot(username)} disabled={isLoggingIn}>
                        <Text style={styles.forgotPassword}>Forgot Password?</Text>
                    </TouchableOpacity>
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
};


const ProductCard = ({ product, onEdit, onDelete, onPress, onClearExpiration, onSell, onMarkDamaged, lowStockThreshold = 5 }) => {
    const [showExpiryMonitor, setShowExpiryMonitor] = useState(false);
    // Uses quantity and expiry-derived status from local DB
    const thresholdNum = Number.isNaN(Number(lowStockThreshold)) ? 5 : Number(lowStockThreshold);
    const isLowStock = Number(product.quantity || 0) <= thresholdNum;
    const hasExpiryDate = !!product.expiration_date;
    const daysLeft = hasExpiryDate ? computeDaysLeft(product.expiration_date) : null;
    const expirySeverity = hasExpiryDate ? severityFor(daysLeft) : null;
    const isExpired = hasExpiryDate && daysLeft != null && daysLeft < 0;
    const isExpiringSoon = daysLeft != null && daysLeft >= 0 && daysLeft <= 7;
    const isAboutToExpire = daysLeft != null && daysLeft > 7 && daysLeft <= 30;
    const isExpiryUnknown = hasExpiryDate && daysLeft == null;

    const expiryLineText = (() => {
        if (!hasExpiryDate) return null;
        if (daysLeft == null) return 'Date needs review';
        if (daysLeft < 0) {
            const overdueDays = Math.abs(daysLeft);
            return `Expired ${overdueDays} day${overdueDays === 1 ? '' : 's'} ago`;
        }
        if (daysLeft === 0) return 'Expires today';
        if (daysLeft <= 30) return `Expiring in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`;
        return `${daysLeft} day${daysLeft === 1 ? '' : 's'} left`;
    })();

    const expiryStatusLabel = isExpired
        ? 'Expired'
        : isExpiringSoon
            ? 'Urgent'
            : isAboutToExpire
                ? 'Soon'
                : isExpiryUnknown
                    ? 'Invalid'
                    : 'Tracked';

    const expiryPillStyle = isExpired
        ? styles.expiryInfoPillExpired
        : isExpiringSoon || isAboutToExpire
            ? styles.expiryInfoPillWarning
            : styles.expiryInfoPillNormal;

    const expiryTextColor = isExpired
        ? ERROR_RED
        : isExpiringSoon || isAboutToExpire
            ? WARNING_ORANGE
            : PRIMARY_BLUE;

    const nameStyle = [styles.productName];
    const skuStyle = [styles.productSku];
    const priceStyle = [styles.productPrice];

    const cardAccessibilityStatus = isExpired
        ? 'expired'
        : isExpiringSoon
            ? 'expiring in 7 days or less'
            : isAboutToExpire
                ? 'expiring within 30 days'
                : hasExpiryDate
                    ? 'expiry tracked'
                    : 'no expiry date';

    return (
        <TouchableOpacity
            style={[styles.productCard, isLowStock && styles.productCardLowStockBorder, isExpired && styles.productCardExpired]}
            activeOpacity={0.9}
            onPress={() => onPress ? onPress(product) : null}
            accessible
            accessibilityRole="button"
            accessibilityLabel={`Open product details for ${product?.name || 'product'}. ${product?.quantity || 0} units available, ${cardAccessibilityStatus}.`}
        >
            <View style={styles.cardContent}>
                <View style={styles.productHeader}>
                    <View style={{ flex: 1 }}>
                        <Text style={nameStyle}>{product.name}</Text>
                        <Text style={skuStyle}>{product.category || 'Uncategorized'}</Text>
                    </View>

                    <Text style={priceStyle}>{formatPrice(product.price)}</Text>
                </View>

                <View style={styles.productDetailsRow}>
                    <View style={[styles.quantityPill, isLowStock && styles.quantityPillLow]}>
                        <Ionicons name="cube-outline" size={14} color={isLowStock ? ERROR_RED : PRIMARY_BLUE} />
                        <Text style={[styles.quantityText, isLowStock && { color: ERROR_RED }]}>{product.quantity} pcs</Text>
                    </View>

                    {hasExpiryDate ? (
                        <View style={[styles.expiryInfoPill, expiryPillStyle]}>
                            <Ionicons
                                name={expirySeverity?.icon || 'calendar-outline'}
                                size={14}
                                color={expiryTextColor}
                            />
                            <Text style={[styles.expiryInfoText, { color: expiryTextColor }]} numberOfLines={1}>
                                {expiryLineText}
                            </Text>
                        </View>
                    ) : null}
                </View>

                {hasExpiryDate && showExpiryMonitor ? (
                    <View style={[styles.productExpiryPanel, isExpired && styles.productExpiryPanelExpired]}>
                        <View style={styles.productExpiryTopRow}>
                            <View style={styles.productExpiryTitleWrap}>
                                <Ionicons name={expirySeverity?.icon || 'calendar-outline'} size={14} color={expiryTextColor} />
                                <Text style={[styles.productExpiryTitle, { color: expiryTextColor }]}>Expiry Monitor</Text>
                            </View>
                            <View style={[styles.productExpiryStatusChip, isExpired ? styles.productExpiryStatusChipExpired : styles.productExpiryStatusChipNormal]}>
                                <Text style={[styles.productExpiryStatusText, { color: expiryTextColor }]}>{expiryStatusLabel}</Text>
                            </View>
                        </View>

                        <View style={styles.productExpiryMetaRow}>
                            <View style={styles.productExpiryMetaChip}>
                                <Ionicons name="calendar-outline" size={12} color={GRAY_500} />
                                <Text style={styles.productExpiryMetaText}>Date: {formatDate(product.expiration_date)}</Text>
                            </View>
                            <View style={styles.productExpiryMetaChip}>
                                <Ionicons name="time-outline" size={12} color={expiryTextColor} />
                                <Text style={[styles.productExpiryMetaText, { color: expiryTextColor }]}>{expiryLineText}</Text>
                            </View>
                        </View>

                        <TouchableOpacity
                            onPress={(e) => {
                                e.stopPropagation();
                                Alert.alert(
                                    'Clear expiration',
                                    `Remove expiration date for ${product.name}? The product will no longer be flagged as expired.`,
                                    [
                                        { text: 'Cancel', style: 'cancel' },
                                        { text: 'Yes, clear', onPress: () => onClearExpiration && onClearExpiration(product.id) }
                                    ]
                                );
                            }}
                            style={styles.productExpiryClearButton}
                            accessibilityLabel={`Clear expiration for ${product.name}`}
                        >
                            <Ionicons name="close-circle-outline" size={14} color={GRAY_600} />
                            <Text style={styles.productExpiryClearText}>Clear Expiry</Text>
                        </TouchableOpacity>
                    </View>
                ) : null}
                
                {/* Use the new 'lastTransaction' field — show aligned under quantity */}
                {product.lastTransaction && (
                    <View style={{ paddingHorizontal: 16, marginTop: -6 }}>
                        <Text style={styles.lastNoteText} numberOfLines={1}>{product.lastTransaction}</Text>
                    </View>
                )}
            </View>

            <View style={styles.cardActions}>
                {/* Actions: Edit, Expiry Monitor toggle, Sell, Delete */}
                <TouchableOpacity
                    onPress={(e) => { e.stopPropagation(); onEdit(product); }}
                    style={styles.iconButton}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    accessibilityLabel={`Edit ${product.name}`}
                >
                    <Ionicons name="create-outline" size={18} color={PRIMARY_BLUE} />
                </TouchableOpacity>

                {hasExpiryDate ? (
                    <TouchableOpacity
                        onPress={(e) => {
                            e.stopPropagation();
                            setShowExpiryMonitor(prev => !prev);
                        }}
                        style={[styles.iconButton, showExpiryMonitor && styles.expiryMonitorToggleActive]}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        accessibilityRole="button"
                        accessibilityLabel={`${showExpiryMonitor ? 'Hide' : 'Show'} expiry monitor for ${product.name}`}
                    >
                        <Ionicons name={showExpiryMonitor ? 'calendar' : 'calendar-outline'} size={18} color={showExpiryMonitor ? WARNING_ORANGE : GRAY_600} />
                    </TouchableOpacity>
                ) : null}

                <TouchableOpacity
                    onPress={(e) => {
                        e.stopPropagation();
                        if (Number(product?.quantity || 0) <= 0) {
                            Alert.alert('Out of stock', `${product?.name || 'This product'} has no stock to sell.`);
                            return;
                        }
                        onSell && onSell(product);
                    }}
                    style={[styles.sellActionButton, Number(product?.quantity || 0) <= 0 && styles.sellActionButtonDisabled]}
                    disabled={Number(product?.quantity || 0) <= 0}
                    activeOpacity={Number(product?.quantity || 0) <= 0 ? 1 : 0.7}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    accessibilityLabel={`Mark ${product.name} as sold`}
                >
                    <Ionicons name="cart-outline" size={16} color={Number(product?.quantity || 0) <= 0 ? GRAY_500 : PURE_WHITE} />
                    <Text style={[styles.sellActionText, Number(product?.quantity || 0) <= 0 && styles.sellActionTextDisabled]}>
                        {Number(product?.quantity || 0) <= 0 ? 'Out of stock' : 'Sell'}
                    </Text>
                </TouchableOpacity>

                {typeof onMarkDamaged === 'function' ? (
                    <TouchableOpacity
                        onPress={(e) => {
                            e.stopPropagation();
                            onMarkDamaged(product);
                        }}
                        style={styles.iconButton}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        accessibilityLabel={`Mark ${product.name} as damaged`}
                    >
                        <Ionicons name="alert-circle-outline" size={18} color={WARNING_ORANGE} />
                    </TouchableOpacity>
                ) : null}

                <TouchableOpacity
                    onPress={(e) => {
                        e.stopPropagation();
                        if (!onDelete) return;
                        Alert.alert(
                            'Confirm Delete',
                            `Delete ${product.name}? This action cannot be undone.`,
                            [
                                { text: 'Cancel', style: 'cancel' },
                                { text: 'Delete', style: 'destructive', onPress: () => onDelete(product.id, product.name) }
                            ]
                        );
                    }}
                    style={[styles.iconButton, styles.iconButtonDelete]}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    accessibilityLabel={`Delete ${product.name}`}
                >
                    <Ionicons name="trash-outline" size={18} color={ERROR_RED} />
                </TouchableOpacity>
            </View>
        </TouchableOpacity>
    );
};

// --------------------------
// Additional UC Screens
// --------------------------

const ReportScreen = ({ products, activeConfig }) => {
    const totalValue = products.reduce((s, p) => s + ((p.price || 0) * (p.quantity || 0)), 0);
    const lowThreshold = Number.isNaN(Number(activeConfig?.low_stock_threshold)) ? 5 : Number(activeConfig?.low_stock_threshold);
    const lowStock = products.filter(p => Number(p.quantity || 0) <= lowThreshold).length;

    return (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 140 }}>
            <View style={styles.detailOuter}>
                <View style={styles.detailCard}>
            <Text style={[styles.formTitle]}>Inventory Report</Text>
            <View style={{ marginTop: 12 }}>
                <Text style={styles.helperText}>Total distinct products: <Text style={{ fontWeight: '800' }}>{products.length}</Text></Text>
                <Text style={styles.helperText}>Estimated inventory value: <Text style={{ fontWeight: '800' }}>{formatPrice(totalValue)}</Text></Text>
                <Text style={[styles.helperText, { marginTop: 8 }]}>Products low on stock (&le;5 units): <Text style={{ fontWeight: '800', color: ERROR_RED }}>{lowStock}</Text></Text>
            </View>
            <View style={{ height: 14 }} />
            <Text style={styles.label}>Top 10 Most Stocked</Text>
            {products.slice().sort((a,b)=> (b.quantity||0)-(a.quantity||0)).slice(0,10).map(p => (
                <View key={p.id} style={{ paddingVertical: 10, borderBottomWidth: 1, borderColor: GRAY_200 }}>
                    <Text style={{ fontWeight: '700' }}>{p.name} • {formatPrice(p.price)}</Text>
                    <Text style={styles.helperText}>{p.quantity} pcs</Text>
                </View>
            ))}
                </View>
            </View>
        </ScrollView>
    );
};

const StockHistoryScreen = ({ db }) => {
    const [rows, setRows] = React.useState([]);
    const [filter, setFilter] = React.useState('');
    const [expandedRowId, setExpandedRowId] = React.useState(null);

    const loadRows = useCallback(async () => {
        if (!db) { setRows([]); return; }
        try {
            const txs = await db.getAllAsync(`SELECT st.*, p.name as product_name FROM stock_transactions st LEFT JOIN products p ON p.id = st.product_id ORDER BY timestamp DESC LIMIT 200;`);
            setRows(txs || []);
        } catch (e) {
            console.error('Failed to load stock history', e);
        }
    }, [db]);

    useEffect(() => {
        loadRows();
    }, [loadRows]);

    useEffect(() => {
        if (!db) return;
        const intervalId = setInterval(() => {
            loadRows();
        }, REPORT_AUTO_REFRESH_MS);
        return () => clearInterval(intervalId);
    }, [db, loadRows]);

    const typeIcon = (type) => {
        switch((type || '').toUpperCase()) {
            case 'SALE': return { name: 'cart-outline', color: ERROR_RED };
            case 'RECEIPT': return { name: 'add-circle-outline', color: ACCENT_GREEN };
            case 'COUNT': return { name: 'clipboard-outline', color: GRAY_400 };
            case 'DAMAGED': return { name: 'alert-circle-outline', color: ERROR_RED };
            case 'ADJUSTMENT_MANUAL': return { name: 'create-outline', color: SECONDARY_BLUE };
            case 'ADJUSTMENT_COUNT': return { name: 'clipboard-outline', color: GRAY_400 };
            default: return { name: 'git-branch-outline', color: GRAY_400 };
        }
    };

    const visible = rows.filter(r => {
        if (!filter) return true;
        const f = filter.toLowerCase();
        return String(r.product_name || '').toLowerCase().includes(f)
            || String(r.note || '').toLowerCase().includes(f)
            || String(r.type || '').toLowerCase().includes(f);
    });

    return (
        <SafeAreaContextView style={[styles.fullScreen, { backgroundColor: LIGHT_OFF_WHITE }]}>
            <ScrollView contentContainerStyle={{ paddingBottom: 10 }} style={{ flex: 1 }}>
                <View style={[styles.screenHeader, styles.inventoryHeaderCard]}>
                    <View style={styles.screenHeaderRow}>
                        <View style={[styles.inventoryTitleWrap, { flex: 1 }]}>
                            <View style={[styles.inventoryTitleIconWrap, { backgroundColor: PRIMARY_BLUE + '20' }]}>
                                <Ionicons name="time-outline" size={18} color={PRIMARY_BLUE} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.screenTitle}>Stock History</Text>
                                <Text style={styles.screenSubtitle}>{rows.length} total transactions • showing {visible.length}</Text>
                            </View>
                        </View>
                    </View>
                </View>

                <View style={styles.inventoryListBodyCard}>
                    <View style={{ marginBottom: 8, paddingHorizontal: 14, paddingTop: 14 }}>
                        <View style={styles.searchBarRow}>
                            <Ionicons name="search-outline" size={16} color={GRAY_400} style={{ marginRight: 8 }} />
                            <TextInput placeholder="Filter by product, type, or note" value={filter} onChangeText={setFilter} style={styles.smallSearchInput} autoCapitalize='none' />
                            {filter ? (
                                <TouchableOpacity activeOpacity={0.7} onPress={() => setFilter('')} style={{ marginLeft: 8 }}>
                                    <Ionicons name="close-circle" size={18} color={GRAY_400} />
                                </TouchableOpacity>
                            ) : null}
                        </View>
                    </View>

                    <View style={styles.listSectionHeaderInline}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                            <View>
                                <Text style={styles.listTitle}>Transactions</Text>
                                <Text style={styles.listSubtitle}>Showing {visible.length} result{visible.length !== 1 ? 's' : ''}</Text>
                            </View>
                            <View style={styles.inventoryActiveFilterPill}>
                                <Ionicons name="time-outline" size={13} color={PRIMARY_BLUE} />
                                <Text style={styles.inventoryActiveFilterText}>Stock</Text>
                            </View>
                        </View>
                    </View>

                    <View style={{ paddingHorizontal: 14, paddingBottom: 14, paddingTop: 8 }}>
                {visible.length === 0 ? (
                    <View style={{ paddingVertical: 24, alignItems: 'center' }}>
                        <Ionicons name="time-outline" size={48} color={GRAY_300} />
                        <Text style={[styles.helperText, { marginTop: 8 }]}>No matching stock activity.</Text>
                    </View>
                ) : visible.map(r => {
                    const icon = typeIcon(r.type);
                    const qty = Number.isFinite(Number(r.quantity_change)) ? Number(r.quantity_change) : 0;
                    const qtyLabel = qty >= 0 ? `+${qty}` : `${qty}`;
                    const qtyColor = qty >= 0 ? ACCENT_GREEN : ERROR_RED;
                    const ts = r.timestamp ? (new Date(r.timestamp).toLocaleString()) : '';
                    const isExpanded = expandedRowId === r.id;

                    return (
                        <View key={r.id} style={styles.productCard}>
                            <View style={styles.cardContent}>
                                <View style={[styles.productHeader, { marginBottom: 8 }]}> 
                                    <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, paddingRight: 8 }}>
                                        <View style={[styles.stockIconWrap, { backgroundColor: icon.color + '20', marginRight: 10 }]}> 
                                            <Ionicons name={icon.name} size={20} color={icon.color} />
                                        </View>
                                        <View style={{ flex: 1 }}>
                                            <Text style={[styles.productName, { fontSize: 16, marginBottom: 2 }]} numberOfLines={1}>{r.product_name || r.product_id}</Text>
                                            <Text style={styles.productSku}>{String(r.type || 'TRANSACTION').replace(/_/g, ' ')}</Text>
                                        </View>
                                    </View>
                                    <View style={[styles.qtyBadge, { backgroundColor: qtyColor + '1A', borderColor: qtyColor }]}>
                                        <Text style={[styles.qtyBadgeText, { color: qtyColor }]}>{qtyLabel} pcs</Text>
                                    </View>
                                </View>

                                <View style={{ paddingHorizontal: 16 }}>
                                    <Text numberOfLines={2} style={[styles.stockNote, { marginTop: 0 }]}>{r.note || `${r.type} • ${r.prev_quantity || '-'} → ${r.new_quantity || '-'}`}</Text>
                                    <Text style={[styles.stockTimestamp, { marginTop: 6, marginBottom: 0 }]}>Time: {ts || '—'}</Text>

                                    {isExpanded ? (
                                        <View style={{ marginTop: 8, backgroundColor: LIGHT_OFF_WHITE, borderRadius: 10, borderWidth: 1, borderColor: GRAY_200, padding: 10 }}>
                                            <Text style={[styles.helperText, { marginLeft: 0, marginTop: 0 }]}>Type: {String(r.type || '—')}</Text>
                                            <Text style={[styles.helperText, { marginLeft: 0, marginTop: 4 }]}>Previous: {r.prev_quantity ?? '—'} • New: {r.new_quantity ?? '—'}</Text>
                                            <Text style={[styles.helperText, { marginLeft: 0, marginTop: 4 }]}>Product ID: {r.product_id || '—'}</Text>
                                        </View>
                                    ) : null}
                                </View>

                                <View style={styles.cardActions}>
                                    <TouchableOpacity
                                        onPress={() => setExpandedRowId(prev => (prev === r.id ? null : r.id))}
                                        style={styles.iconButton}
                                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                                        accessibilityLabel={`${isExpanded ? 'Hide' : 'Show'} stock transaction details`}
                                    >
                                        <Ionicons name={isExpanded ? 'chevron-up-outline' : 'chevron-down-outline'} size={18} color={PRIMARY_BLUE} />
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        onPress={() => setFilter(String(r.product_name || ''))}
                                        style={styles.iconButton}
                                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                                        accessibilityLabel={`Filter by ${r.product_name || 'this product'}`}
                                    >
                                        <Ionicons name="funnel-outline" size={18} color={PRIMARY_BLUE} />
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        onPress={() => setFilter('')}
                                        style={[styles.iconButton, styles.iconButtonDelete]}
                                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                                        accessibilityLabel="Clear stock filter"
                                    >
                                        <Ionicons name="close-circle-outline" size={18} color={ERROR_RED} />
                                    </TouchableOpacity>
                                </View>
                            </View>
                        </View>
                    );
                })}
                    </View>
                </View>
            </ScrollView>
        </SafeAreaContextView>
    );
};

const UsersScreen = ({ db, setCurrentUser, currentUser, onRequireRelogin }) => {
    const [users, setUsers] = React.useState([]);
    const [editingUser, setEditingUser] = React.useState(null);
    const [newUser, setNewUser] = React.useState({ username: '', password: '', role: 'Staff' });

    const load = useCallback(async () => {
        if (!db) return setUsers([]);
        try {
            let hadQueueError = false;
            // users table uses username as primary key (no numeric id column)
            const all = await db.getAllAsync(`SELECT username, role FROM users ORDER BY username COLLATE NOCASE ASC;`);
            // Normalize rows to include a stable key
            setUsers((all || []).map(r => ({ username: r.username, role: r.role })));
        } catch (e) { console.error(e); }
    }, [db]);

    useEffect(() => { load(); }, [load]);

    const addUser = async () => {
        if (currentUser?.role !== 'Administrator') { Alert.alert('Access denied', 'Only administrators may create users.'); return; }
        const username = String(newUser.username || '').trim();
        const password = String(newUser.password || '').trim();
        if (!username || !password) { Alert.alert('Missing', 'Username and password are required.'); return; }
        try {
            const pwdHash = await hashPassword(password);
            await db.runAsync(
                `INSERT INTO users (username, password, role, security_question, security_answer) VALUES (?, ?, ?, ?, ?);`,
                [username, pwdHash, newUser.role || 'Staff', null, null]
            );
            setNewUser({ username: '', password: '', role: 'Staff' });
            await load();
            Alert.alert('Success', 'User created successfully.');
        } catch (e) {
            Alert.alert('Create Failed', e?.message || String(e));
        }
    };

    const deleteUser = async (username) => {
        if (currentUser?.role !== 'Administrator') { Alert.alert('Access denied', 'Only administrators may delete users.'); return; }
        if (!username) return;
        try {
            // Prevent deleting logged-in admin
            if (currentUser?.username === username) { Alert.alert('Forbidden', 'You cannot delete your own account while logged in.'); return; }

            // Don't allow removing the last admin
            const admins = await db.getFirstAsync(`SELECT COUNT(1) as cnt FROM users WHERE role = 'Administrator';`);
            const adminCount = Number(admins?.cnt || admins?.COUNT || 0);
            const targetRow = await db.getFirstAsync(`SELECT role FROM users WHERE username = ?;`, [username]);
            const targetIsAdmin = targetRow?.role === 'Administrator';
            if (targetIsAdmin && adminCount <= 1) {
                Alert.alert('Cannot Delete', 'Cannot delete the last administrator account. Create another admin before removing this one.');
                return;
            }

            await db.runAsync(`DELETE FROM users WHERE username = ?;`, [username]);
            await load();
            if (currentUser?.username === username) setCurrentUser(null);
        } catch (e) {
            Alert.alert('Delete Failed', e?.message || String(e));
        }
    };

    // Edit user helper
    const openEditUser = (u) => {
        setEditingUser({ username: u.username, role: u.role, password: '' });
    };

    const saveEditUser = async () => {
        if (currentUser?.role !== 'Administrator') { Alert.alert('Access denied', 'Only administrators may edit users.'); return; }
        if (!editingUser?.username) return;
        try {
            const isCurrentSessionUser = String(editingUser.username || '') === String(currentUser?.username || '');
            const changedPassword = !!(editingUser.password && editingUser.password.length > 0);
            if (editingUser.password && editingUser.password.length > 0) {
                const pwdHash = await hashPassword(editingUser.password);
                await db.runAsync(`UPDATE users SET password = ? WHERE username = ?;`, [pwdHash, editingUser.username]);
            }
            await db.runAsync(`UPDATE users SET role = ? WHERE username = ?;`, [editingUser.role, editingUser.username]);
            setEditingUser(null);
            await load();
            if (isCurrentSessionUser && changedPassword && typeof onRequireRelogin === 'function') {
                Alert.alert('Security Notice', 'Password updated. Please log in again.');
                onRequireRelogin('password_changed');
                return;
            }
        } catch (e) {
            Alert.alert('Update Failed', e?.message || String(e));
        }
    };

    const cancelEdit = () => setEditingUser(null);

    const adminCount = React.useMemo(() => users.filter(u => String(u.role || '').toLowerCase() === 'administrator').length, [users]);
    const staffCount = React.useMemo(() => users.filter(u => String(u.role || '').toLowerCase() === 'staff').length, [users]);
    const canManageUsers = currentUser?.role === 'Administrator';
    return (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 120 }}>
            <View style={{ backgroundColor: PURE_WHITE, borderRadius: 14, borderWidth: 1, borderColor: GRAY_200, padding: 14 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Ionicons name="people-outline" size={22} color={PRIMARY_BLUE} />
                    <Text style={{ marginLeft: 8, fontSize: 19, fontWeight: '800', color: DARK_BLUE }}>User Accounts</Text>
                </View>
                <Text style={[styles.helperText, { marginLeft: 0, marginTop: 6 }]}>Manage local users (offline accounts)</Text>
                <View style={styles.userAccountCurrentSessionPill}>
                    <Ionicons name="shield-checkmark-outline" size={14} color={PRIMARY_BLUE} />
                    <Text style={styles.userAccountCurrentSessionText}>Signed in as: {currentUser?.username || 'Unknown'} ({currentUser?.role || 'No role'})</Text>
                </View>

                <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                    <View style={{ flex: 1, backgroundColor: LIGHT_BLUE, borderRadius: 10, borderWidth: 1, borderColor: GRAY_200, padding: 10 }}>
                        <Text style={{ fontSize: 11, color: GRAY_500, fontWeight: '700' }}>Total Users</Text>
                        <Text style={{ fontSize: 18, fontWeight: '900', color: DARK_BLUE }}>{users.length}</Text>
                    </View>
                    <View style={{ flex: 1, backgroundColor: LIGHT_BLUE, borderRadius: 10, borderWidth: 1, borderColor: GRAY_200, padding: 10 }}>
                        <Text style={{ fontSize: 11, color: GRAY_500, fontWeight: '700' }}>Administrators</Text>
                        <Text style={{ fontSize: 18, fontWeight: '900', color: PRIMARY_BLUE }}>{adminCount}</Text>
                    </View>
                    <View style={{ flex: 1, backgroundColor: LIGHT_BLUE, borderRadius: 10, borderWidth: 1, borderColor: GRAY_200, padding: 10 }}>
                        <Text style={{ fontSize: 11, color: GRAY_500, fontWeight: '700' }}>Staff</Text>
                        <Text style={{ fontSize: 18, fontWeight: '900', color: ACCENT_GREEN }}>{staffCount}</Text>
                    </View>
                </View>
            </View>

            <View style={{ marginTop: 12, backgroundColor: PURE_WHITE, borderRadius: 14, borderWidth: 1, borderColor: GRAY_200, padding: 12 }}>
                <Text style={[styles.label, { marginTop: 0, marginBottom: 8 }]}>User List</Text>
                {users.length === 0 ? (
                    <Text style={[styles.helperText, { marginLeft: 0 }]}>No users found.</Text>
                ) : users.map(u => (
                    <View key={u.username} style={[styles.userAccountRowCard, currentUser?.username === u.username && styles.userAccountRowCardActive]}>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <View style={styles.userAccountAvatarWrap}>
                                <Text style={styles.userAccountAvatarText}>{String(u.username || '?').charAt(0).toUpperCase()}</Text>
                            </View>
                            <View style={{ flex: 1, paddingRight: 8 }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                                    <Text style={{ fontWeight: '900', color: DARK_BLUE, fontSize: 15 }} numberOfLines={1}>{u.username}</Text>
                                    {currentUser?.username === u.username ? (
                                        <View style={styles.userAccountCurrentBadge}>
                                            <Text style={styles.userAccountCurrentBadgeText}>Current</Text>
                                        </View>
                                    ) : null}
                                </View>
                                <View style={{ marginTop: 6, alignSelf: 'flex-start', backgroundColor: u.role === 'Administrator' ? LIGHT_BLUE : '#ECFDF5', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4 }}>
                                    <Text style={{ fontSize: 11, fontWeight: '700', color: u.role === 'Administrator' ? PRIMARY_BLUE : ACCENT_GREEN }}>{u.role}</Text>
                                </View>
                            </View>
                        </View>
                        <View style={styles.userAccountActionRow}>
                            <TouchableOpacity activeOpacity={0.7} onPress={() => openEditUser(u)} style={styles.userAccountActionButton} accessibilityLabel={`Edit ${u.username}`}>
                                <Ionicons name="create-outline" size={16} color={PRIMARY_BLUE} />
                                <Text style={styles.userAccountActionText}>Edit</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                activeOpacity={0.7}
                                onPress={() => {
                                if (currentUser?.role !== 'Administrator') { Alert.alert('Access denied', 'Only administrators can switch the active user.'); return; }
                                setCurrentUser(u);
                            }}
                                disabled={currentUser?.username === u.username}
                                style={[styles.userAccountActionButton, currentUser?.username === u.username && styles.userAccountActionButtonDisabled]}
                                accessibilityLabel={`Switch to ${u.username}`}
                            >
                                <Ionicons name="person-circle-outline" size={16} color={currentUser?.username === u.username ? GRAY_500 : PRIMARY_BLUE} />
                                <Text style={[styles.userAccountActionText, currentUser?.username === u.username && { color: GRAY_500 }]}>Switch</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                activeOpacity={0.7}
                                onPress={() => {
                                    Alert.alert(
                                        'Delete User',
                                        `Delete ${u.username}? This action cannot be undone.`,
                                        [
                                            { text: 'Cancel', style: 'cancel' },
                                            { text: 'Delete', style: 'destructive', onPress: () => deleteUser(u.username) }
                                        ]
                                    );
                                }}
                                style={[styles.userAccountActionButton, styles.userAccountActionDeleteButton]}
                                accessibilityLabel={`Delete ${u.username}`}
                            >
                                <Ionicons name="trash-outline" size={16} color={ERROR_RED} />
                                <Text style={[styles.userAccountActionText, { color: ERROR_RED }]}>Delete</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                ))}
            </View>

            <View style={styles.userAccountCreateCard}>
                <Text style={[styles.label, { marginTop: 0, marginBottom: 6 }]}>Create New User</Text>

                <Text style={styles.userAccountCreateFieldLabel}>Username</Text>
                <View style={styles.userAccountCompactInputRow}>
                    <View style={styles.userAccountCompactInputIconWrap}>
                        <Ionicons name="person-outline" size={15} color={PRIMARY_BLUE} />
                    </View>
                    <TextInput
                        style={styles.userAccountCompactInput}
                        placeholder='Enter username'
                        placeholderTextColor={GRAY_500}
                        value={newUser.username}
                        onChangeText={(t)=>setNewUser(prev=>({ ...prev, username: t }))}
                        autoCapitalize='none'
                        returnKeyType='next'
                    />
                </View>

                <Text style={[styles.userAccountCreateFieldLabel, { marginTop: 4 }]}>Password</Text>
                <View style={[styles.userAccountCompactInputRow, { marginTop: 4 }]}>
                    <View style={styles.userAccountCompactInputIconWrap}>
                        <Ionicons name="lock-closed-outline" size={15} color={PRIMARY_BLUE} />
                    </View>
                    <TextInput
                        style={styles.userAccountCompactInput}
                        placeholder='Enter password'
                        placeholderTextColor={GRAY_500}
                        secureTextEntry
                        autoCapitalize='none'
                        value={newUser.password}
                        onChangeText={(t)=>setNewUser(prev=>({ ...prev, password: t }))}
                        returnKeyType='done'
                        onSubmitEditing={addUser}
                    />
                </View>

                <Text style={[styles.userAccountCreateFieldLabel, { marginTop: 4 }]}>Role</Text>
                <View style={[styles.userAccountRoleRow, { marginTop: 4 }]}>
                    <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() => setNewUser(prev => ({ ...prev, role: 'Staff' }))}
                        style={[styles.userAccountRoleButton, newUser.role === 'Staff' ? styles.userAccountRoleButtonActive : null]}
                    >
                        <Text style={[styles.userAccountRoleButtonText, newUser.role === 'Staff' ? styles.userAccountRoleButtonTextActive : null]}>Staff</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() => setNewUser(prev => ({ ...prev, role: 'Administrator' }))}
                        style={[styles.userAccountRoleButton, newUser.role === 'Administrator' ? styles.userAccountRoleButtonActive : null]}
                    >
                        <Text style={[styles.userAccountRoleButtonText, newUser.role === 'Administrator' ? styles.userAccountRoleButtonTextActive : null]}>Administrator</Text>
                    </TouchableOpacity>
                </View>

                <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 8 }}>
                    <TouchableOpacity
                        activeOpacity={0.7}
                        style={[styles.saveButton, styles.userAccountSaveButtonCompact, !canManageUsers && styles.disabledActionButton]}
                        disabled={!canManageUsers}
                        onPress={addUser}
                    >
                        <Text style={[styles.saveButtonText, styles.userAccountSaveButtonCompactText, !canManageUsers && styles.disabledActionButtonText]}>Create User</Text>
                    </TouchableOpacity>
                </View>
            </View>

            {/* Edit User Modal */}
            <Modal visible={!!editingUser} transparent animationType="slide" onRequestClose={cancelEdit}>
                <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'center', padding: 20 }}>
                    <View style={styles.userAccountEditModalCard}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                            <Ionicons name="create-outline" size={18} color={PRIMARY_BLUE} />
                            <Text style={[styles.formTitle, { marginBottom: 0, marginLeft: 8 }]}>{editingUser?.username ? `Edit ${editingUser.username}` : 'Edit User'}</Text>
                        </View>

                        <Text style={[styles.helperText, { marginLeft: 0, marginBottom: 6 }]}>Role</Text>
                        <View style={{ flexDirection: 'row', marginBottom: 10, gap: 8 }}>
                            <TouchableOpacity activeOpacity={0.7} onPress={() => setEditingUser(prev=>({...prev, role: 'Staff'}))} style={[styles.smallPill, { backgroundColor: editingUser?.role === 'Staff' ? LIGHT_BLUE : PURE_WHITE, borderColor: editingUser?.role === 'Staff' ? PRIMARY_BLUE : GRAY_200, marginBottom: 0 }]}><Text style={{ fontWeight: '700' }}>Staff</Text></TouchableOpacity>
                            <TouchableOpacity activeOpacity={0.7} onPress={() => setEditingUser(prev=>({...prev, role: 'Administrator'}))} style={[styles.smallPill, { backgroundColor: editingUser?.role === 'Administrator' ? LIGHT_BLUE : PURE_WHITE, borderColor: editingUser?.role === 'Administrator' ? PRIMARY_BLUE : GRAY_200, marginBottom: 0 }]}><Text style={{ fontWeight: '700' }}>Administrator</Text></TouchableOpacity>
                        </View>

                        <Text style={[styles.helperText, { marginLeft: 0, marginBottom: 6 }]}>New Password (leave blank to keep current)</Text>
                        <View style={styles.userAccountInputRow}>
                            <View style={styles.userAccountInputIconWrap}>
                                <Ionicons name="lock-closed-outline" size={18} color={PRIMARY_BLUE} />
                            </View>
                            <TextInput
                                style={styles.userAccountInput}
                                placeholder='Enter new password'
                                placeholderTextColor={GRAY_500}
                                secureTextEntry
                                value={editingUser?.password || ''}
                                onChangeText={(t)=>setEditingUser(prev=>({...prev, password: t}))}
                            />
                        </View>

                        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 12 }}>
                            <TouchableOpacity activeOpacity={0.7} style={[styles.cancelButton, { marginRight: 8 }]} onPress={cancelEdit}><Text style={styles.cancelButtonText}>Cancel</Text></TouchableOpacity>
                            <TouchableOpacity activeOpacity={0.7} style={styles.saveButton} onPress={saveEditUser}><Text style={styles.saveButtonText}>Save Changes</Text></TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </ScrollView>
    );
};

const RecentSalesScreen = ({ db }) => {
    const [sales, setSales] = React.useState([]);

    const loadRecentSales = useCallback(async () => {
        if (!db) { setSales([]); return; }
        try {
            // Join sale_items to surface product names per sold item
            const rows = await db.getAllAsync(`
                    SELECT
                        si.id AS sale_item_id,
                        s.id AS sale_id,
                        s.timestamp,
                        s.total,
                        s.cashier,
                        s.note,
                        si.product_id,
                        si.quantity,
                        si.price,
                        p.name AS product_name
                    FROM sale_items si
                    JOIN sales s ON si.sale_id = s.id
                    LEFT JOIN products p ON p.id = si.product_id
                    ORDER BY s.timestamp DESC
                    LIMIT 200;
                `);
            setSales(rows || []);
        } catch (e) { console.error('Failed to load recent sales', e); }
    }, [db]);

    useEffect(() => {
        loadRecentSales();
    }, [loadRecentSales]);

    useEffect(() => {
        if (!db) return;
        const intervalId = setInterval(() => {
            loadRecentSales();
        }, REPORT_AUTO_REFRESH_MS);
        return () => clearInterval(intervalId);
    }, [db, loadRecentSales]);

    return (
        <ScrollView style={{ padding: 16 }}>
            <Text style={[styles.formTitle]}>Recent Sales</Text>
            {sales.length === 0 ? (
                <View style={{ alignItems: 'center', marginTop: 40 }}>
                    <Ionicons name="receipt-outline" size={48} color={GRAY_300} style={{ marginBottom: 12 }} />
                    <Text style={[styles.helperText, { fontSize: 16, color: GRAY_400 }]}>No sales activity recorded recently</Text>
                </View>
            ) : (
                <View style={{ gap: 12 }}>
                    {sales.slice(0, 40).map(s => (
                        <View key={s.sale_item_id || `${s.sale_id}-${s.product_id}`} style={{
                            backgroundColor: PURE_WHITE,
                            borderRadius: 12,
                            padding: 16,
                            shadowColor: '#0B3D91',
                            shadowOffset: { width: 0, height: 4 },
                            shadowOpacity: 0.08,
                            shadowRadius: 10,
                            elevation: 3,
                            flexDirection: 'row',
                            alignItems: 'center',
                        }}>
                            <View style={{
                                width: 44,
                                height: 44,
                                borderRadius: 12,
                                backgroundColor: LIGHT_BLUE,
                                alignItems: 'center',
                                justifyContent: 'center',
                                marginRight: 14,
                            }}>
                                <Ionicons name="pricetag-outline" size={26} color={PRIMARY_BLUE} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={{ fontWeight: '800', fontSize: 15, color: DARK_BLUE }}>
                                    #{s.sale_id} <Text style={{ fontWeight: '400', color: GRAY_400, fontSize: 13 }}>• {s.timestamp ? new Date(s.timestamp).toLocaleString() : ''}</Text>
                                </Text>
                                <Text style={[styles.helperText, { marginTop: 4, fontSize: 13 }]}>
                                    <Text style={{ fontWeight: '700' }}>{s.product_name || String(s.product_id || '—')}</Text>
                                    <Text style={{ color: GRAY_500 }}>  ×{s.quantity ?? 1}</Text>
                                    {typeof s.price !== 'undefined' ? <Text style={{ color: GRAY_400 }}> • {formatPrice(s.price)}</Text> : null}
                                </Text>
                                <Text style={[styles.helperText, { marginTop: 6, fontSize: 13 }]}>Total: <Text style={{ fontWeight: '700', color: ACCENT_GREEN }}>{typeof s.total !== 'undefined' ? formatPrice(s.total) : '—'}</Text></Text>
                                {s.note ? <Text style={[styles.helperText, { fontSize: 12, marginTop: 6 }]}><Ionicons name="document-text-outline" size={13} color={GRAY_400} /> {s.note}</Text> : null}
                            </View>
                        </View>
                    ))}
                </View>
            )}
        </ScrollView>
    );
};

// --- About to Expire Screen (Modern UI Design) ---
const AboutToExpireScreen = ({ db, onUpdatedExpiration, setScreen }) => {
    const [rows, setRows] = React.useState([]);
    const [lookaheadDays, setLookaheadDays] = React.useState(30);
    const [customDays, setCustomDays] = React.useState('');
    const [refreshToken, setRefreshToken] = React.useState(0);
    const screenWidth = useScreenWidth();

    useEffect(() => {
        let mounted = true;
        (async () => {
            if (!db) return;
            try {
                const now = new Date();
                const cutoffDate = new Date(now.setDate(now.getDate() + Number(lookaheadDays)));
                const cutoffIso = cutoffDate.toISOString();

                const items = await db.getAllAsync(`SELECT id, name, quantity, sku, expiration_date, price FROM products WHERE is_deleted = 0 AND expiration_date IS NOT NULL AND expiration_date <> '' AND expiration_date <= ? ORDER BY expiration_date ASC;`, [cutoffIso]);

                const enriched = (items || []).map(it => {
                    const daysLeft = computeDaysLeft(it.expiration_date);
                    const sev = severityFor(daysLeft);
                    return { ...it, daysLeft, severity: sev };
                });

                const visible = enriched.filter(it => Number(it.daysLeft) > 0 && Number(it.daysLeft) <= Number(lookaheadDays));
                if (mounted) setRows(visible);
            } catch (e) { console.error('Failed to load expiring items', e); }
        })();
        return () => { mounted = false; };
    }, [db, lookaheadDays, refreshToken]);

    const updateExpiration = async (id, isoDate) => {
        if (!db) return;
        try {
            const now = new Date().toISOString();
            await db.runAsync(`UPDATE products SET expiration_date = ?, is_synced = 0, updated_at = ? WHERE id = ?;`, [isoDate, now, id]);
            setRefreshToken(prev => prev + 1);
            if (typeof onUpdatedExpiration === 'function') {
                try { await onUpdatedExpiration(); } catch (e) { /* ignore */ }
            }
            Alert.alert('Success', 'Expiration date updated');
        } catch (e) {
            console.error('Failed to update expiration_date', e);
            Alert.alert('Error', 'Unable to update expiration.');
        }
    };

    const quickOptions = [7, 14, 30, 90];
    const soonestDays = rows.length > 0
        ? Math.max(0, Math.min(...rows.map(r => Number(r.daysLeft || 0))))
        : null;

    return (
        <SafeAreaContextView style={[styles.fullScreen, { backgroundColor: LIGHT_OFF_WHITE }]}>
            <ScrollView contentContainerStyle={{ paddingTop: 16, paddingHorizontal: 16, paddingBottom: 20 }} style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
                <View style={[styles.screenHeader, styles.inventoryHeaderCard]}>
                    <View style={styles.screenHeaderRow}>
                        <View style={[styles.inventoryTitleWrap, { flex: 1 }]}>
                            <View style={[styles.inventoryTitleIconWrap, { backgroundColor: WARNING_LIGHT }] }>
                                <Ionicons name="hourglass-outline" size={18} color={WARNING_ORANGE} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.screenTitle}>About to Expire</Text>
                                <Text style={styles.screenSubtitle}>Next {lookaheadDays} days</Text>
                            </View>
                        </View>
                        <TouchableOpacity
                            onPress={() => setScreen && setScreen('expiredItems')}
                            style={styles.searchToggleButton}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            accessibilityRole="button"
                            accessibilityLabel="Open expired items"
                        >
                            <Ionicons name="alert-circle-outline" size={20} color={ERROR_RED} />
                        </TouchableOpacity>
                    </View>
                    <View style={styles.inventoryHeaderStats}>
                        <View style={styles.inventoryStatPill}>
                            <Text style={styles.inventoryStatLabel}>At Risk</Text>
                            <Text style={[styles.inventoryStatValue, { color: WARNING_ORANGE }]}>{rows.length}</Text>
                        </View>
                        <View style={styles.inventoryStatPill}>
                            <Text style={styles.inventoryStatLabel}>Soonest</Text>
                            <Text style={[styles.inventoryStatValue, { color: ERROR_RED }]}>{soonestDays !== null ? `${soonestDays}d` : '—'}</Text>
                        </View>
                    </View>
                </View>

                <View style={styles.inventoryListBodyCard}>
                <View style={styles.listSectionHeaderInline}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                        <View>
                            <Text style={styles.listTitle}>Expiring Products</Text>
                            <Text style={styles.listSubtitle}>Showing {rows.length} result{rows.length !== 1 ? 's' : ''}</Text>
                        </View>
                        <View style={styles.inventoryActiveFilterPill}>
                            <Ionicons name="time-outline" size={13} color={WARNING_ORANGE} />
                            <Text style={[styles.inventoryActiveFilterText, { color: WARNING_ORANGE }]}>{lookaheadDays} days</Text>
                        </View>
                    </View>
                </View>

                <View style={{ marginBottom: 14, paddingHorizontal: 14 }}>
                    <Text style={[styles.label, { marginTop: 0, marginBottom: 8, marginLeft: 0, alignSelf: 'flex-start' }]}>Time frame</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterChipsContainer}>
                        {quickOptions.map(opt => (
                            <TouchableOpacity
                                key={opt}
                                onPress={() => { setLookaheadDays(opt); setCustomDays(''); }}
                                style={[styles.chip, lookaheadDays === opt && styles.chipActive]}
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            >
                                <Ionicons name="time-outline" size={15} color={lookaheadDays === opt ? PURE_WHITE : PRIMARY_BLUE} style={{ marginRight: 6 }} />
                                <Text style={[styles.chipText, lookaheadDays === opt && styles.chipTextActive]}>{opt} Days</Text>
                            </TouchableOpacity>
                        ))}
                    </ScrollView>
                </View>

                {rows.length === 0 ? (
                    <View style={[styles.emptyStateContainer, { backgroundColor: PURE_WHITE, borderRadius: 14, padding: 32, marginTop: 24 }]}>
                        <Ionicons name="checkmark-circle-outline" size={72} color={ACCENT_GREEN} />
                        <Text style={[styles.emptyStateText, { marginTop: 14, color: DARK_BLUE }]}>All clear!</Text>
                        <Text style={[styles.emptyStateSubText, { color: GRAY_500, marginTop: 8 }]}>No products expiring in the next {lookaheadDays} days.</Text>
                    </View>
                ) : (
                    <View style={{ gap: 12 }}>
                        {rows.map((r) => (
                            <View
                                key={r.id}
                                style={{
                                    backgroundColor: PURE_WHITE,
                                    borderRadius: 14,
                                    padding: 14,
                                    borderWidth: 1,
                                    borderColor: GRAY_200,
                                    borderLeftWidth: 4,
                                    borderLeftColor: r.severity?.color || PRIMARY_BLUE,
                                }}
                            >
                                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                                    <View style={{
                                        width: 38,
                                        height: 38,
                                        borderRadius: 10,
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        backgroundColor: r.severity?.bgColor || LIGHT_BLUE,
                                        marginRight: 10
                                    }}>
                                        <Ionicons name={r.severity?.icon || 'cube-outline'} size={18} color={r.severity?.color || PRIMARY_BLUE} />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={[styles.productName, { color: DARK_BLUE, fontSize: 16 }]} numberOfLines={2}>{r.name}</Text>
                                    </View>
                                    <View style={{
                                        minWidth: 62,
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        paddingHorizontal: 10,
                                        paddingVertical: 6,
                                        borderRadius: 8,
                                        backgroundColor: r.severity?.bgColor || LIGHT_BLUE,
                                        borderWidth: 1,
                                        borderColor: r.severity?.color || PRIMARY_BLUE
                                    }}>
                                        <Text style={[styles.badgeText, { color: r.severity?.color || PRIMARY_BLUE }]}>
                                            {r.daysLeft !== null ? `${Math.max(0, r.daysLeft)}d` : '—'}
                                        </Text>
                                    </View>
                                </View>

                                <View style={{
                                    backgroundColor: GRAY_50,
                                    borderRadius: 10,
                                    borderWidth: 1,
                                    borderColor: GRAY_200,
                                    padding: 10,
                                    marginTop: 4
                                }}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                            <Ionicons name="cube-outline" size={14} color={GRAY_500} />
                                            <Text style={[styles.helperText, { marginLeft: 6, color: DARK_BLUE, fontWeight: '700' }]}>{r.quantity} pcs</Text>
                                        </View>
                                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                            <Ionicons name="calendar-outline" size={14} color={GRAY_500} />
                                            <Text style={[styles.helperText, { marginLeft: 6, color: DARK_BLUE, fontWeight: '700' }]}>{r.expiration_date ? formatShortDate(r.expiration_date) : '—'}</Text>
                                        </View>
                                    </View>
                                </View>

                                <View style={{ flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', marginTop: 12, borderTopWidth: 1, borderTopColor: GRAY_200, paddingTop: 8 }}>
                                    <TouchableOpacity
                                        onPress={() => setScreen && setScreen('edit', r)}
                                        style={styles.iconButton}
                                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                        accessibilityLabel={`Edit ${r.name}`}
                                    >
                                        <Ionicons name="create-outline" size={18} color={PRIMARY_BLUE} />
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        onPress={() => {
                                            const d = new Date();
                                            d.setDate(d.getDate() - 1);
                                            updateExpiration(r.id, `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
                                        }}
                                        style={[styles.iconButton, { backgroundColor: ERROR_LIGHT, borderColor: ERROR_RED }]}
                                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                        accessibilityLabel={`Mark ${r.name} as expired`}
                                    >
                                        <Ionicons name="alert-circle-outline" size={18} color={ERROR_RED} />
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        onPress={() => {
                                            const d = new Date();
                                            d.setDate(d.getDate() + 30);
                                            updateExpiration(r.id, `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
                                        }}
                                        style={[styles.iconButton, { backgroundColor: WARNING_LIGHT, borderColor: WARNING_ORANGE }]}
                                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                        accessibilityLabel={`Extend expiration for ${r.name} by 30 days`}
                                    >
                                        <Ionicons name="add-circle-outline" size={18} color={WARNING_ORANGE} />
                                    </TouchableOpacity>
                                </View>
                            </View>
                        ))}
                    </View>
                )}
                </View>
            </ScrollView>
        </SafeAreaContextView>
    );
};

const ExpiringItemsScreen = ({ db, onUpdatedExpiration, setScreen }) => {
    const [rows, setRows] = React.useState([]);
    const [lookaheadDays, setLookaheadDays] = React.useState(7);
    const [customDays, setCustomDays] = React.useState('');
    const [refreshToken, setRefreshToken] = React.useState(0);
    const screenWidth = useScreenWidth();

    useEffect(() => {
        let mounted = true;
        (async () => {
            if (!db) return;
            try {
                const now = new Date();
                const cutoffDate = new Date(now.setDate(now.getDate() + Number(lookaheadDays)));
                const cutoffIso = cutoffDate.toISOString();

                const items = await db.getAllAsync(`SELECT id, name, quantity, sku, expiration_date, price FROM products WHERE is_deleted = 0 AND expiration_date IS NOT NULL AND expiration_date <> '' AND expiration_date <= ? ORDER BY expiration_date ASC;`, [cutoffIso]);

                const enriched = (items || []).map(it => {
                    const daysLeft = computeDaysLeft(it.expiration_date);
                    const sev = severityFor(daysLeft);
                    return { ...it, daysLeft, severity: sev };
                });

                const visible = enriched.filter(it => Number(it.daysLeft) > 0 && Number(it.daysLeft) <= Number(lookaheadDays));
                if (mounted) setRows(visible);
            } catch (e) { console.error('Failed to load expiring items', e); }
        })();
        return () => { mounted = false; };
    }, [db, lookaheadDays, refreshToken]);

    const updateExpiration = async (id, isoDate) => {
        if (!db) return;
        try {
            const now = new Date().toISOString();
            await db.runAsync(`UPDATE products SET expiration_date = ?, is_synced = 0, updated_at = ? WHERE id = ?;`, [isoDate, now, id]);
            setRefreshToken(prev => prev + 1);
            if (typeof onUpdatedExpiration === 'function') {
                try { await onUpdatedExpiration(); } catch (e) { /* ignore */ }
            }
            Alert.alert('Success', 'Expiration date updated');
        } catch (e) {
            console.error('Failed to update expiration_date', e);
            Alert.alert('Error', 'Unable to update expiration.');
        }
    };

    const quickOptions = [7, 30, 90, 120];


    return (
        <SafeAreaContextView style={[styles.fullScreen, { backgroundColor: LIGHT_OFF_WHITE }]}>
            <View style={[styles.dashboardHeader, { backgroundColor: PURE_WHITE, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: GRAY_200 }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                    <View style={{ width: 52, height: 52, borderRadius: 14, backgroundColor: LIGHT_BLUE, alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name="list-outline" size={28} color={PRIMARY_BLUE} />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text style={[styles.headerMainTitle, { color: DARK_BLUE }]}>Expiring Items</Text>
                        <Text style={[styles.headerSubTitle, { color: GRAY_500 }]}>Next {lookaheadDays} days • {rows.length} items</Text>
                    </View>
                </View>
            </View>

            <ScrollView contentContainerStyle={{ paddingTop: 16, paddingHorizontal: 16, paddingBottom: 20 }} style={{ flex: 1 }}>
                {/* Lookahead controls */}
                <View style={{ marginBottom: 16 }}>
                    <Text style={[styles.label, { marginBottom: 10 }]}>Time frame</Text>
                    <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                        {quickOptions.map(opt => (
                            <TouchableOpacity 
                                key={opt} 
                                onPress={() => { setLookaheadDays(opt); setCustomDays(''); }} 
                                style={[
                                    styles.smallPill, 
                                    { 
                                        borderColor: lookaheadDays === opt ? PRIMARY_BLUE : GRAY_300,
                                        backgroundColor: lookaheadDays === opt ? LIGHT_BLUE : PURE_WHITE,
                                        borderWidth: 1.5,
                                        paddingHorizontal: 14,
                                        paddingVertical: 10
                                    }
                                ]} 
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                                <Ionicons name="timer-outline" size={14} color={lookaheadDays === opt ? PRIMARY_BLUE : GRAY_500} />
                                <Text style={{ fontWeight: lookaheadDays === opt ? '800' : '600', color: lookaheadDays === opt ? PRIMARY_BLUE : GRAY_600, marginLeft: 6 }}>{opt}d</Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>

                {rows.length === 0 ? (
                    <View style={[styles.emptyStateContainer, { backgroundColor: PURE_WHITE, borderRadius: 14, padding: 32, marginTop: 24 }]}>
                        <Ionicons name="checkmark-circle-outline" size={72} color={ACCENT_GREEN} />
                        <Text style={[styles.emptyStateText, { marginTop: 14, color: DARK_BLUE }]}>All clear!</Text>
                        <Text style={[styles.emptyStateSubText, { color: GRAY_500, marginTop: 8 }]}>No products expiring in the next {lookaheadDays} days.</Text>
                    </View>
                ) : (
                    <View style={{ gap: 12 }}>
                        {rows.map((r) => (
                            <TouchableOpacity 
                                key={r.id}
                                activeOpacity={0.7}
                                style={[
                                    styles.detailOuter,
                                    {
                                        backgroundColor: PURE_WHITE,
                                        borderRadius: 14,
                                        padding: 16,
                                        borderLeftWidth: 2,
                                        borderLeftColor: r.severity?.color || PRIMARY_BLUE,
                                        marginBottom: 0
                                    }
                                ]}
                                onPress={() => setScreen && setScreen('edit', r)}
                            >
                                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 14 }}>
                                    {/* Avatar with severity icon */}
                                    <View style={[
                                        { width: 50, height: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
                                        { backgroundColor: r.severity?.bgColor || LIGHT_BLUE }
                                    ]}>
                                        <Ionicons name={r.severity?.icon || 'cube-outline'} size={24} color={r.severity?.color || PRIMARY_BLUE} />
                                    </View>

                                    <View style={{ flex: 1 }}>
                                        {/* Product name */}
                                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                                            <View style={{ flex: 1, paddingRight: 8 }}>
                                                <Text style={[styles.productName, { color: DARK_BLUE, fontSize: 16 }]} numberOfLines={2}>{r.name}</Text>
                                                <Text style={[styles.helperText, { marginTop: 4, color: GRAY_500 }]}>Qty: {r.quantity || 0}</Text>
                                            </View>
                                            <View style={[{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 }, { backgroundColor: r.severity?.bgColor || LIGHT_BLUE }]}>
                                                <Text style={[styles.badgeText, { color: r.severity?.color || PRIMARY_BLUE, fontSize: 12, fontWeight: '700' }]}>
                                                    {r.daysLeft !== null ? `${Math.max(0, r.daysLeft)}d` : '—'}
                                                </Text>
                                            </View>
                                        </View>

                                        {/* Stock and expiry date */}
                                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                                <Ionicons name="cube-outline" size={14} color={GRAY_400} />
                                                <Text style={[styles.helperText, { color: GRAY_600 }]}>{r.quantity} pcs</Text>
                                            </View>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                                <Ionicons name="calendar-outline" size={14} color={GRAY_400} />
                                                <Text style={[styles.helperText, { color: GRAY_600, fontWeight: '600' }]}>
                                                    {r.expiration_date ? formatShortDate(r.expiration_date) : '—'}
                                                </Text>
                                            </View>
                                        </View>

                                        {/* Action buttons */}
                                        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                                            <TouchableOpacity 
                                                onPress={() => {
                                                    const d = new Date(); 
                                                    d.setDate(d.getDate() - 1); 
                                                    updateExpiration(r.id, `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
                                                }}
                                                style={[styles.smallPill, { flex: 1, backgroundColor: ERROR_LIGHT, borderWidth: 1.5, borderColor: ERROR_RED }]}
                                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                            >
                                                <Ionicons name="alert-circle" size={14} color={ERROR_RED} />
                                                <Text style={{ color: ERROR_RED, fontWeight: '700', marginLeft: 6, fontSize: 12 }}>Expire</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity 
                                                onPress={() => {
                                                    const d = new Date(); 
                                                    d.setDate(d.getDate() + 7); 
                                                    updateExpiration(r.id, `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
                                                }}
                                                style={[styles.smallPill, { flex: 1, backgroundColor: WARNING_LIGHT, borderWidth: 1.5, borderColor: WARNING_ORANGE }]}
                                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                            >
                                                <Ionicons name="time-outline" size={14} color={WARNING_ORANGE} />
                                                <Text style={{ color: WARNING_ORANGE, fontWeight: '700', marginLeft: 6, fontSize: 12 }}>+7d</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity 
                                                onPress={() => updateExpiration(r.id, null)}
                                                style={[styles.smallPill, { flex: 1, backgroundColor: GRAY_100, borderWidth: 1.5, borderColor: GRAY_300 }]}
                                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                            >
                                                <Ionicons name="close-circle-outline" size={14} color={GRAY_500} />
                                                <Text style={{ color: GRAY_500, fontWeight: '700', marginLeft: 6, fontSize: 12 }}>Clear</Text>
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                </View>
                            </TouchableOpacity>
                        ))}
                    </View>
                )}
            </ScrollView>
        </SafeAreaContextView>
    );
};

const ProductDetailsScreen = ({ product, db, setScreen, onClearExpiration, currentUser, isModal = false, onSell = null }) => {
    const [row, setRow] = useState(null);
    const [supplier, setSupplier] = useState(null);
    const [loading, setLoading] = useState(false);
    const [reorderThreshold, setReorderThreshold] = useState(5);
    const [error, setError] = useState(null);
    const [descExpanded, setDescExpanded] = useState(false);
    // Product metrics & recent history
    const [avgDailySales, setAvgDailySales] = useState(null);
    const [totalSold30, setTotalSold30] = useState(null);
    const [totalReceived30, setTotalReceived30] = useState(null);
    const [recentTxs, setRecentTxs] = useState([]);
    const [showRecentActivity, setShowRecentActivity] = useState(false);

    const refresh = useCallback(async () => {
        if (!product) return;
        if (!db) {
            setError('Database not available');
            return;
        }

        setLoading(true);
        setError(null);
        try {
            // Re-query product in case it changed or was deleted
            const p = await db.getFirstAsync(`SELECT * FROM products WHERE id = ?;`, [product.id]);
            if (!p) {
                setRow(null);
                setError('Product record not found in local database.');
                setLoading(false);
                return;
            }
            setRow(p);

            // Supplier name (if suppliers table exists & supplier_id present)
            if (p.supplier_id) {
                try {
                    const s = await db.getFirstAsync(`SELECT id, name FROM suppliers WHERE id = ?;`, [p.supplier_id]);
                    setSupplier(s || null);
                } catch (e) { setSupplier(null); }
            } else setSupplier(null);

            // Read reorder threshold from config
            try {
                const cfg = await db.getFirstAsync(`SELECT value FROM config WHERE key = 'low_stock_threshold';`);
                const val = cfg?.value ?? '5';
                setReorderThreshold(parseInt(val, 10) || 5);
            } catch (e) { setReorderThreshold(5); }

            // Load product metrics and recent transactions if stock_transactions exists
            try {
                const since30 = new Date();
                since30.setDate(since30.getDate() - 30);
                const sinceIso = since30.toISOString();

                // Aggregate totals for the last 30 days. Use defensive SQL in case table doesn't exist.
                const metricsRow = await db.getFirstAsync(`SELECT \
                    COALESCE(SUM(CASE WHEN UPPER(type) = 'SALE' THEN ABS(quantity_change) ELSE 0 END), 0) as totalSold30, \
                    COALESCE(SUM(CASE WHEN UPPER(type) IN ('RECEIPT','COUNT','ADJUSTMENT_MANUAL','ADJUSTMENT_COUNT') THEN quantity_change ELSE 0 END), 0) as totalReceived30 \
                    FROM stock_transactions WHERE product_id = ? AND timestamp >= ?;`, [product.id, sinceIso]);

                const sold = Number(metricsRow?.totalSold30 || 0);
                const received = Number(metricsRow?.totalReceived30 || 0);
                setTotalSold30(sold);
                setTotalReceived30(received);
                // avg per day over 30 days
                setAvgDailySales(Number((sold / 30).toFixed(2)));

                // Fetch recent transactions
                try {
                    const txs = await db.getAllAsync(`SELECT * FROM stock_transactions WHERE product_id = ? ORDER BY timestamp DESC LIMIT 8;`, [product.id]);
                    setRecentTxs(txs || []);
                } catch (e) {
                    // If stock_transactions table missing, just set empty
                    setRecentTxs([]);
                }
            } catch (e) {
                // table might not exist or other DB errors; keep metrics null/empty
                setAvgDailySales(null);
                setTotalSold30(null);
                setTotalReceived30(null);
                setRecentTxs([]);
            }

        } catch (e) {
            console.error('Failed to load product details:', e);
            setError('Failed to load product details.');
        } finally {
            setLoading(false);
        }
    }, [db, product]);

    useEffect(()=>{ refresh(); }, [refresh]);

    const screenWidth = useScreenWidth();
    const isNarrow = screenWidth < 540; // responsive breakpoint for ProductDetails
    // We're always using a single-column layout now (merge left and right into one stacked column)
    const leftColumnModalStyle = { minWidth: '100%', paddingRight: 0 };
    const rightColumnModalStyle = { minWidth: '100%', paddingLeft: 0, borderLeftWidth: 0, marginTop: 14 };
    const insets = useSafeAreaInsets();

    if (!product) return <View style={{ padding: 16 }}><Text style={styles.helperText}>No product selected.</Text></View>;
    if (loading) return <View style={{ padding: 16 }}><Text style={styles.helperText}>Loading…</Text></View>;
    if (error) return (
        <View style={{ padding: 16 }}>
            <Text style={[styles.formTitle]}>Product details</Text>
            <Text style={[styles.fieldError]}>{error}</Text>
            <View style={{ flexDirection: 'row', marginTop: 12 }}>
                <TouchableOpacity activeOpacity={0.7} style={styles.saveButton} onPress={refresh}><Text style={styles.saveButtonText}>Refresh</Text></TouchableOpacity>
                <View style={{ width: 8 }} />
                <TouchableOpacity activeOpacity={0.7} style={styles.cancelButton} onPress={() => setScreen('inventoryList')}><Text style={styles.cancelButtonText}>Back to list</Text></TouchableOpacity>
            </View>
        </View>
    );

    // Use loaded row where possible
    const p = row || product;
    const currentStock = Number(p.quantity || 0);
    const isLow = currentStock <= (reorderThreshold || 5);
    const unitPrice = Number(p.unit_price || 0);
    const inventoryValue = Math.max(0, unitPrice * currentStock);
    const detailDaysLeft = p.expiration_date ? computeDaysLeft(p.expiration_date) : null;
    const detailIsExpired = detailDaysLeft != null && detailDaysLeft < 0;
    const stockStatusText = currentStock <= 0 ? 'Out of stock' : (isLow ? 'Low stock' : 'Healthy stock');
    const detailExpiryText = p.expiration_date
        ? detailDaysLeft == null
            ? 'Expiry date needs review'
            : detailDaysLeft < 0
                ? `Expired ${Math.abs(detailDaysLeft)} day${Math.abs(detailDaysLeft) === 1 ? '' : 's'} ago`
                : detailDaysLeft === 0
                    ? 'Expires today'
                : `${detailDaysLeft} day${detailDaysLeft === 1 ? '' : 's'} left`
        : 'No expiry date';
    const formatAmount = (value) => {
        const num = Number(value || 0);
        if (!Number.isFinite(num)) return '0.00';
        try {
            return num.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        } catch (e) {
            return num.toFixed(2);
        }
    };
    const lastUpdatedText = p.updated_at ? new Date(p.updated_at).toLocaleString() : 'Unknown';

    // When rendered in a large modal overlay make the UI larger and more prominent
    const modalWrapStyle = isModal ? { padding: 10 } : {};
    // If we're in modal mode, render a single stacked column to avoid transparent gaps
    const isSingleColumn = isModal || isNarrow;

    return (
        <View style={[{ flex: 1 }, modalWrapStyle]}>
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 20 }}>
                <View style={styles.productDetailHeroCard}>
                    <View style={styles.productDetailHeroTopRow}>
                        <TouchableOpacity activeOpacity={0.7} onPress={() => setScreen('inventoryList')} style={styles.productDetailHeaderPill} accessibilityLabel="Close details" accessibilityHint="Go back to inventory list">
                            <Ionicons name="arrow-back" size={16} color={DARK_BLUE} />
                            <Text style={styles.productDetailHeaderPillText}>Back</Text>
                        </TouchableOpacity>

                        <Text style={styles.productDetailScreenTitle}>Product Details</Text>

                        <TouchableOpacity
                            activeOpacity={0.7}
                            style={styles.productDetailHeaderPill}
                            onPress={() => {
                                Alert.alert(
                                    'Product actions',
                                    'Choose an action for this product.',
                                    [
                                        { text: 'Cancel', style: 'cancel' },
                                        { text: 'Edit', onPress: () => setScreen && setScreen('edit', p) },
                                        { text: 'Stock history', onPress: () => setScreen && setScreen('stockHistory') }
                                    ]
                                );
                            }}
                            accessibilityRole="button"
                            accessibilityLabel="More actions"
                            accessibilityHint="Open additional actions"
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                            <Ionicons name="ellipsis-vertical" size={14} color={GRAY_500} />
                        </TouchableOpacity>
                    </View>

                    <Text style={styles.productDetailProductName} numberOfLines={2}>{p.name || 'Unnamed product'}</Text>
                    <Text style={styles.productDetailSubMeta}>SKU {p.sku || 'Not assigned'}</Text>

                    <View style={styles.productDetailHeaderChipsRow}>
                        {p.category ? (
                            <View style={styles.productDetailHeroChip}>
                                <Text style={styles.productDetailHeroChipText}>{p.category}</Text>
                            </View>
                        ) : null}

                        {supplier ? (
                            <View style={[styles.productDetailHeroChip, styles.productDetailHeroChipSupplier]}>
                                <Ionicons name="business-outline" size={12} color={PRIMARY_BLUE} />
                                <Text style={[styles.productDetailHeroChipText, { color: PRIMARY_BLUE }]}>{supplier.name}</Text>
                            </View>
                        ) : null}

                        <View style={[styles.productDetailStockBadge, currentStock <= 0 || isLow ? styles.productDetailStockBadgeLow : null]}>
                            <Ionicons name={currentStock <= 0 ? 'close-circle-outline' : (isLow ? 'warning-outline' : 'checkmark-circle-outline')} size={13} color={currentStock <= 0 || isLow ? ERROR_RED : ACCENT_GREEN} />
                            <Text style={[styles.productDetailStockBadgeText, { color: currentStock <= 0 || isLow ? ERROR_RED : ACCENT_GREEN }]}>{stockStatusText}</Text>
                        </View>
                    </View>
                </View>

                <View style={[styles.detailSectionCard, { marginTop: 10 }] }>
                    <View style={styles.detailSectionHeaderRow}>
                        <Text style={styles.productDetailSectionTitle}>Overview</Text>
                        <View style={[styles.productDetailMetaChip, detailIsExpired ? styles.productDetailMetaChipExpired : null]}>
                            <Ionicons name={detailIsExpired ? 'alert-circle-outline' : 'calendar-outline'} size={12} color={detailIsExpired ? ERROR_RED : PRIMARY_BLUE} />
                            <Text style={[styles.productDetailMetaText, { color: detailIsExpired ? ERROR_RED : PRIMARY_BLUE }]}>{detailExpiryText}</Text>
                        </View>
                    </View>

                    <View style={styles.productDetailFactsGrid}>
                        <View style={styles.productDetailFactTile}>
                            <Text style={styles.productDetailFactLabel}>Current stock</Text>
                            <Text style={styles.productDetailFactValue}>{currentStock} pcs</Text>
                        </View>
                        <View style={styles.productDetailFactTile}>
                            <Text style={styles.productDetailFactLabel}>Unit price</Text>
                            <Text style={styles.productDetailFactValue}>P {formatAmount(unitPrice)}</Text>
                        </View>
                        <View style={styles.productDetailFactTile}>
                            <Text style={styles.productDetailFactLabel}>Inventory value</Text>
                            <Text style={styles.productDetailFactValue}>P {formatAmount(inventoryValue)}</Text>
                        </View>
                        <View style={styles.productDetailFactTile}>
                            <Text style={styles.productDetailFactLabel}>Last updated</Text>
                            <Text style={styles.productDetailFactValueSmall} numberOfLines={2}>{lastUpdatedText}</Text>
                        </View>
                    </View>

                    {p.description ? (
                        <View style={styles.productDetailDescriptionBox}>
                            <Text style={styles.productDetailFactLabel}>Description</Text>
                            <Text style={[styles.helperText, { marginTop: 6, color: DARK_BLUE, marginLeft: 0 }]} numberOfLines={descExpanded ? 0 : 4}>{p.description}</Text>
                            {String(p.description).length > 180 && (
                                <TouchableOpacity activeOpacity={0.7} onPress={() => setDescExpanded(prev => !prev)} style={styles.productDetailDescriptionToggle} accessibilityLabel={descExpanded ? 'Show less' : 'Show more'}>
                                    <Text style={{ color: PRIMARY_BLUE, fontWeight: '800' }}>{descExpanded ? 'Show less' : 'Show more'}</Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    ) : (
                        <Text style={styles.productDetailMutedText}>No description provided.</Text>
                    )}

                    <View style={styles.productDetailNoteBox}>
                        <Text style={styles.productDetailFactLabel}>Latest note</Text>
                        <Text style={[styles.helperText, { marginTop: 4, color: DARK_BLUE, marginLeft: 0 }]}>{p.last_transaction_note || 'No note recorded'}</Text>
                    </View>
                </View>

                <View style={styles.detailSectionCard}>
                    <View style={styles.detailSectionHeaderRow}>
                        <Text style={styles.productDetailSectionTitle}>Inventory & Activity</Text>
                    </View>

                    {isLow ? (
                        <View style={styles.productDetailLowStockAlert}>
                            <Ionicons name="warning-outline" size={16} color={ERROR_RED} />
                            <Text style={styles.productDetailLowStockText}>Stock is at or below threshold ({reorderThreshold}).</Text>
                        </View>
                    ) : null}

                    <View style={styles.productDetailMetricRow} accessible accessibilityRole="summary" accessibilityLabel={`Metrics. ${avgDailySales !== null ? `${avgDailySales} average sold per day. ${totalSold30} sold in the last 30 days. ${totalReceived30} received in the last 30 days.` : 'No recent activity.'}`}>
                        <View style={styles.productDetailMetricCard}>
                            <View style={styles.productDetailMetricIconWrap}>
                                <Ionicons name="speedometer-outline" size={14} color={PRIMARY_BLUE} />
                            </View>
                            <Text style={styles.productDetailMetricLabel}>Avg / day</Text>
                            <Text style={styles.productDetailMetricValue}>{avgDailySales !== null ? avgDailySales : '0'}</Text>
                        </View>

                        <View style={styles.productDetailMetricCard}>
                            <View style={styles.productDetailMetricIconWrap}>
                                <Ionicons name="cart-outline" size={14} color={ERROR_RED} />
                            </View>
                            <Text style={styles.productDetailMetricLabel}>Sold (30d)</Text>
                            <Text style={styles.productDetailMetricValue}>{totalSold30 ?? 0}</Text>
                        </View>

                        <View style={styles.productDetailMetricCard}>
                            <View style={styles.productDetailMetricIconWrap}>
                                <Ionicons name="download-outline" size={14} color={ACCENT_GREEN} />
                            </View>
                            <Text style={styles.productDetailMetricLabel}>Received (30d)</Text>
                            <Text style={styles.productDetailMetricValue}>{totalReceived30 ?? 0}</Text>
                        </View>
                    </View>
                </View>

                <View style={styles.detailSectionCard}>
                    <View style={styles.detailSectionHeaderRow}>
                        <Text style={styles.productDetailSectionTitle}>Recent Activity</Text>
                        <View style={styles.productDetailActionsRow}>
                            <TouchableOpacity
                                activeOpacity={0.7}
                                onPress={() => setShowRecentActivity(prev => !prev)}
                                accessibilityRole="button"
                                accessibilityLabel={showRecentActivity ? 'Hide recent activity' : 'Show recent activity'}
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                style={[styles.productDetailOutlineBtn, { backgroundColor: LIGHT_BLUE }]}
                            >
                                <Ionicons name={showRecentActivity ? 'eye-off-outline' : 'eye-outline'} size={14} color={PRIMARY_BLUE} />
                                <Text style={styles.productDetailOutlineBtnText}>{showRecentActivity ? 'Hide' : 'Show'}</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                activeOpacity={0.7}
                                onPress={() => setScreen('stockHistory')}
                                accessibilityRole="button"
                                accessibilityLabel="Open full stock history"
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                style={styles.productDetailOutlineBtn}
                            >
                                <Ionicons name="time-outline" size={14} color={DARK_BLUE} />
                                <Text style={[styles.productDetailOutlineBtnText, { color: DARK_BLUE }]}>Full history</Text>
                            </TouchableOpacity>
                        </View>
                    </View>

                    {showRecentActivity ? (recentTxs && recentTxs.length > 0 ? (
                        recentTxs.map(r => {
                            const qty = Number.isFinite(Number(r.quantity_change)) ? Number(r.quantity_change) : 0;
                            const qtyLabel = qty >= 0 ? `+${qty}` : `${qty}`;
                            const qtyColor = qty >= 0 ? ACCENT_GREEN : ERROR_RED;
                            const ts = r.timestamp ? (new Date(r.timestamp).toLocaleString()) : '';
                            const type = String(r.type || '').toUpperCase();
                            let icon = { name: 'git-branch-outline', color: GRAY_400 };
                            if (type === 'SALE') icon = { name: 'cart-outline', color: ERROR_RED };
                            else if (type === 'RECEIPT') icon = { name: 'add-circle-outline', color: ACCENT_GREEN };
                            else if (type === 'COUNT') icon = { name: 'clipboard-outline', color: GRAY_400 };
                            else if (type === 'DAMAGED') icon = { name: 'alert-circle-outline', color: ERROR_RED };
                            else if (type === 'ADJUSTMENT_MANUAL') icon = { name: 'create-outline', color: SECONDARY_BLUE };

                            return (
                                <TouchableOpacity
                                    activeOpacity={0.7}
                                    key={r.id}
                                    style={styles.productDetailHistoryRow}
                                    onPress={() => setScreen('stockHistory')}
                                    accessibilityRole="button"
                                    accessibilityLabel={`${String(r.type || '').toLowerCase()} ${Math.abs(Number(r.quantity_change || 0))} pieces, ${r.timestamp ? new Date(r.timestamp).toLocaleString() : ''}`}
                                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                >
                                    <View style={styles.productDetailHistoryLeft}>
                                        <View style={[styles.productDetailHistoryIcon, { backgroundColor: icon.color + '18' }]}>
                                            <Ionicons name={icon.name} size={16} color={icon.color} />
                                        </View>
                                    </View>

                                    <View style={styles.productDetailHistoryBody}>
                                        <Text style={styles.productDetailHistoryTitle}>{r.note ? (String(r.note).slice(0, 82)) : `${r.type || '-'} ${qtyLabel}`}</Text>
                                        <Text numberOfLines={1} style={styles.productDetailHistoryMeta}>{ts}</Text>
                                    </View>

                                    <View style={styles.productDetailHistoryQtyPill}>
                                        <Text style={[styles.productDetailHistoryQtyText, { color: qtyColor }]}>{qtyLabel} pcs</Text>
                                    </View>
                                </TouchableOpacity>
                            );
                        })
                    ) : (
                        <Text style={styles.productDetailMutedText}>No recent transactions for this product.</Text>
                    )) : (
                        <Text style={styles.productDetailMutedText}>Recent activity is hidden. Tap Show to view latest transactions.</Text>
                    )}
                    <View style={styles.productDetailInlineActionRow}>
                        <TouchableOpacity
                            style={styles.productDetailBottomSecondaryBtn}
                            onPress={() => setScreen('edit', p)}
                            accessibilityRole="button"
                            accessibilityLabel="Edit product"
                            accessibilityHint="Open edit screen for this product"
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            activeOpacity={0.7}
                        >
                            <Ionicons name="create-outline" size={16} color={PRIMARY_BLUE} />
                            <Text style={styles.productDetailBottomSecondaryText}>Edit product</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={[styles.productDetailBottomPrimaryBtn, currentStock <= 0 ? styles.productDetailBottomPrimaryBtnDisabled : null]}
                            onPress={() => {
                                if (currentStock <= 0) {
                                    Alert.alert('Out of stock', `${p?.name || 'This product'} has no stock to sell.`);
                                    return;
                                }
                                onSell && onSell(p);
                            }}
                            disabled={currentStock <= 0}
                            accessibilityRole="button"
                            accessibilityLabel="Sell product"
                            accessibilityHint="Open quick sell modal for this product"
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            activeOpacity={0.85}
                        >
                            <Ionicons name="cart" size={16} color={PURE_WHITE} />
                            <Text style={styles.productDetailBottomPrimaryText}>{currentStock <= 0 ? 'Out of stock' : 'Sell product'}</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </ScrollView>
        </View>
    );
};

const SystemConfigScreen = ({ db, applyConfig, activeConfig }) => {
    const DEFAULT_CONFIG = {
        regional_format: 'en-PH', // date/time/currency display
        low_stock_threshold: '5', // integer
        report_threshold: '10', // percent or units depending on report type
        language: 'en',
        // Legacy: kept for compatibility
        notifications_enabled: '1', // '1' = on, '0' = off
        // New notification settings
        sound_alerts: '1', // '1' = sound on, '0' = sound off
        daily_summary_enabled: '1', // '1' = daily summaries enabled
        daily_summary_time: '08:00', // default local time for daily summary
    };

    const VALID_REGIONS = ['en-PH', 'en-US', 'auto'];
    const VALID_LANGS = ['en', 'tl'];

    const [config, setConfig] = React.useState(DEFAULT_CONFIG);
    const [errors, setErrors] = React.useState({});
    const [loading, setLoading] = React.useState(true);
    const [saving, setSaving] = React.useState(false);
    const [revertedToDefaults, setRevertedToDefaults] = React.useState(false);

    // Load config values from DB
    useEffect(()=>{
        let mounted = true;
        (async ()=>{
            if (!db) return setLoading(false);
            try {
                const rows = await db.getAllAsync(`SELECT key, value FROM config;`);
                const obj = { ...DEFAULT_CONFIG };
                (rows || []).forEach(r => {
                    if (r.key) obj[r.key] = String(r.value ?? '');
                });
                if (mounted) setConfig(obj);
            } catch(e){
                console.error('Failed to read config', e);
                Alert.alert('Error', 'Unable to load system configuration.');
            } finally { if (mounted) setLoading(false); }
        })();
        return ()=>{ mounted = false; };
    }, [db]);

    const validate = () => {
        const errs = {};
        // low_stock_threshold: integer between 1 and 10000
        const low = parseInt(config.low_stock_threshold || '', 10);
        if (Number.isNaN(low) || low < 1 || low > 10000) errs.low_stock_threshold = 'Enter a whole number between 1 and 10000.';

        // report_threshold: number 0-100
        const rpt = parseFloat(config.report_threshold || '');
        if (Number.isNaN(rpt) || rpt < 0 || rpt > 100) errs.report_threshold = 'Enter a number between 0 and 100.';

        if (!VALID_REGIONS.includes(config.regional_format)) errs.regional_format = 'Select a valid regional format.';
        if (!VALID_LANGS.includes(config.language)) errs.language = 'Select a supported language.';

        // If daily summaries are enabled, ensure the configured time is a valid HH:MM 24-hour entry
        if (String(config.daily_summary_enabled) === '1') {
            const time = String(config.daily_summary_time || '').trim();
            if (!/^[0-2][0-9]:[0-5][0-9]$/.test(time)) {
                errs.daily_summary_time = 'Enter a valid time in 24-hour format (HH:MM).';
            } else {
                const hh = parseInt(time.split(':')[0], 10);
                if (hh < 0 || hh > 23) errs.daily_summary_time = 'Hour must be between 00 and 23.';
            }
        }

        setErrors(errs);
        return Object.keys(errs).length === 0;
    };

    const saveSettings = async () => {
        if (!db) { Alert.alert('Database Error', 'Local database not available.'); return; }
        if (!validate()) { Alert.alert('Validation', 'Fix errors before saving.'); return; }

        setSaving(true);
        try {
            // Use a transaction where possible
            await db.withTransactionAsync(async () => {
                const now = new Date().toISOString();
                // Upsert each config key
                for (const key of Object.keys(config)) {
                    const value = String(config[key] ?? '');
                    // Insert or replace into config table
                    await db.runAsync(`INSERT OR REPLACE INTO config (key, value, updated_at) VALUES (?, ?, ?);`, [key, value, now]);
                }
            });

            // Check that at least one config change was enqueued
            // If not, warn the admin that sync queue may not have been written
            // if we reach here, we consider the save successful
            setRevertedToDefaults(false);
            Alert.alert('Success', 'Settings saved to device and applied immediately.');

            // Apply the new configuration immediately in-app if caller provided an applyConfig handler
            try {
                if (typeof applyConfig === 'function') {
                    applyConfig({
                        low_stock_threshold: String(config.low_stock_threshold),
                        sound_alerts: String(config.sound_alerts ?? '1'),
                        daily_summary_enabled: String(config.daily_summary_enabled ?? '1'),
                        daily_summary_time: String(config.daily_summary_time ?? '08:00'),
                        notifications_enabled: String(config.notifications_enabled ?? '1'),
                        language: String(config.language ?? 'en'),
                        regional_format: String(config.regional_format ?? 'en-PH')
                    });
                }
            } catch (e) { console.warn('applyConfig failed:', e?.message || e); }

        } catch (e) {
            console.error('Failed to save settings:', e);
            Alert.alert('Unable to save', 'Unable to save settings due to database error. Please try again later.');
        } finally {
            setSaving(false);
        }
    };

    const revertToDefaults = () => {
        Alert.alert('Confirm Revert', 'Are you sure you want to revert all settings to their default values? This action cannot be undone in the current session.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Revert', style: 'destructive', onPress: () => {
                setConfig({ ...DEFAULT_CONFIG });
                setErrors({});
                setRevertedToDefaults(true);
            }}
        ]);
    };

    if (loading) return (
        <SafeAreaContextView style={[styles.fullScreen, { backgroundColor: LIGHT_OFF_WHITE }]}>
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={styles.helperText}>Loading settings…</Text>
            </View>
        </SafeAreaContextView>
    );

    return (
        <SafeAreaContextView style={[styles.fullScreen, { backgroundColor: LIGHT_OFF_WHITE }]}>
            {/* Header */}
            <View style={[styles.dashboardHeader, { backgroundColor: PURE_WHITE, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: GRAY_200 }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                    <View style={{ width: 52, height: 52, borderRadius: 14, backgroundColor: PRIMARY_BLUE + '20', alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name="cog-outline" size={26} color={PRIMARY_BLUE} />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text style={[styles.headerMainTitle, { color: DARK_BLUE }]}>System Settings</Text>
                        <Text style={[styles.headerSubTitle, { color: GRAY_500 }]}>Configure app preferences and thresholds</Text>
                    </View>
                </View>
            </View>

            <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 16, paddingBottom: 100 }} style={{ flex: 1 }}>
                {/* Low Stock Threshold Card */}
                <View style={{ backgroundColor: PURE_WHITE, borderRadius: 14, borderWidth: 1, borderColor: GRAY_200, padding: 16, marginBottom: 14 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                        <View style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: WARNING_ORANGE + '20', alignItems: 'center', justifyContent: 'center' }}>
                            <Ionicons name="warning-outline" size={22} color={WARNING_ORANGE} />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 16, fontWeight: '700', color: DARK_BLUE }}>Low Stock Threshold</Text>
                            <Text style={{ fontSize: 12, color: GRAY_500, marginTop: 2 }}>Alert when items fall below this level</Text>
                        </View>
                    </View>

                    <TextInput
                        style={[styles.inputForm, { marginBottom: 10 }]}
                        value={String(config.low_stock_threshold)}
                        onChangeText={(t)=>setConfig(prev=>({...prev, low_stock_threshold: t.replace(/[^0-9]/g,'')}))}
                        keyboardType='numeric'
                        placeholder='Enter threshold (e.g., 5)'
                    />
                    {errors.low_stock_threshold && <Text style={{ color: ERROR_RED, fontSize: 12, marginBottom: 10 }}>{errors.low_stock_threshold}</Text>}
                    
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                        <TouchableOpacity
                            style={{ flex: 1, backgroundColor: WARNING_ORANGE + '15', borderRadius: 10, paddingVertical: 10, alignItems: 'center' }}
                            onPress={() => setConfig(prev => ({ ...prev, low_stock_threshold: '5' }))}
                        >
                            <Text style={{ fontWeight: '700', color: WARNING_ORANGE }}>Set to 5</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={{ flex: 1, backgroundColor: WARNING_ORANGE + '15', borderRadius: 10, paddingVertical: 10, alignItems: 'center' }}
                            onPress={() => setConfig(prev => ({ ...prev, low_stock_threshold: '10' }))}
                        >
                            <Text style={{ fontWeight: '700', color: WARNING_ORANGE }}>Set to 10</Text>
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Report Threshold Card */}
                <View style={{ backgroundColor: PURE_WHITE, borderRadius: 14, borderWidth: 1, borderColor: GRAY_200, padding: 16, marginBottom: 14 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                        <View style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: SECONDARY_BLUE + '20', alignItems: 'center', justifyContent: 'center' }}>
                            <Ionicons name="analytics-outline" size={22} color={SECONDARY_BLUE} />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 16, fontWeight: '700', color: DARK_BLUE }}>Report Threshold</Text>
                            <Text style={{ fontSize: 12, color: GRAY_500, marginTop: 2 }}>Used by reporting thresholds (%)</Text>
                        </View>
                    </View>

                    <TextInput
                        style={styles.inputForm}
                        value={String(config.report_threshold)}
                        onChangeText={(t)=>setConfig(prev=>({...prev, report_threshold: t.replace(/[^0-9.]/g,'')}))}
                        keyboardType='numeric'
                        placeholder='Enter percentage (0-100)'
                    />
                    {errors.report_threshold && <Text style={{ color: ERROR_RED, fontSize: 12, marginTop: 8 }}>{errors.report_threshold}</Text>}
                </View>

                {revertedToDefaults && (
                    <View style={{ backgroundColor: WARNING_ORANGE + '10', borderRadius: 12, borderLeftWidth: 3, borderLeftColor: WARNING_ORANGE, padding: 12, marginBottom: 14 }}>
                        <Text style={{ fontSize: 12, color: GRAY_600 }}>Defaults loaded — press Save Settings to persist to the device.</Text>
                    </View>
                )}
            </ScrollView>

            {/* Fixed Bottom Buttons */}
            <View style={{
                position: 'absolute',
                bottom: 0,
                left: 0,
                right: 0,
                backgroundColor: PURE_WHITE,
                borderTopWidth: 1,
                borderTopColor: GRAY_200,
                paddingHorizontal: 16,
                paddingVertical: 12,
                gap: 10
            }}>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                    <TouchableOpacity
                        style={{ flex: 1, backgroundColor: GRAY_200, borderRadius: 10, paddingVertical: 12, alignItems: 'center', opacity: saving ? 0.6 : 1 }}
                        onPress={revertToDefaults}
                        disabled={saving}
                    >
                        <Text style={{ fontWeight: '700', color: GRAY_600 }}>Revert</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={{ flex: 1, backgroundColor: PRIMARY_BLUE, borderRadius: 10, paddingVertical: 12, alignItems: 'center', opacity: saving ? 0.6 : 1 }}
                        onPress={saveSettings}
                        disabled={saving}
                    >
                        <Text style={{ fontWeight: '700', color: PURE_WHITE }}>{saving ? 'Saving…' : 'Save Settings'}</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </SafeAreaContextView>
    );
};

// --- NEW SCREEN: Inventory Summary (The Dashboard Overview) ---
const InventorySummaryScreen = ({ products, setScreen, activeConfig, db }) => {
    const language = activeConfig?.language || 'en';
    const [activeDamagedMap, setActiveDamagedMap] = useState({});
    const [hasTransactionMetrics, setHasTransactionMetrics] = useState(false);

    useEffect(() => {
        let isCancelled = false;

        const loadDamagedMetrics = async () => {
            if (!db) {
                if (!isCancelled) {
                    setActiveDamagedMap({});
                    setHasTransactionMetrics(false);
                }
                return;
            }

            try {
                const rows = await db.getAllAsync(
                    `SELECT product_id, SUM(ABS(quantity_change)) AS affected_units
                     FROM stock_transactions
                     WHERE type = 'DAMAGED' AND undone = 0
                     GROUP BY product_id;`
                );

                if (isCancelled) return;

                const nextMap = {};
                (rows || []).forEach(r => {
                    const productId = String(r?.product_id || '');
                    const units = Number(r?.affected_units || 0) || 0;
                    if (!productId || units <= 0) return;
                    nextMap[productId] = units;
                });

                setActiveDamagedMap(nextMap);
                setHasTransactionMetrics(true);
            } catch (e) {
                if (!isCancelled) {
                    setActiveDamagedMap({});
                    setHasTransactionMetrics(false);
                }
            }
        };

        loadDamagedMetrics();

        return () => {
            isCancelled = true;
        };
    }, [db, products]);

    const totalProducts = products.length;
    const totalUnits = products.reduce((sum, p) => sum + (Number(p.quantity || 0) || 0), 0);
    const lowThreshold = Number.isNaN(Number(activeConfig?.low_stock_threshold)) ? 5 : Number(activeConfig?.low_stock_threshold);
    const lowStockCount = products.filter(p => Number(p.quantity || 0) <= lowThreshold).length;
    const expiredCount = products.filter(p => getExpiryStatus(p) === 'EXPIRED').length;
    const expiringCount = products.filter(p => getExpiryStatus(p) === 'ABOUT_TO_EXPIRE').length;
    const damagedCount = hasTransactionMetrics
        ? products.filter(p => Number(activeDamagedMap[p.id] || 0) > 0).length
        : products.filter(p => p.last_transaction_note && p.last_transaction_note.toLowerCase().includes('damaged')).length;
    const totalValue = products.reduce((sum, p) => sum + (Number(p.quantity || 0) * Number(p.price || 0)), 0);

    const SummaryCard = ({ title, value, caption, icon, accentColor, accentBg, onPress, style }) => (
        <TouchableOpacity
            style={[
                styles.summaryCard,
                { borderLeftColor: accentColor, borderColor: accentBg || GRAY_200 },
                style
            ]}
            onPress={onPress}
        >
            <View style={styles.summaryCardHeader}>
                <Text style={styles.summaryCardLabel}>{title}</Text>
                <View style={[styles.summaryCardIcon, { backgroundColor: accentBg || LIGHT_BLUE }]}> 
                    <Ionicons name={icon} size={20} color={accentColor} />
                </View>
            </View>
            <Text style={[styles.summaryCardValue, { color: accentColor }]}>{value}</Text>
            <Text style={styles.summaryCardCaption}>{caption}</Text>
        </TouchableOpacity>
    );
    
    return (
        <SafeAreaContextView style={styles.fullScreen} edges={['bottom']}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
                <View style={styles.summaryHeader}>
                    <View style={styles.summaryHeaderRow}>
                        <View>
                            <Text style={styles.summaryHeaderTitle}>{language === 'tl' ? 'Maligayang Pagdating sa CIMS' : 'Welcome to CIMS'}</Text>
                            <Text style={styles.summaryHeaderSubtitle}>{language === 'tl' ? 'Pangkalahatang-pang-imbentaryo' : 'Overview of your inventory'}</Text>
                        </View>
                        <View style={styles.summaryHeaderIcon}>
                            <Ionicons name="layers-outline" size={24} color={PRIMARY_BLUE} />
                        </View>
                    </View>
                </View>

                <View style={styles.summaryGrid}>
                    <View style={styles.summaryRow}>
                        <SummaryCard
                            title={language === 'tl' ? 'Kabuuang Produkto' : 'Total Products'}
                            value={totalProducts}
                            caption={language === 'tl' ? `Kabuuang yunit: ${totalUnits}` : `Total units: ${totalUnits}`}
                            icon="cube-outline"
                            accentColor={PRIMARY_BLUE}
                            accentBg={LIGHT_BLUE}
                            onPress={() => setScreen('inventoryList')}
                        />
                        <SummaryCard
                            title={language === 'tl' ? 'Kabuuang Halaga' : 'Total Value'}
                            value={formatPrice(totalValue)}
                            caption={language === 'tl' ? 'Halaga ng imbentaryo' : 'Inventory value'}
                            icon="wallet-outline"
                            accentColor={ACCENT_GREEN}
                            accentBg={'#E8F5E9'}
                            onPress={() => setScreen('inventoryList')}
                        />
                    </View>
                    <View style={styles.summaryRow}>
                        <SummaryCard
                            title={language === 'tl' ? 'Kaunting Stock' : 'Low Stock'}
                            value={lowStockCount}
                            caption={language === 'tl' ? 'Kailangan ng restock' : 'Need restocking'}
                            icon="alert-circle-outline"
                            accentColor={ERROR_RED}
                            accentBg={'#FFE8E8'}
                            onPress={() => setScreen('inventoryList', { filter: 'LOW' })}
                        />
                        <SummaryCard
                            title={language === 'tl' ? 'Nag-expire' : 'Expired'}
                            value={expiredCount}
                            caption={language === 'tl' ? 'Mga item na nag-expire' : 'Items expired'}
                            icon="calendar-outline"
                            accentColor={WARNING_ORANGE}
                            accentBg={'#FFF3E0'}
                            onPress={() => setScreen('expiredItems')}
                        />
                    </View>
                    <View style={styles.summaryRow}>
                        <SummaryCard
                            title="About to Expire"
                            value={expiringCount}
                            caption="Items expiring soon"
                            icon="time-outline"
                            accentColor={'#FF9800'}
                            accentBg={'#FFE0B2'}
                            onPress={() => setScreen('aboutToExpire')}
                        />
                        <SummaryCard
                            title="Damaged"
                            value={damagedCount}
                            caption="Items damaged"
                            icon="warning-outline"
                            accentColor={'#E91E63'}
                            accentBg={'#F8BBD0'}
                            onPress={() => setScreen('damagedItems')}
                        />
                    </View>
                </View>
                <View style={styles.sectionBlock}>
                    <Text style={styles.sectionTitle}>Quick Actions</Text>
                    <TouchableOpacity style={[styles.actionCard, styles.actionCardPrimary]} onPress={() => setScreen('inventoryList')}>
                        <Ionicons name="list-outline" size={22} color={PURE_WHITE} />
                        <Text style={styles.actionCardText}>View Full Inventory</Text>
                        <Ionicons name="chevron-forward" size={20} color={PURE_WHITE} />
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.actionCard, styles.actionCardSecondary]} onPress={() => setScreen('add')}>
                        <Ionicons name="add-circle-outline" size={22} color={PURE_WHITE} />
                        <Text style={styles.actionCardText}>Add New Product</Text>
                        <Ionicons name="chevron-forward" size={20} color={PURE_WHITE} />
                    </TouchableOpacity>
                </View>
            </ScrollView>
        </SafeAreaContextView>
    );
};

// --- Sell Product Screen (Dedicated UI for Quick Selling) ---
const SellProductScreen = ({ products, onSell, activeConfig }) => {
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedItems, setSelectedItems] = useState({});
    const [applyAllQty, setApplyAllQty] = useState('');
    const [lastBulkSelection, setLastBulkSelection] = useState(null);

    const filteredProducts = useMemo(() => {
        if (!searchQuery.trim()) return products;
        const q = normalizeForSearch(searchQuery);
        return products.filter(p => {
            const nameMatch = normalizeForSearch(p.name || '').includes(q);
            const skuMatch = normalizeForSearch(p.sku || '').includes(q);
            return nameMatch || skuMatch;
        });
    }, [products, searchQuery]);

    const selectedEntries = useMemo(() => {
        return Object.values(selectedItems).filter(Boolean);
    }, [selectedItems]);

    const selectedCount = selectedEntries.length;
    const totalUnits = selectedEntries.reduce((sum, item) => sum + (Number(item.quantity || 0) || 0), 0);
    const estimatedTotal = selectedEntries.reduce((sum, item) => sum + ((Number(item.quantity || 0) || 0) * Number(item.price || 0)), 0);

    const toggleProduct = useCallback((product) => {
        setSelectedItems(prev => {
            const maxStock = Number(product?.quantity || 0);
            if (maxStock <= 0) {
                Alert.alert('Out of stock', `${product?.name || 'This product'} has no stock to sell.`);
                return prev;
            }
            if (prev[product.id]) {
                const copy = { ...prev };
                delete copy[product.id];
                return copy;
            }
            const sharedQty = Number(String(applyAllQty || '').replace(/[^0-9]/g, ''));
            const defaultQty = sharedQty > 0 ? Math.min(sharedQty, maxStock) : 1;
            return {
                ...prev,
                [product.id]: {
                    product,
                    quantity: defaultQty,
                    price: Number(product.price || 0),
                },
            };
        });
    }, [applyAllQty]);

    const applyQuantityToAll = useCallback(() => {
        const parsed = Number(String(applyAllQty || '').replace(/[^0-9]/g, ''));
        if (Number.isNaN(parsed) || parsed <= 0) {
            Alert.alert('Invalid quantity', 'Enter a quantity greater than zero to apply to all selected products.');
            return;
        }

        setSelectedItems(prev => {
            setLastBulkSelection(prev);
            const next = { ...prev };
            Object.keys(next).forEach(productId => {
                const item = next[productId];
                const maxStock = Number(item?.product?.quantity || 0);
                const clamped = Math.max(0, Math.min(parsed, maxStock));
                if (clamped <= 0) {
                    delete next[productId];
                    return;
                }
                next[productId] = {
                    ...item,
                    quantity: clamped,
                };
            });
            return next;
        });
    }, [applyAllQty]);

    const unapplyQuantityToAll = useCallback(() => {
        if (!lastBulkSelection) {
            Alert.alert('Nothing to unapply', 'No bulk quantity change to undo.');
            return;
        }
        setSelectedItems(current => {
            const next = { ...current };
            Object.keys(current).forEach(productId => {
                const previousItem = lastBulkSelection[productId];
                if (!previousItem) return;
                const maxStock = Number(current[productId]?.product?.quantity || 0);
                const restoredQty = Math.max(1, Math.min(Number(previousItem.quantity || 1), maxStock || Number(previousItem.quantity || 1)));
                next[productId] = {
                    ...current[productId],
                    quantity: restoredQty,
                };
            });
            return next;
        });
        setLastBulkSelection(null);
    }, [lastBulkSelection]);

    const setItemQuantity = useCallback((productId, product, rawValue) => {
        const clean = String(rawValue || '').replace(/[^0-9]/g, '');
        const parsed = Number(clean || 0);
        const maxStock = Number(product?.quantity || 0);

        setSelectedItems(prev => {
            if (!prev[productId]) return prev;
            const clamped = Math.max(0, Math.min(parsed, maxStock));
            if (clamped <= 0) {
                const copy = { ...prev };
                delete copy[productId];
                return copy;
            }
            return {
                ...prev,
                [productId]: {
                    ...prev[productId],
                    quantity: clamped,
                },
            };
        });

        if (clean === '') {
            setApplyAllQty('');
        } else {
            const shared = String(Math.max(0, Math.min(parsed, maxStock)));
            setApplyAllQty(shared === '0' ? '' : shared);
        }
    }, []);

    const adjustItemQuantity = useCallback((productId, product, delta) => {
        const current = Number(selectedItems?.[productId]?.quantity || 0);
        const next = current + delta;
        setItemQuantity(productId, product, String(next));
    }, [selectedItems, setItemQuantity]);

    const clearSelection = useCallback(() => {
        setSelectedItems({});
        setApplyAllQty('');
        setLastBulkSelection(null);
    }, []);

    const handleSell = useCallback(async () => {
        if (selectedCount === 0) {
            Alert.alert('No products selected', 'Select at least one product to sell.');
            return;
        }

        let successCount = 0;
        const failedItems = [];

        for (const item of selectedEntries) {
            const result = await onSell(item.product, item.quantity, '', { silent: true, skipReload: true, skipCloseModal: true });
            if (result?.ok) {
                successCount += 1;
            } else {
                failedItems.push(item.product?.name || 'Unknown product');
            }
        }

        if (successCount > 0) {
            Alert.alert(
                'Sales recorded',
                failedItems.length
                    ? `${successCount} item(s) sold successfully. Failed: ${failedItems.join(', ')}`
                    : `${successCount} item(s) sold successfully.`
            );
            clearSelection();
            setSearchQuery('');
        } else {
            Alert.alert('No sales saved', 'None of the selected items could be recorded.');
        }
    }, [selectedCount, selectedEntries, onSell, clearSelection]);

    return (
        <SafeAreaContextView style={[styles.fullScreen, { backgroundColor: LIGHT_OFF_WHITE }]}>
            <ScrollView contentContainerStyle={{ paddingBottom: 100 }} style={{ flex: 1 }}>
                <View style={[styles.screenHeader, styles.inventoryHeaderCard]}>
                    <View style={styles.screenHeaderRow}>
                        <View style={[styles.inventoryTitleWrap, { flex: 1 }]}>
                            <View style={[styles.inventoryTitleIconWrap, { backgroundColor: ACCENT_GREEN + '20' }]}>
                                <Ionicons name="bag-check-outline" size={18} color={ACCENT_GREEN} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.screenTitle}>Quick Sell</Text>
                                <Text style={styles.screenSubtitle}>Sell multiple products in one action</Text>
                            </View>
                        </View>
                    </View>
                    <View style={styles.inventoryHeaderStats}>
                        <View style={styles.inventoryStatPill}>
                            <Text style={styles.inventoryStatLabel}>Selected</Text>
                            <Text style={[styles.inventoryStatValue, { color: ACCENT_GREEN }]}>{selectedCount}</Text>
                        </View>
                        <View style={styles.inventoryStatPill}>
                            <Text style={styles.inventoryStatLabel}>Units</Text>
                            <Text style={styles.inventoryStatValue}>{totalUnits}</Text>
                        </View>
                    </View>
                </View>

                <View style={styles.inventoryListBodyCard}>
                    <View style={{ marginBottom: 14, paddingHorizontal: 14, paddingTop: 14 }}>
                        <Text style={[styles.label, { marginTop: 0, marginBottom: 8 }]}>Search product</Text>
                        <View style={styles.searchBarContainer}>
                            <View style={styles.searchInputContainer}>
                                <View style={styles.searchIconContainer}>
                                    <Ionicons name="search-outline" size={20} color={GRAY_400} />
                                </View>
                                <TextInput
                                    style={styles.searchInput}
                                    placeholder="Search by product name..."
                                    placeholderTextColor={GRAY_400}
                                    value={searchQuery}
                                    onChangeText={setSearchQuery}
                                    autoCapitalize="none"
                                />
                            </View>
                        </View>
                    </View>

                {selectedCount > 0 && (
                    <View style={{ backgroundColor: LIGHT_BLUE, borderRadius: 14, borderWidth: 1, borderColor: GRAY_200, padding: 14, marginBottom: 16, marginHorizontal: 14 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                            <Text style={{ fontSize: 15, fontWeight: '800', color: DARK_BLUE, flex: 1 }} numberOfLines={1}>Selected: {selectedCount} item(s)</Text>
                            <TouchableOpacity onPress={clearSelection}>
                                <Text style={{ fontSize: 12, fontWeight: '700', color: PRIMARY_BLUE }}>Clear</Text>
                            </TouchableOpacity>
                        </View>
                        <Text style={{ fontSize: 12, color: GRAY_600, marginTop: 6 }} numberOfLines={1}>Total units: {totalUnits} • Estimated: {formatPrice(estimatedTotal)}</Text>

                        <View style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8, marginTop: 10 }}>
                            <TextInput
                                style={{
                                    height: 40,
                                    width: '100%',
                                    borderRadius: 8,
                                    backgroundColor: PURE_WHITE,
                                    borderWidth: 1,
                                    borderColor: GRAY_300,
                                    fontSize: 14,
                                    color: DARK_BLUE,
                                    paddingHorizontal: 12,
                                    fontWeight: '600'
                                }}
                                placeholder="Qty for all selected"
                                placeholderTextColor={GRAY_400}
                                keyboardType="numeric"
                                value={applyAllQty}
                                onChangeText={(t) => setApplyAllQty(String(t || '').replace(/[^0-9]/g, ''))}
                            />
                            <TouchableOpacity
                                style={{ height: 40, borderRadius: 8, backgroundColor: PRIMARY_BLUE, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center', width: '100%' }}
                                onPress={applyQuantityToAll}
                            >
                                <Text style={{ color: PURE_WHITE, fontWeight: '700', fontSize: 12 }} numberOfLines={1}>Apply to all</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={{
                                    height: 40,
                                    width: '100%',
                                    borderRadius: 8,
                                    backgroundColor: PURE_WHITE,
                                    borderWidth: 1,
                                    borderColor: WARNING_ORANGE,
                                    paddingHorizontal: 12,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    opacity: lastBulkSelection ? 1 : 0.5
                                }}
                                onPress={unapplyQuantityToAll}
                                disabled={!lastBulkSelection}
                            >
                                <Text style={{ color: WARNING_ORANGE, fontWeight: '700', fontSize: 12 }} numberOfLines={1}>Unapply</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                )}

                {/* Product List */}
                <View style={{ gap: 10, paddingHorizontal: 14, paddingBottom: 14 }}>
                    <Text style={[styles.label, { marginTop: 0, marginBottom: 8 }]}>Available Products ({filteredProducts.length})</Text>
                    {filteredProducts.length === 0 ? (
                        <View style={[styles.emptyStateContainer, { backgroundColor: PURE_WHITE, borderRadius: 14, padding: 32 }]}>
                            <Ionicons name="search-outline" size={56} color={GRAY_300} />
                            <Text style={[styles.emptyStateText, { marginTop: 12, color: DARK_BLUE }]}>No products found</Text>
                            <Text style={[styles.emptyStateSubText, { color: GRAY_500, marginTop: 6 }]}>Try searching with a different name</Text>
                        </View>
                    ) : (
                        filteredProducts.map(p => {
                            const selectedItem = selectedItems[p.id];
                            const isSelected = !!selectedItem;
                            const qtyValue = String(selectedItem?.quantity || '');
                            const stockQty = Number(p.quantity || 0);
                            const outOfStock = stockQty <= 0;
                            return (
                                <View
                                    key={p.id}
                                    style={{
                                        backgroundColor: PURE_WHITE,
                                        borderRadius: 14,
                                        padding: 14,
                                        borderWidth: 1,
                                        borderColor: isSelected ? ACCENT_GREEN : GRAY_200,
                                        borderLeftWidth: isSelected ? 3 : 1,
                                        borderLeftColor: isSelected ? ACCENT_GREEN : GRAY_200,
                                        opacity: outOfStock ? 0.7 : 1,
                                    }}
                                >
                                    <TouchableOpacity
                                        onPress={() => toggleProduct(p)}
                                        style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
                                    >
                                        <View style={{ flex: 1 }}>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                                                <View style={{ flex: 1, paddingRight: 8 }}>
                                                    <Text style={{ fontSize: 15, fontWeight: '700', color: DARK_BLUE }} numberOfLines={1}>{p.name}</Text>
                                                    <Text style={{ fontSize: 11, color: GRAY_500, marginTop: 3 }} numberOfLines={1}>{p.category || 'Uncategorized'}</Text>
                                                </View>
                                                <Text style={{ fontSize: 14, fontWeight: '800', color: DARK_BLUE }} numberOfLines={1}>{formatPrice(p.price)}</Text>
                                            </View>

                                            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, alignItems: 'center' }}>
                                                <View style={{ backgroundColor: outOfStock ? ERROR_LIGHT : LIGHT_BLUE, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, borderWidth: 1, borderColor: outOfStock ? ERROR_RED : GRAY_200 }}>
                                                    <Text style={{ fontSize: 10, fontWeight: '700', color: outOfStock ? ERROR_RED : PRIMARY_BLUE }} numberOfLines={1}>{stockQty} pcs</Text>
                                                </View>
                                                <View style={{ backgroundColor: GRAY_50, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, borderWidth: 1, borderColor: GRAY_200, maxWidth: 130 }}>
                                                    <Text style={{ fontSize: 10, fontWeight: '700', color: GRAY_500 }} numberOfLines={1} ellipsizeMode="tail">{p.category || 'Uncategorized'}</Text>
                                                </View>
                                            </View>
                                        </View>

                                        <View style={{
                                            width: 30,
                                            height: 30,
                                            borderRadius: 15,
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            backgroundColor: isSelected ? ACCENT_GREEN + '18' : PURE_WHITE,
                                            borderWidth: 1,
                                            borderColor: isSelected ? ACCENT_GREEN : GRAY_300,
                                            marginLeft: 2
                                        }}>
                                            <Ionicons name={isSelected ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={isSelected ? ACCENT_GREEN : GRAY_400} />
                                        </View>
                                    </TouchableOpacity>

                                    {isSelected && (
                                        <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: GRAY_200 }}>
                                            <Text style={{ fontSize: 11, color: GRAY_600, fontWeight: '600', marginBottom: 8 }}>QUANTITY TO SELL</Text>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                                <TouchableOpacity
                                                    style={{ width: 40, height: 40, borderRadius: 8, backgroundColor: GRAY_100, alignItems: 'center', justifyContent: 'center' }}
                                                    onPress={() => adjustItemQuantity(p.id, p, -1)}
                                                >
                                                    <Text style={{ fontSize: 16, fontWeight: '700', color: DARK_BLUE }}>−</Text>
                                                </TouchableOpacity>
                                                <TextInput
                                                    style={{
                                                        flex: 1,
                                                        height: 40,
                                                        borderRadius: 8,
                                                        backgroundColor: GRAY_50,
                                                        borderWidth: 1,
                                                        borderColor: GRAY_200,
                                                        fontSize: 18,
                                                        fontWeight: '700',
                                                        textAlign: 'center',
                                                        color: DARK_BLUE
                                                    }}
                                                    placeholder="0"
                                                    keyboardType="numeric"
                                                    value={qtyValue}
                                                    onChangeText={(v) => setItemQuantity(p.id, p, v)}
                                                />
                                                <TouchableOpacity
                                                    style={{ width: 40, height: 40, borderRadius: 8, backgroundColor: ACCENT_GREEN, alignItems: 'center', justifyContent: 'center' }}
                                                    onPress={() => adjustItemQuantity(p.id, p, 1)}
                                                >
                                                    <Text style={{ fontSize: 16, fontWeight: '700', color: PURE_WHITE }}>+</Text>
                                                </TouchableOpacity>
                                            </View>
                                        </View>
                                    )}
                                </View>
                            );
                        })
                    )}
                </View>
                </View>
            </ScrollView>

            {/* Fixed Bottom Button */}
            {selectedCount > 0 && (
                <View style={{
                    position: 'absolute',
                    bottom: 0,
                    left: 0,
                    right: 0,
                    backgroundColor: PURE_WHITE,
                    borderTopWidth: 1,
                    borderTopColor: GRAY_200,
                    paddingHorizontal: 16,
                    paddingVertical: 12
                }}>
                    <TouchableOpacity
                        style={{
                            backgroundColor: ACCENT_GREEN,
                            borderRadius: 10,
                            paddingVertical: 16,
                            alignItems: 'center',
                            flexDirection: 'row',
                            justifyContent: 'center',
                            gap: 8
                        }}
                        onPress={handleSell}
                    >
                        <Ionicons name="checkmark-circle-outline" size={22} color={PURE_WHITE} />
                        <Text style={{ fontSize: 16, fontWeight: '700', color: PURE_WHITE, flexShrink: 1 }} numberOfLines={1}>{`Record ${selectedCount} Sale${selectedCount > 1 ? 's' : ''}`}</Text>
                    </TouchableOpacity>
                </View>
            )}
        </SafeAreaContextView>
    );
};


// --- NEW SCREEN: Inventory List (The Searchable/Filterable List) ---
const InventoryListScreen = ({ products, setScreen, onEdit, onDelete, onClearExpiration, onSell, onOpenDetails, activeConfig, initialFilter = null, onAppliedInitialFilter = null, db = null }) => {
    // ... (InventoryListScreen content remains the same)
    const [searchQuery, setSearchQuery] = useState('');
    const inventorySearchRef = useRef(null);
    // ALL | LOW | ABOUT_TO_EXPIRE | EXPIRED
    const [selectedFilter, setSelectedFilter] = useState('ALL');
    const [isSearchFocused, setIsSearchFocused] = useState(false);
    // Keep search visible without showing a separate header toggle icon.
    const [isSearchVisible, setIsSearchVisible] = useState(true);
    const [isScrolled, setIsScrolled] = useState(false);

    // If parent requested an initial filter (e.g., 'DAMAGED'), apply it once on mount
    useEffect(() => {
        if (initialFilter) {
            try { setSelectedFilter(initialFilter); } catch (e) { /* ignore */ }
            try { onAppliedInitialFilter && onAppliedInitialFilter(); } catch (e) { /* ignore */ }
        }
    // Only run on mount or when initialFilter changes
    }, [initialFilter, onAppliedInitialFilter]);

    // --- Search/Filter Logic (Duplicated for this new screen) ---
    const handleSearch = useCallback((text) => {
        setSearchQuery(text);
    }, []);
    const handleSearchSubmit = useCallback(() => {
        Keyboard.dismiss();
        setIsSearchFocused(false);
    }, []);
    const clearSearch = useCallback(() => {
        setSearchQuery('');
        inventorySearchRef.current?.clear();
        inventorySearchRef.current?.focus();
    }, []);
    const filteredBySearch = useMemo(() => {
        if (!searchQuery.trim()) return products;
        const q = normalizeForSearch(searchQuery);
        return products.filter(p => {
            const nameMatch = normalizeForSearch(p.name || '').includes(q);
            const skuMatch = normalizeForSearch(p.sku || '').includes(q);
            return nameMatch || skuMatch;
        });
    }, [products, searchQuery]);
    // Expiry status helper: using shared `getExpiryStatus` from utils/expiry.js

    // determine configured low stock threshold (fallback to 5)
    const lowStockThreshold = Number.isNaN(Number(activeConfig?.low_stock_threshold)) ? 5 : Number(activeConfig?.low_stock_threshold);

    const lowStockCount = useMemo(() => {
        return (products || []).filter(p => Number(p.quantity || 0) <= lowStockThreshold).length;
    }, [products, lowStockThreshold]);

    const filterOptions = useMemo(() => {
        const base = filteredBySearch || [];
        const damaged = base.filter(p => String(p.last_transaction_note || '').toLowerCase().includes('damaged')).length;
        const aboutToExpire = base.filter(p => getExpiryStatus(p) === 'ABOUT_TO_EXPIRE').length;
        const expired = base.filter(p => getExpiryStatus(p) === 'EXPIRED').length;
        const low = base.filter(p => Number(p.quantity || 0) <= lowStockThreshold).length;
        return [
            { key: 'ALL', label: 'All', icon: 'apps-outline', count: base.length, activeColor: PRIMARY_BLUE },
            { key: 'LOW', label: 'Low', icon: 'warning-outline', count: low, activeColor: ERROR_RED },
            { key: 'ABOUT_TO_EXPIRE', label: 'Expiring', icon: 'time-outline', count: aboutToExpire, activeColor: WARNING_ORANGE },
            { key: 'EXPIRED', label: 'Expired', icon: 'alert-circle', count: expired, activeColor: ERROR_RED },
            { key: 'DAMAGED', label: 'Damaged', icon: 'alert-circle', count: damaged, activeColor: DARK_BLUE },
        ];
    }, [filteredBySearch, lowStockThreshold]);

    const selectedFilterMeta = useMemo(() => {
        return filterOptions.find(option => option.key === selectedFilter) || filterOptions[0] || { label: 'All' };
    }, [filterOptions, selectedFilter]);

    const filteredProducts = useMemo(() => {
        if (selectedFilter === 'LOW') return filteredBySearch.filter(p => Number(p.quantity || 0) <= lowStockThreshold);
        if (selectedFilter === 'ABOUT_TO_EXPIRE') return filteredBySearch.filter(p => getExpiryStatus(p) === 'ABOUT_TO_EXPIRE');
        if (selectedFilter === 'EXPIRED') return filteredBySearch.filter(p => getExpiryStatus(p) === 'EXPIRED');
        if (selectedFilter === 'DAMAGED') return filteredBySearch.filter(p => String(p.last_transaction_note || '').toLowerCase().includes('damaged'));
        return filteredBySearch;
    }, [filteredBySearch, selectedFilter]);
    // --- Render Logic ---
    const listContent = useMemo(() => {
        if (products.length === 0) {
            return (
                <View style={styles.emptyStateContainer}>
                    <Ionicons name="file-tray-outline" size={60} color="#CCC" />
                    <Text
                        style={styles.emptyStateText}>No Products Found
                    </Text>
                    <Text style={styles.emptyStateSubText}>
                        Your inventory is empty. Use the Add Product button below.
                    </Text>
                </View>
            );
        }
        if (filteredProducts.length === 0) {
            return (
                <View style={styles.noResultsContainer}>
                    <Ionicons name="search-outline" size={40} color="#CCC" />
                    <Text style={styles.noResultsText}>No products found</Text>
                    <Text style={styles.noResultsSubText}>
                        Try adjusting your search or filters
                    </Text>
                    <TouchableOpacity
                        style={styles.clearSearchButton}
                        onPress={clearSearch}
                    >
                        <Text style={styles.clearSearchButtonText}>Clear Search</Text>
                    </TouchableOpacity>
                </View>
            );
        }
        // Handler for marking a product as damaged (always defined)
        const handleMarkDamaged = (product) => {
            if (typeof setScreen !== 'function') return;
            const initialCategory = String(product?.category || '').trim() || 'ALL';
            const initialSearchQuery = String(product?.name || '').trim();
            setScreen('batchRestock', { initialCategory, initialMode: 'DAMAGED', initialSearchQuery });
        };
        return filteredProducts.map(p => (
            <ProductCard
                key={p.id}
                product={p}
                onEdit={onEdit}
                onDelete={onDelete}
                onClearExpiration={onClearExpiration}
                onSell={onSell}
                onPress={() => onOpenDetails ? onOpenDetails(p) : setScreen('productDetails', p)}
                lowStockThreshold={lowStockThreshold}
                onMarkDamaged={(product) => handleMarkDamaged(product)}
            />
        ));
    }, [products, filteredProducts, onEdit, onDelete, onClearExpiration, onSell, onOpenDetails, setScreen, lowStockThreshold, clearSearch]);


    return (
        <SafeAreaContextView style={styles.fullScreen} edges={['bottom']}>
            <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={styles.inventoryListPageContent}
                keyboardShouldPersistTaps="handled"
                onScroll={(e) => setIsScrolled(e.nativeEvent.contentOffset.y > 6)}
                scrollEventThrottle={16}
                showsVerticalScrollIndicator={false}
            >
                <View style={[styles.screenHeader, styles.inventoryHeaderCard, isScrolled && styles.screenHeaderScrolled]}>
                    <View style={styles.screenHeaderRow}>
                        <View style={[styles.inventoryTitleWrap, { flex: 1 }]}>
                            <View style={styles.inventoryTitleIconWrap}>
                                <Ionicons name="layers-outline" size={18} color={PRIMARY_BLUE} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.screenTitle}>Inventory</Text>
                                <Text style={styles.screenSubtitle}>Track stock and expiry status</Text>
                            </View>
                        </View>

                    </View>

                    <View style={styles.inventoryHeaderStats}>
                        <View style={styles.inventoryStatPill}>
                            <Text style={styles.inventoryStatLabel}>Visible</Text>
                            <Text style={styles.inventoryStatValue}>{filteredProducts.length}</Text>
                        </View>
                        <View style={styles.inventoryStatPill}>
                            <Text style={styles.inventoryStatLabel}>Low Stock</Text>
                            <Text style={[styles.inventoryStatValue, { color: lowStockCount > 0 ? ERROR_RED : ACCENT_GREEN }]}>{lowStockCount}</Text>
                        </View>
                    </View>

                    {isSearchVisible ? (
                        <View style={[styles.searchBarContainer, { marginBottom: 12 }]}>
                            <TouchableWithoutFeedback onPress={() => inventorySearchRef.current?.focus()}>
                                <View style={[styles.searchInputContainer, isSearchFocused && styles.searchInputContainerFocused]}>
                                    <View style={styles.searchIconContainer}>
                                        <Ionicons name="search-outline" size={20} color={isSearchFocused ? PRIMARY_BLUE : GRAY_400} />
                                    </View>
                                    <TextInput
                                        ref={inventorySearchRef}
                                        style={styles.searchInput}
                                        placeholder="Search by name..."
                                        placeholderTextColor={GRAY_400}
                                        value={searchQuery}
                                        onChangeText={handleSearch}
                                        onFocus={() => setIsSearchFocused(true)}
                                        onBlur={() => setIsSearchFocused(false)}
                                        onSubmitEditing={handleSearchSubmit}
                                        autoCapitalize="none"
                                        autoCorrect={false}
                                        returnKeyType="search"
                                        selectionColor={PRIMARY_BLUE}
                                        underlineColorAndroid="transparent"
                                        keyboardType="default"
                                    />
                                    {searchQuery.length > 0 && (
                                        <TouchableOpacity
                                            onPress={clearSearch}
                                            style={styles.clearButton}
                                            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                                        >
                                            <Ionicons name="close-circle" size={18} color={GRAY_400} />
                                        </TouchableOpacity>
                                    )}
                                </View>
                            </TouchableWithoutFeedback>
                        </View>
                    ) : (
                        <TouchableOpacity
                            style={[styles.searchCollapsed, { marginBottom: 12 }]}
                            onPress={() => {
                                setIsSearchVisible(true);
                                setTimeout(() => inventorySearchRef.current?.focus?.(), 80);
                            }}
                        >
                            <Ionicons name="search-outline" size={16} color={GRAY_500} style={{ marginRight: 8 }} />
                            <Text style={{ color: GRAY_500, fontWeight: '700' }}>Search products by name</Text>
                        </TouchableOpacity>
                    )}

                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.filterChipsContainer}
                    >
                        {filterOptions.map(option => {
                            const isActive = selectedFilter === option.key;
                            return (
                                <TouchableOpacity
                                    key={option.key}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Filter: ${option.label}${isActive ? ', selected' : ''}`}
                                    accessibilityState={{ selected: isActive }}
                                    style={[styles.chip, isActive && styles.chipActive]}
                                    onPress={() => setSelectedFilter(option.key)}
                                >
                                    <Ionicons
                                        name={option.icon}
                                        size={15}
                                        color={isActive ? PURE_WHITE : option.activeColor}
                                        style={{ marginRight: 6 }}
                                    />
                                    <Text style={[styles.chipText, isActive && styles.chipTextActive]}>{option.label}</Text>
                                    <View style={[styles.chipCountBadge, isActive && styles.chipCountBadgeActive]}>
                                        <Text style={[styles.chipCountText, isActive && styles.chipCountTextActive]}>{option.count}</Text>
                                    </View>
                                </TouchableOpacity>
                            );
                        })}
                    </ScrollView>
                </View>

                <View style={styles.inventoryListBodyCard}>
                    <View style={styles.listSectionHeaderInline}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                            <View>
                                <Text style={styles.listTitle}>Products</Text>
                                <Text style={styles.listSubtitle}>Showing {filteredProducts.length} result{filteredProducts.length !== 1 ? 's' : ''}</Text>
                            </View>
                            <View style={styles.inventoryActiveFilterPill}>
                                <Ionicons name="funnel-outline" size={13} color={PRIMARY_BLUE} />
                                <Text style={styles.inventoryActiveFilterText}>{selectedFilterMeta.label}</Text>
                            </View>
                        </View>
                    </View>
                    <View style={styles.listContentContainer}>{listContent}</View>
                </View>
            </ScrollView>

            {/* FAB */}
            <View style={styles.fabContainer} pointerEvents="box-none">
                <TouchableOpacity
                    style={styles.fabPill}
                    onPress={() => setScreen('add')}
                    accessibilityRole="button"
                    accessibilityLabel="Add product"
                    accessibilityHint="Open the Add Product screen"
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                    <Ionicons name="add" size={20} color="#FFF" />
                    <Text style={styles.fabLabel}>Add Product</Text>
                </TouchableOpacity>
            </View>
        </SafeAreaContextView>
    );
};

// Sales Summary Screen - Accessible from sidebar under Recent Sales
const SalesSummaryScreen = ({ db }) => {
    const screenWidth = useScreenWidth();
    const [selectedTimeframe, setSelectedTimeframe] = useState('today');
    const [showCustomCalendar, setShowCustomCalendar] = useState(true);
    const [activeDatePicker, setActiveDatePicker] = useState('month');
    const [customDay, setCustomDay] = useState(new Date().getDate());
    const [customMonth, setCustomMonth] = useState(new Date().getMonth());
    const [customYear, setCustomYear] = useState(new Date().getFullYear());
    const [reportData, setReportData] = useState({
        periodLabel: 'Today',
        totalSales: 0,
        transactionCount: 0,
        totalItemsSold: 0,
        averageOrderValue: 0,
        topProducts: [],
        dailyBreakdown: [],
        recentSales: [],
    });
    const [loading, setLoading] = useState(false);

    const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const daysInCurrentMonth = useMemo(() => new Date(customYear, customMonth + 1, 0).getDate(), [customYear, customMonth]);
    const yearOptions = useMemo(() => {
        const nowYear = new Date().getFullYear();
        return Array.from({ length: 21 }, (_, i) => nowYear - 10 + i);
    }, []);

    useEffect(() => {
        setCustomDay(prev => Math.min(prev, daysInCurrentMonth));
    }, [daysInCurrentMonth]);

    const resolveTimeframeRange = useCallback((timeframe) => {
        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

        if (timeframe === 'today') {
            return {
                startIso: startOfToday.toISOString(),
                endIso: new Date(startOfToday.getTime() + 24 * 60 * 60 * 1000).toISOString(),
                label: 'Today',
            };
        }

        if (timeframe === 'customDate') {
            const start = new Date(customYear, customMonth, customDay);
            const end = new Date(customYear, customMonth, customDay + 1);
            return {
                startIso: start.toISOString(),
                endIso: end.toISOString(),
                label: `${monthLabels[customMonth]} ${String(customDay).padStart(2, '0')}, ${customYear}`,
            };
        }

        return { startIso: null, endIso: null, label: 'All Time' };
    }, [customDay, customMonth, customYear]);

    const loadSalesReport = useCallback(async () => {
        if (!db) {
            setReportData({
                periodLabel: 'No Data',
                totalSales: 0,
                transactionCount: 0,
                totalItemsSold: 0,
                averageOrderValue: 0,
                topProducts: [],
                dailyBreakdown: [],
                recentSales: [],
            });
            return;
        }

        setLoading(true);
        try {
            const { startIso, endIso, label } = resolveTimeframeRange(selectedTimeframe);
            const hasBoundedRange = !!startIso && !!endIso;

            const summaryQuery = hasBoundedRange
                ? `SELECT COALESCE(SUM(total), 0) AS total_sales, COUNT(*) AS tx_count FROM sales WHERE timestamp >= ? AND timestamp < ?;`
                : `SELECT COALESCE(SUM(total), 0) AS total_sales, COUNT(*) AS tx_count FROM sales;`;
            const summaryParams = hasBoundedRange ? [startIso, endIso] : [];
            const summaryRow = await db.getFirstAsync(summaryQuery, summaryParams);

            const itemQuery = hasBoundedRange
                ? `SELECT COALESCE(SUM(si.quantity), 0) AS items_sold FROM sale_items si JOIN sales s ON s.id = si.sale_id WHERE s.timestamp >= ? AND s.timestamp < ?;`
                : `SELECT COALESCE(SUM(si.quantity), 0) AS items_sold FROM sale_items si JOIN sales s ON s.id = si.sale_id;`;
            const itemParams = hasBoundedRange ? [startIso, endIso] : [];
            const itemRow = await db.getFirstAsync(itemQuery, itemParams);

            const topProductsQuery = hasBoundedRange
                ? `
                    SELECT
                        COALESCE(p.name, 'Unknown Product') AS product_name,
                        COALESCE(SUM(si.quantity), 0) AS qty_sold,
                        COALESCE(SUM(si.quantity * si.price), 0) AS revenue,
                        COUNT(DISTINCT s.id) AS order_count
                    FROM sale_items si
                    JOIN sales s ON s.id = si.sale_id
                    LEFT JOIN products p ON p.id = si.product_id
                    WHERE s.timestamp >= ? AND s.timestamp < ?
                    GROUP BY COALESCE(p.name, 'Unknown Product')
                    ORDER BY revenue DESC
                    LIMIT 8;
                `
                : `
                    SELECT
                        COALESCE(p.name, 'Unknown Product') AS product_name,
                        COALESCE(SUM(si.quantity), 0) AS qty_sold,
                        COALESCE(SUM(si.quantity * si.price), 0) AS revenue,
                        COUNT(DISTINCT s.id) AS order_count
                    FROM sale_items si
                    JOIN sales s ON s.id = si.sale_id
                    LEFT JOIN products p ON p.id = si.product_id
                    GROUP BY COALESCE(p.name, 'Unknown Product')
                    ORDER BY revenue DESC
                    LIMIT 8;
                `;
            const topProducts = await db.getAllAsync(topProductsQuery, hasBoundedRange ? [startIso, endIso] : []);

            const dailyBreakdownQuery = hasBoundedRange
                ? `
                    SELECT
                        substr(s.timestamp, 1, 10) AS sales_day,
                        COALESCE(SUM(s.total), 0) AS day_total,
                        COUNT(*) AS tx_count
                    FROM sales s
                    WHERE s.timestamp >= ? AND s.timestamp < ?
                    GROUP BY substr(s.timestamp, 1, 10)
                    ORDER BY sales_day DESC
                    LIMIT 31;
                `
                : `
                    SELECT
                        substr(s.timestamp, 1, 10) AS sales_day,
                        COALESCE(SUM(s.total), 0) AS day_total,
                        COUNT(*) AS tx_count
                    FROM sales s
                    GROUP BY substr(s.timestamp, 1, 10)
                    ORDER BY sales_day DESC
                    LIMIT 31;
                `;
            const dailyBreakdown = await db.getAllAsync(dailyBreakdownQuery, hasBoundedRange ? [startIso, endIso] : []);

            const recentSalesQuery = hasBoundedRange
                ? `
                    SELECT
                        s.id,
                        s.timestamp,
                        s.total,
                        s.cashier,
                        s.note,
                        COUNT(si.id) AS line_items,
                        COALESCE(SUM(si.quantity), 0) AS units_sold
                    FROM sales s
                    LEFT JOIN sale_items si ON si.sale_id = s.id
                    WHERE s.timestamp >= ? AND s.timestamp < ?
                    GROUP BY s.id, s.timestamp, s.total, s.cashier, s.note
                    ORDER BY s.timestamp DESC
                    LIMIT 12;
                `
                : `
                    SELECT
                        s.id,
                        s.timestamp,
                        s.total,
                        s.cashier,
                        s.note,
                        COUNT(si.id) AS line_items,
                        COALESCE(SUM(si.quantity), 0) AS units_sold
                    FROM sales s
                    LEFT JOIN sale_items si ON si.sale_id = s.id
                    GROUP BY s.id, s.timestamp, s.total, s.cashier, s.note
                    ORDER BY s.timestamp DESC
                    LIMIT 12;
                `;
            const recentSales = await db.getAllAsync(recentSalesQuery, hasBoundedRange ? [startIso, endIso] : []);

            const totalSales = Number(summaryRow?.total_sales || 0);
            const transactionCount = Number(summaryRow?.tx_count || 0);
            const totalItemsSold = Number(itemRow?.items_sold || 0);
            const averageOrderValue = transactionCount > 0 ? totalSales / transactionCount : 0;

            setReportData({
                periodLabel: label,
                totalSales,
                transactionCount,
                totalItemsSold,
                averageOrderValue,
                topProducts: topProducts || [],
                dailyBreakdown: dailyBreakdown || [],
                recentSales: recentSales || [],
            });
        } catch (e) {
            console.error('Failed to load detailed sales report:', e);
            setReportData({
                periodLabel: 'Unavailable',
                totalSales: 0,
                transactionCount: 0,
                totalItemsSold: 0,
                averageOrderValue: 0,
                topProducts: [],
                dailyBreakdown: [],
                recentSales: [],
            });
        } finally {
            setLoading(false);
        }
    }, [db, resolveTimeframeRange, selectedTimeframe]);

    useEffect(() => {
        loadSalesReport();
    }, [loadSalesReport]);

    useEffect(() => {
        if (!db) return;
        const intervalId = setInterval(() => {
            loadSalesReport();
        }, REPORT_AUTO_REFRESH_MS);
        return () => clearInterval(intervalId);
    }, [db, loadSalesReport]);

    const metricCardsPerRow = screenWidth >= 860 ? 4 : screenWidth >= 560 ? 2 : 1;
    const metricCardWidth = metricCardsPerRow === 4 ? '24%' : metricCardsPerRow === 2 ? '48.5%' : '100%';

    return (
        <SafeAreaContextView style={[styles.fullScreen, { backgroundColor: LIGHT_OFF_WHITE }]}>
            <ScrollView contentContainerStyle={{ paddingBottom: 40 }} style={{ flex: 1 }}>
                <View style={[styles.screenHeader, styles.inventoryHeaderCard]}>
                    <View style={styles.screenHeaderRow}>
                        <View style={[styles.inventoryTitleWrap, { flex: 1 }]}>
                            <View style={[styles.inventoryTitleIconWrap, { backgroundColor: ACCENT_GREEN + '20' }]}>
                                <Ionicons name="bar-chart-outline" size={18} color={ACCENT_GREEN} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.screenTitle}>Sales Summary</Text>
                                <Text style={styles.screenSubtitle}>Track sales totals, products, and transaction trends</Text>
                            </View>
                        </View>
                    </View>
                </View>

                <View style={[styles.inventoryListBodyCard, { padding: 14, paddingBottom: 16 }]}> 
                <View style={{ marginBottom: 14 }}>
                    <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                        {[ 
                            { key: 'today', label: 'Today', icon: 'calendar-outline' },
                            { key: 'customDate', label: 'Custom Date', icon: 'calendar-number-outline' },
                            { key: 'alltime', label: 'All Time', icon: 'infinite-outline' },
                        ].map(opt => (
                        <TouchableOpacity
                            key={opt.key}
                            onPress={() => setSelectedTimeframe(opt.key)}
                            style={[
                                styles.smallPill,
                                {
                                    backgroundColor: selectedTimeframe === opt.key ? PRIMARY_BLUE : PURE_WHITE,
                                    borderWidth: 1.5,
                                    borderColor: selectedTimeframe === opt.key ? PRIMARY_BLUE : GRAY_300,
                                    paddingHorizontal: 16,
                                    paddingVertical: 10,
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                },
                            ]}
                            accessibilityRole="button"
                            accessibilityLabel={opt.label}
                            accessibilityState={{ selected: selectedTimeframe === opt.key }}
                        >
                            <Ionicons name={opt.icon} size={16} color={selectedTimeframe === opt.key ? PURE_WHITE : GRAY_500} style={{ marginRight: 6 }} />
                            <Text style={{ fontWeight: '700', color: selectedTimeframe === opt.key ? PURE_WHITE : DARK_BLUE }}>{opt.label}</Text>
                        </TouchableOpacity>
                        ))}
                    </View>
                </View>

                {selectedTimeframe === 'customDate' && (
                    <View style={{ backgroundColor: PURE_WHITE, borderRadius: 14, borderWidth: 1, borderColor: GRAY_200, padding: 14, marginBottom: 14 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                            <Text style={[styles.label, { marginTop: 0, marginBottom: 0 }]}>Pick Date</Text>
                            <TouchableOpacity
                                onPress={() => {
                                    setShowCustomCalendar(prev => !prev);
                                    setActiveDatePicker(prev => (prev ? prev : 'month'));
                                }}
                                style={[styles.smallPill, { paddingHorizontal: 12, paddingVertical: 8, borderColor: GRAY_300, backgroundColor: LIGHT_BLUE }]}
                                accessibilityRole="button"
                                accessibilityLabel={showCustomCalendar ? 'Hide date picker' : 'Show date picker'}
                            >
                                <Ionicons name={showCustomCalendar ? 'eye-off-outline' : 'eye-outline'} size={14} color={PRIMARY_BLUE} />
                                <Text style={{ marginLeft: 6, fontWeight: '700', color: PRIMARY_BLUE }}>{showCustomCalendar ? 'Hide' : 'Show'} Picker</Text>
                            </TouchableOpacity>
                        </View>

                        <Text style={[styles.helperText, { marginTop: 0, marginLeft: 0, marginBottom: showCustomCalendar ? 10 : 0, color: GRAY_500 }]}>
                            Selected: {monthLabels[customMonth]} {String(customDay).padStart(2, '0')}, {customYear}
                        </Text>

                        {showCustomCalendar ? (
                            <>
                                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                                    <TouchableOpacity
                                        onPress={() => setActiveDatePicker(prev => (prev === 'month' ? null : 'month'))}
                                        style={[styles.smallPill, { flex: 1, justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 10, borderColor: activeDatePicker === 'month' ? PRIMARY_BLUE : GRAY_300, backgroundColor: activeDatePicker === 'month' ? LIGHT_BLUE : PURE_WHITE }]}
                                        accessibilityRole="button"
                                        accessibilityLabel="Toggle month selector"
                                    >
                                        <Text style={{ fontWeight: '700', color: activeDatePicker === 'month' ? PRIMARY_BLUE : DARK_BLUE }}>Month: {monthLabels[customMonth]}</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        onPress={() => setActiveDatePicker(prev => (prev === 'day' ? null : 'day'))}
                                        style={[styles.smallPill, { flex: 1, justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 10, borderColor: activeDatePicker === 'day' ? PRIMARY_BLUE : GRAY_300, backgroundColor: activeDatePicker === 'day' ? LIGHT_BLUE : PURE_WHITE }]}
                                        accessibilityRole="button"
                                        accessibilityLabel="Toggle day selector"
                                    >
                                        <Text style={{ fontWeight: '700', color: activeDatePicker === 'day' ? PRIMARY_BLUE : DARK_BLUE }}>Day: {String(customDay).padStart(2, '0')}</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        onPress={() => setActiveDatePicker(prev => (prev === 'year' ? null : 'year'))}
                                        style={[styles.smallPill, { flex: 1, justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 10, borderColor: activeDatePicker === 'year' ? PRIMARY_BLUE : GRAY_300, backgroundColor: activeDatePicker === 'year' ? LIGHT_BLUE : PURE_WHITE }]}
                                        accessibilityRole="button"
                                        accessibilityLabel="Toggle year selector"
                                    >
                                        <Text style={{ fontWeight: '700', color: activeDatePicker === 'year' ? PRIMARY_BLUE : DARK_BLUE }}>Year: {customYear}</Text>
                                    </TouchableOpacity>
                                </View>

                                {activeDatePicker ? (
                                    <ScrollView
                                        horizontal
                                        showsHorizontalScrollIndicator={false}
                                        contentContainerStyle={{ gap: 8, paddingRight: 8, marginBottom: 8 }}
                                    >
                                        {activeDatePicker === 'month' && monthLabels.map((monthLabel, idx) => {
                                            const isSelected = idx === customMonth;
                                            return (
                                                <TouchableOpacity
                                                    key={`month-${monthLabel}`}
                                                    onPress={() => setCustomMonth(idx)}
                                                    style={[styles.smallPill, { paddingHorizontal: 14, paddingVertical: 10, borderColor: isSelected ? PRIMARY_BLUE : GRAY_300, backgroundColor: isSelected ? LIGHT_BLUE : PURE_WHITE }]}
                                                    accessibilityRole="button"
                                                    accessibilityLabel={`Select month ${monthLabel}`}
                                                    accessibilityState={{ selected: isSelected }}
                                                >
                                                    <Text style={{ fontWeight: '700', color: isSelected ? PRIMARY_BLUE : DARK_BLUE }}>{monthLabel}</Text>
                                                </TouchableOpacity>
                                            );
                                        })}

                                        {activeDatePicker === 'day' && Array.from({ length: daysInCurrentMonth }, (_, i) => i + 1).map((dayValue) => {
                                            const isSelected = dayValue === customDay;
                                            return (
                                                <TouchableOpacity
                                                    key={`day-${dayValue}`}
                                                    onPress={() => setCustomDay(dayValue)}
                                                    style={[styles.smallPill, { minWidth: 46, justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 10, borderColor: isSelected ? PRIMARY_BLUE : GRAY_300, backgroundColor: isSelected ? LIGHT_BLUE : PURE_WHITE }]}
                                                    accessibilityRole="button"
                                                    accessibilityLabel={`Select day ${dayValue}`}
                                                    accessibilityState={{ selected: isSelected }}
                                                >
                                                    <Text style={{ fontWeight: '700', color: isSelected ? PRIMARY_BLUE : DARK_BLUE }}>{String(dayValue).padStart(2, '0')}</Text>
                                                </TouchableOpacity>
                                            );
                                        })}

                                        {activeDatePicker === 'year' && yearOptions.map((yearValue) => {
                                            const isSelected = yearValue === customYear;
                                            return (
                                                <TouchableOpacity
                                                    key={`year-${yearValue}`}
                                                    onPress={() => setCustomYear(yearValue)}
                                                    style={[styles.smallPill, { paddingHorizontal: 14, paddingVertical: 10, borderColor: isSelected ? PRIMARY_BLUE : GRAY_300, backgroundColor: isSelected ? LIGHT_BLUE : PURE_WHITE }]}
                                                    accessibilityRole="button"
                                                    accessibilityLabel={`Select year ${yearValue}`}
                                                    accessibilityState={{ selected: isSelected }}
                                                >
                                                    <Text style={{ fontWeight: '700', color: isSelected ? PRIMARY_BLUE : DARK_BLUE }}>{yearValue}</Text>
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </ScrollView>
                                ) : null}

                                <TouchableOpacity
                                    onPress={() => {
                                        const now = new Date();
                                        setCustomDay(now.getDate());
                                        setCustomMonth(now.getMonth());
                                        setCustomYear(now.getFullYear());
                                    }}
                                    style={{ marginTop: 12, backgroundColor: LIGHT_BLUE, borderRadius: 10, borderWidth: 1, borderColor: GRAY_300, paddingVertical: 10, alignItems: 'center' }}
                                >
                                    <Text style={{ fontWeight: '700', color: PRIMARY_BLUE }}>Use Today</Text>
                                </TouchableOpacity>
                            </>
                        ) : null}
                    </View>
                )}

                {loading ? (
                    <View style={{ backgroundColor: LIGHT_BLUE, borderRadius: 16, padding: 32, alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}>
                        <Text style={[styles.helperText, { color: GRAY_400 }]}>Loading...</Text>
                    </View>
                ) : (
                    <View style={{ backgroundColor: LIGHT_BLUE, borderRadius: 16, padding: 28, marginBottom: 14, alignItems: 'center', shadowColor: PRIMARY_BLUE, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 8, elevation: 3 }}>
                        <Text style={[styles.helperText, { color: GRAY_500, marginBottom: 8 }]}>Total Sales</Text>
                        <Text style={{ color: GRAY_500, fontWeight: '700', marginBottom: 10 }}>{reportData.periodLabel}</Text>
                        <Text style={{ fontSize: 44, fontWeight: '900', color: PRIMARY_BLUE, marginBottom: 8 }}>
                            {formatPrice(reportData.totalSales || 0)}
                        </Text>
                    </View>
                )}

                <View style={{ marginBottom: 14 }}>
                    <Text style={[styles.label, { marginBottom: 12 }]}>Detailed Metrics</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 }}>
                        <View style={{ width: metricCardWidth, backgroundColor: PURE_WHITE, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: GRAY_200 }}>
                            <Text style={[styles.helperText, { marginTop: 0, color: GRAY_500 }]}>Transactions</Text>
                            <Text style={{ fontSize: 24, fontWeight: '900', color: DARK_BLUE }}>{reportData.transactionCount || 0}</Text>
                        </View>

                        <View style={{ width: metricCardWidth, backgroundColor: PURE_WHITE, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: GRAY_200 }}>
                            <Text style={[styles.helperText, { marginTop: 0, color: GRAY_500 }]}>Items Sold</Text>
                            <Text style={{ fontSize: 24, fontWeight: '900', color: DARK_BLUE }}>{reportData.totalItemsSold || 0}</Text>
                        </View>

                        <View style={{ width: metricCardWidth, backgroundColor: PURE_WHITE, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: GRAY_200 }}>
                            <Text style={[styles.helperText, { marginTop: 0, color: GRAY_500 }]}>Avg / Order</Text>
                            <Text style={{ fontSize: 24, fontWeight: '900', color: DARK_BLUE }}>{formatPrice(reportData.averageOrderValue || 0)}</Text>
                        </View>

                        <View style={{ width: metricCardWidth, backgroundColor: PURE_WHITE, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: GRAY_200 }}>
                            <Text style={[styles.helperText, { marginTop: 0, color: GRAY_500 }]}>Top Product Revenue</Text>
                            <Text style={{ fontSize: 24, fontWeight: '900', color: DARK_BLUE }}>
                                {formatPrice(Number(reportData.topProducts?.[0]?.revenue || 0))}
                            </Text>
                        </View>
                    </View>
                </View>

                <View style={{ marginBottom: 14 }}>
                    <Text style={[styles.label, { marginBottom: 12 }]}>Top Products</Text>
                    <View style={{ backgroundColor: PURE_WHITE, borderRadius: 12, borderWidth: 1, borderColor: GRAY_200, overflow: 'hidden' }}>
                        {(reportData.topProducts || []).length === 0 ? (
                            <View style={{ padding: 16 }}>
                                <Text style={[styles.helperText, { marginTop: 0 }]}>No product sales found for this period.</Text>
                            </View>
                        ) : (
                            reportData.topProducts.map((p, idx) => (
                                <View
                                    key={`${p.product_name}-${idx}`}
                                    style={{
                                        paddingHorizontal: 14,
                                        paddingVertical: 12,
                                        borderBottomWidth: idx === reportData.topProducts.length - 1 ? 0 : 1,
                                        borderBottomColor: GRAY_200,
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                    }}
                                >
                                    <View style={{ flex: 1, paddingRight: 8 }}>
                                        <Text style={{ fontWeight: '800', color: DARK_BLUE }}>{idx + 1}. {p.product_name}</Text>
                                        <Text style={[styles.helperText, { marginTop: 2, marginLeft: 0 }]}>{Number(p.qty_sold || 0)} units • {Number(p.order_count || 0)} orders</Text>
                                    </View>
                                    <Text style={{ fontWeight: '800', color: ACCENT_GREEN }}>{formatPrice(Number(p.revenue || 0))}</Text>
                                </View>
                            ))
                        )}
                    </View>
                </View>

                <View style={{ marginBottom: 14 }}>
                    <Text style={[styles.label, { marginBottom: 12 }]}>Daily Breakdown</Text>
                    <View style={{ backgroundColor: PURE_WHITE, borderRadius: 12, borderWidth: 1, borderColor: GRAY_200, overflow: 'hidden' }}>
                        {(reportData.dailyBreakdown || []).length === 0 ? (
                            <View style={{ padding: 16 }}>
                                <Text style={[styles.helperText, { marginTop: 0 }]}>No daily sales data for this period.</Text>
                            </View>
                        ) : (
                            reportData.dailyBreakdown.map((d, idx) => (
                                <View
                                    key={`${d.sales_day}-${idx}`}
                                    style={{
                                        paddingHorizontal: 14,
                                        paddingVertical: 12,
                                        borderBottomWidth: idx === reportData.dailyBreakdown.length - 1 ? 0 : 1,
                                        borderBottomColor: GRAY_200,
                                        flexDirection: 'row',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                    }}
                                >
                                    <View>
                                        <Text style={{ fontWeight: '700', color: DARK_BLUE }}>{d.sales_day}</Text>
                                        <Text style={[styles.helperText, { marginTop: 2, marginLeft: 0 }]}>{Number(d.tx_count || 0)} orders</Text>
                                    </View>
                                    <Text style={{ fontWeight: '800', color: PRIMARY_BLUE }}>{formatPrice(Number(d.day_total || 0))}</Text>
                                </View>
                            ))
                        )}
                    </View>
                </View>

                <View style={{ marginBottom: 14 }}>
                    <Text style={[styles.label, { marginBottom: 12 }]}>Recent Transactions in Period</Text>
                    <View style={{ backgroundColor: PURE_WHITE, borderRadius: 12, borderWidth: 1, borderColor: GRAY_200, overflow: 'hidden' }}>
                        {(reportData.recentSales || []).length === 0 ? (
                            <View style={{ padding: 16 }}>
                                <Text style={[styles.helperText, { marginTop: 0 }]}>No transactions found for this period.</Text>
                            </View>
                        ) : (
                            reportData.recentSales.map((s, idx) => (
                                <View
                                    key={`${s.id}-${idx}`}
                                    style={{
                                        paddingHorizontal: 14,
                                        paddingVertical: 12,
                                        borderBottomWidth: idx === reportData.recentSales.length - 1 ? 0 : 1,
                                        borderBottomColor: GRAY_200,
                                    }}
                                >
                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <Text style={{ fontWeight: '800', color: DARK_BLUE }}>Sale #{String(s.id).slice(0, 8)}</Text>
                                        <Text style={{ fontWeight: '900', color: ACCENT_GREEN }}>{formatPrice(Number(s.total || 0))}</Text>
                                    </View>
                                    <Text style={[styles.helperText, { marginTop: 4, marginLeft: 0 }]}>Time: {s.timestamp ? new Date(s.timestamp).toLocaleString() : '—'}</Text>
                                    <Text style={[styles.helperText, { marginTop: 2, marginLeft: 0 }]}>Cashier: {s.cashier || '—'} • {Number(s.units_sold || 0)} units • {Number(s.line_items || 0)} lines</Text>
                                    {s.note ? <Text style={[styles.helperText, { marginTop: 2, marginLeft: 0 }]}>Note: {s.note}</Text> : null}
                                </View>
                            ))
                        )}
                    </View>
                </View>

                <TouchableOpacity
                    style={{ paddingHorizontal: 14, paddingVertical: 12, backgroundColor: PRIMARY_BLUE, borderRadius: 10, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8 }}
                    onPress={loadSalesReport}
                    disabled={loading}
                    accessibilityRole="button"
                    accessibilityLabel="Refresh sales report"
                    accessibilityHint="Reload metrics and sales details for the selected period"
                >
                    <Ionicons name="refresh-outline" size={18} color={PURE_WHITE} />
                    <Text style={{ color: PURE_WHITE, fontWeight: '700' }}>Refresh Report</Text>
                </TouchableOpacity>
                </View>
            </ScrollView>
        </SafeAreaContextView>
    );
};

// New: Dedicated Search screen with category filters
const SearchScreen = ({ products, setScreen, onEdit, onDelete, onClearExpiration, onSell, onOpenDetails, activeConfig, initialFocus = false, initialQuery = '' }) => {
    const [searchQuery, setSearchQuery] = useState(initialQuery || '');
    const [selectedCategory, setSelectedCategory] = useState('ALL');
    const [showCategoryFilters, setShowCategoryFilters] = useState(false);

    // Derive categories from products and count them
    const categories = useMemo(() => {
        const s = new Set();
        (products || []).forEach(p => { if (p.category && String(p.category).trim() !== '') s.add(p.category.trim()); });
        return Array.from(s).sort();
    }, [products]);

    const categoryCounts = useMemo(() => {
        const map = {};
        (products || []).forEach(p => {
            const k = (p.category || 'Uncategorized').trim() || 'Uncategorized';
            map[k] = (map[k] || 0) + 1;
        });
        // ensure ALL reflects total
        map['ALL'] = (products || []).length;
        return map;
    }, [products]);

    const filtered = useMemo(() => {
        const q = String(searchQuery || '').trim().toLowerCase();

        // If user has not entered a query and no category is selected, don't show all inventory — keep empty state
        if (!q && (!selectedCategory || selectedCategory === 'ALL')) return [];

        // If category selected but no query, show category items
        return (products || []).filter(p => {
            if (selectedCategory && selectedCategory !== 'ALL') {
                if ((p.category || '') !== selectedCategory) return false;
            }
            if (!q) return true; // user entered no query but filtered by category
            return (p.name || '').toLowerCase().includes(q) || (p.sku || '').toLowerCase().includes(q);
        });
    }, [products, searchQuery, selectedCategory]);

    // Announce result count to accessibility services when search parameters change
    useEffect(() => {
        // Only announce when a query is present or the category filter is not 'ALL'
        if (!AccessibilityInfo || (!searchQuery.trim() && (!selectedCategory || selectedCategory === 'ALL'))) return;
        const count = filtered.length;
        const msg = count === 0 ? 'No results found' : `${count} result${count === 1 ? '' : 's'} found`;
        // Small delay ensures screen has updated
        setTimeout(() => {
            try { AccessibilityInfo.announceForAccessibility(msg); } catch (e) { /* ignore */ }
        }, 200);
    }, [filtered, searchQuery, selectedCategory]);

    // If opened with initialFocus instruction, focus the input and clear the flag so it won't refocus repeatedly
    const searchScreenRef = useRef(null);
    useEffect(() => {
        if (initialFocus) {
            try { searchScreenRef.current?.focus(); } catch (e) {}
            // Reset the selectedProduct payload we used as a temporary signal
            setScreen('search', null);
        }
    }, [initialFocus, setScreen]);

    // If an initialQuery was provided via navigation payload, set it into the input
    useEffect(() => {
        if (initialQuery && initialQuery.length > 0) setSearchQuery(initialQuery);
    }, [initialQuery]);

    return (
        <SafeAreaContextView style={styles.fullScreen} edges={['bottom']}>
            <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={styles.inventoryListPageContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
            >
                <View style={[styles.screenHeader, styles.inventoryHeaderCard]}>
                    <View style={styles.screenHeaderRow}>
                        <View style={[styles.inventoryTitleWrap, { flex: 1 }]}>
                            <View style={styles.inventoryTitleIconWrap}>
                                <Ionicons name="search-outline" size={18} color={PRIMARY_BLUE} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.screenTitle}>Search Products</Text>
                                <Text style={styles.screenSubtitle}>Search by name and filter by category</Text>
                            </View>
                        </View>
                    </View>

                    <View style={[styles.searchBarContainer, { marginTop: 12, marginBottom: 12 }]}>
                        <TouchableWithoutFeedback onPress={() => searchScreenRef.current?.focus()}>
                            <View style={styles.searchInputContainer}>
                                <View style={styles.searchIconContainer}>
                                    <Ionicons name="search-outline" size={20} color={GRAY_400} />
                                </View>
                                <TextInput
                                    ref={searchScreenRef}
                                    style={styles.searchInput}
                                    placeholder="Search products by name"
                                    placeholderTextColor={GRAY_400}
                                    value={searchQuery}
                                    onChangeText={setSearchQuery}
                                    autoCapitalize='none'
                                    autoCorrect={false}
                                    accessibilityRole="search"
                                    returnKeyType="search"
                                    onSubmitEditing={() => { Keyboard.dismiss(); }}
                                    accessibilityLabel="Search products"
                                    accessibilityHint="Type product name to find matching items"
                                />
                                {String(searchQuery || '').trim() ? (
                                    <TouchableOpacity activeOpacity={0.7} onPress={() => setSearchQuery('')} style={styles.clearButton} accessibilityRole="button" accessibilityLabel="Clear search" accessibilityHint="Clears the search field">
                                        <Ionicons name="close-circle" size={18} color={GRAY_400} />
                                    </TouchableOpacity>
                                ) : null}
                            </View>
                        </TouchableWithoutFeedback>
                    </View>

                    <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() => setShowCategoryFilters(prev => !prev)}
                        style={[styles.searchCollapsed, { marginBottom: 8, justifyContent: 'space-between' }]}
                        accessibilityRole="button"
                        accessibilityLabel={showCategoryFilters ? 'Hide category filters' : 'Show category filters'}
                    >
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <Ionicons name="pricetag-outline" size={16} color={GRAY_500} style={{ marginRight: 8 }} />
                            <Text style={{ color: GRAY_500, fontWeight: '700' }}>{showCategoryFilters ? 'Hide Categories' : 'Show Categories'}</Text>
                        </View>
                        <Ionicons name={showCategoryFilters ? 'chevron-up' : 'chevron-down'} size={18} color={GRAY_500} />
                    </TouchableOpacity>

                    {showCategoryFilters ? (
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 8 }}>
                            <TouchableOpacity activeOpacity={0.7} onPress={() => setSelectedCategory('ALL')} accessibilityRole="button" accessibilityLabel={`Category All${selectedCategory === 'ALL' ? ', selected' : ''}`} accessibilityHint="Show products from all categories" style={[styles.chip, selectedCategory === 'ALL' && styles.chipActive]} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                    <Ionicons name="apps-outline" size={14} color={selectedCategory === 'ALL' ? PURE_WHITE : GRAY_400} />
                                    <Text style={[styles.chipText, selectedCategory === 'ALL' && styles.chipTextActive]}>All</Text>
                                </View>
                            </TouchableOpacity>
                            {categories.map(cat => (
                                <TouchableOpacity
                                    activeOpacity={0.7}
                                    key={cat}
                                    onPress={() => setSelectedCategory(selectedCategory === cat ? 'ALL' : cat)}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Category ${cat}${selectedCategory === cat ? ', selected' : ''}`}
                                    accessibilityHint={`Filter products to category ${cat}`}
                                    style={[styles.chip, selectedCategory === cat && styles.chipActive]}
                                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                >
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                        <Ionicons name="pricetag-outline" size={14} color={selectedCategory === cat ? PURE_WHITE : GRAY_400} />
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                            <Text style={[styles.chipText, selectedCategory === cat && styles.chipTextActive]}>{cat}</Text>
                                            <View style={[{ minWidth: 26, height: 20, borderRadius: 10, backgroundColor: selectedCategory === cat ? 'rgba(255,255,255,0.12)' : '#F3F4F6', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 }]}> 
                                                <Text style={{ fontSize: 12, color: selectedCategory === cat ? PURE_WHITE : GRAY_400, fontWeight: '800' }}>{categoryCounts[cat] ?? 0}</Text>
                                            </View>
                                        </View>
                                    </View>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>
                    ) : null}

                    {(String(searchQuery || '').trim() || (selectedCategory && selectedCategory !== 'ALL')) ? (
                        <TouchableOpacity activeOpacity={0.7} onPress={() => { setSearchQuery(''); setSelectedCategory('ALL'); }} accessibilityRole="button" accessibilityLabel="Clear filters" accessibilityHint="Clear search text and category filters" style={[styles.clearFiltersButton, { marginLeft: 0, marginTop: 6, alignSelf: 'flex-start' }]}>
                            <Text style={{ color: PRIMARY_BLUE, fontWeight: '800' }}>Clear filters</Text>
                        </TouchableOpacity>
                    ) : null}
                </View>

                <View style={styles.inventoryListBodyCard}>
                    <View style={styles.listSectionHeaderInline}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                            <View>
                                <Text style={styles.listTitle}>Results</Text>
                                <Text style={styles.listSubtitle}>Showing {filtered.length} result{filtered.length !== 1 ? 's' : ''}</Text>
                            </View>
                            <View style={styles.inventoryActiveFilterPill}>
                                <Ionicons name="funnel-outline" size={13} color={PRIMARY_BLUE} />
                                <Text style={styles.inventoryActiveFilterText}>{selectedCategory === 'ALL' ? 'All Categories' : selectedCategory}</Text>
                            </View>
                        </View>
                    </View>

                    <View style={styles.listContentContainer}>
                        {filtered.length === 0 && !String(searchQuery || '').trim() && (!selectedCategory || selectedCategory === 'ALL') ? (
                            <View style={styles.emptyStateContainer}>
                                <Ionicons name="search-circle-outline" size={72} color="#EEE" />
                                <Text style={styles.emptyStateText}>Start your search</Text>
                                <Text style={styles.emptyStateSubText}>Type a product name above, or pick a category to begin.</Text>
                            </View>
                        ) : null}

                        {filtered.map(p => (
                            <ProductCard key={p.id} product={p} onEdit={() => onEdit && onEdit(p)} onDelete={onDelete} onClearExpiration={(id) => onClearExpiration && onClearExpiration(id)} onSell={() => onSell && onSell(p)} onPress={() => onOpenDetails ? onOpenDetails(p) : setScreen('productDetails', p)} />
                        ))}

                        {filtered.length === 0 && String(searchQuery || '').trim() ? (
                            <View style={styles.noResultsContainer}>
                                <Ionicons name="search-outline" size={40} color="#CCC" />
                                <Text style={styles.noResultsText}>No matching products</Text>
                                <Text style={styles.noResultsSubText}>Try a different term or clear filters.</Text>
                                <TouchableOpacity style={[styles.searchButtonImproved, { marginTop: 12 }]} onPress={() => { setSearchQuery(''); setSelectedCategory('ALL'); try { searchScreenRef.current?.focus(); } catch (e){} }}>
                                    <Text style={styles.searchButtonText}>Clear Search</Text>
                                </TouchableOpacity>
                            </View>
                        ) : null}
                    </View>
                </View>
            </ScrollView>
        </SafeAreaContextView>
    );
};


const AddEditForm = ({ product, handleSave, handleCancel, handleDelete, handleStockTransaction, handleUndoStock, getLastStockChange, handleUndoEdit, getLastEdit, onOpenReceipt, currentUser, setScreen, setPendingInventoryFilter }) => {
    // ... (AddEditForm content) - extended with inline stock ops and undo edit
    const isEdit = !!product;
    const [name, setName] = useState(product && product.name != null ? String(product.name) : '');
    const [sku, setSku] = useState(product && product.sku != null ? String(product.sku) : '');
    const [price, setPrice] = useState(product && product.price != null ? String(product.price) : '');
    const [quantity, setQuantity] = useState(product && product.quantity != null ? String(product.quantity) : '');
    const initialCategory = product && product.category != null ? String(product.category) : DEFAULT_CATEGORY;
    const [category, setCategory] = useState(
        DEFAULT_STORE_CATEGORIES.includes(initialCategory) ? initialCategory : DEFAULT_CATEGORY
    );
    const [customCategory, setCustomCategory] = useState(
        DEFAULT_STORE_CATEGORIES.includes(initialCategory) ? '' : initialCategory
    );
    const [showCategoryPicker, setShowCategoryPicker] = useState(false);
    const [showExpiryPicker, setShowExpiryPicker] = useState(false);
    const [expirationDate, setExpirationDate] = useState(product ? (product.expiration_date || null) : null);
    const [expiryInput, setExpiryInput] = useState(
        product?.expiration_date ? String(product.expiration_date).slice(0, 10) : ''
    );
    
    const handleFormSave = useCallback(() => {
        // Validation checks (coerce to string before trimming to avoid null.trim errors)
        const trimmedName = String(name || '').trim();
        const trimmedPrice = String(price || '').trim();
        const trimmedQuantity = String(quantity || '').trim();

        if (!trimmedName || !trimmedPrice || !trimmedQuantity) {
            Alert.alert("Missing Fields", "Please fill in all required fields (Name, Price, and Quantity).");
            return;

   
        }

        const priceNum = parseFloat(trimmedPrice);
        const quantityNum = parseInt(trimmedQuantity, 10);

        if (isNaN(priceNum) || priceNum <= 0 || isNaN(quantityNum) || quantityNum < 0) {
            Alert.alert("Invalid Input", "Price must be positive, and Quantity must be a valid non-negative number.");
            return;

        }


        
        // Prepare data object
        const normalizedCategory = String(customCategory || category || '').trim() || DEFAULT_CATEGORY;
        const data = {
            name: trimmedName,
            sku: String(sku || '').trim(),
            price: priceNum,
            quantity: quantityNum,
            category: normalizedCategory,
            // expiration_date is passed through when set; otherwise null
            expiration_date: expirationDate || null,
        };
        if
        (isEdit) {
            data.id = product.id;
        }

        handleSave(data);
    }, [name, sku, price, quantity, category, customCategory, expirationDate, isEdit, product, handleSave]);

    const toDateOnly = useCallback((value) => {
        const d = new Date(value);
        if (Number.isNaN(d.getTime())) return '';
        const yyyy = String(d.getFullYear());
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        return `${yyyy}-${mm}-${dd}`;
    }, []);

    const setExpiryFromDays = useCallback((days) => {
        const base = new Date();
        base.setHours(12, 0, 0, 0);
        base.setDate(base.getDate() + days);
        const dateOnly = toDateOnly(base);
        setExpirationDate(dateOnly);
        setExpiryInput(dateOnly);
    }, [toDateOnly]);

    const setAsExpiredDate = useCallback(() => {
        const base = new Date();
        base.setHours(12, 0, 0, 0);
        base.setDate(base.getDate() - 1);
        const dateOnly = toDateOnly(base);
        setExpirationDate(dateOnly);
        setExpiryInput(dateOnly);
    }, [toDateOnly]);

    const clearExpiryDate = useCallback(() => {
        setExpirationDate(null);
        setExpiryInput('');
    }, []);

    const parsedQty = Number.parseInt(String(quantity || '0'), 10) || 0;
    const parsedPrice = Number.parseFloat(String(price || '0')) || 0;
    const draftValue = Math.max(0, parsedQty * parsedPrice);
    const expiryDaysLeft = expirationDate ? computeDaysLeft(expirationDate) : null;
    const expiryStatusText = expiryDaysLeft == null
        ? 'No expiry set'
        : expiryDaysLeft < 0
            ? `Expired ${Math.abs(expiryDaysLeft)} day${Math.abs(expiryDaysLeft) === 1 ? '' : 's'} ago`
            : expiryDaysLeft === 0
                ? 'Expires today'
                : `${expiryDaysLeft} day${expiryDaysLeft === 1 ? '' : 's'} left`;
    const formatMoneyPreview = useCallback((val) => {
        const safe = Number(val || 0);
        if (!Number.isFinite(safe)) return '0.00';
        try {
            return safe.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        } catch (e) {
            return safe.toFixed(2);
        }
    }, []);

    const applyExpiryInput = useCallback(() => {
        const raw = String(expiryInput || '').trim();
        const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (!m) {
            Alert.alert('Invalid date', 'Use YYYY-MM-DD format (example: 2026-12-31).');
            return;
        }
        const y = Number(m[1]);
        const mon = Number(m[2]);
        const d = Number(m[3]);
        const parsed = new Date(y, mon - 1, d, 12, 0, 0, 0);
        if (
            Number.isNaN(parsed.getTime()) ||
            parsed.getFullYear() !== y ||
            parsed.getMonth() !== mon - 1 ||
            parsed.getDate() !== d
        ) {
            Alert.alert('Invalid date', 'Please enter a real calendar date.');
            return;
        }
        setExpirationDate(raw);
        setExpiryInput(raw);
    }, [expiryInput]);
    // --- Delete Confirmation Logic ---
    const confirmDelete = useCallback(() => {
        if (!product || !handleDelete) return;

        Alert.alert(
            "Confirm Deletion",
            `Are you sure you want to permanently delete product: ${product.name} (ID: ${product.id})? This action cannot be undone.`,
            [

             
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete",
                    onPress: () => handleDelete(product.id, product.name),

                    style: "destructive"

               }
            ]
  
        );
    }, [product, handleDelete]);
    
    // --- Inline Stock Operations component (scoped inside AddEditForm) ---
    const StockOpsInline = ({ product, onExecute, onUndo, getLastChange, onOpenReceipt, onMarkDamaged }) => {
        // Default to no selection for inline operations — user must explicitly choose a type by tapping
        const [type, setType] = useState(null);
        const [qty, setQty] = useState('');
        const [notes, setNotes] = useState('');

        useEffect(() => {
            if (type === 'ADJUSTMENT_COUNT' && product) {
                setQty(product.quantity.toString());
            }
        }, [type, product]);

        // Removed: Transaction type system (SALE, DAMAGED, ADJUSTMENT_MANUAL, ADJUSTMENT_COUNT)
        // Now using simplified inventory management
        const handleExecute = () => {
            if (!qty || parseInt(qty, 10) <= 0) {
                Alert.alert('Invalid Quantity', 'Enter a positive whole number.');
                return;
            }
            onExecute('RECEIPT', parseInt(qty, 10), false, notes || '');
            setQty(''); 
            setNotes('');
        };

        const last = getLastChange && getLastChange();

        return (
            <View>
                <TouchableOpacity 
                    style={[{ 
                        flex: 1, 
                        borderRadius: 10, 
                        paddingVertical: 11, 
                        paddingHorizontal: 14, 
                        borderWidth: 1.5,
                        borderColor: WARNING_ORANGE, 
                        backgroundColor: PURE_WHITE,
                        alignItems: 'center', 
                        justifyContent: 'center', 
                        flexDirection: 'row',
                        marginTop: 12,
                        minHeight: 44
                    }]} 
                    onPress={() => {
                        Alert.alert('Confirm Undo', 'Are you sure you want to undo the last stock change for this product?', [
                            { text: 'Cancel', style: 'cancel' },
                            { text: 'Undo', style: 'default', onPress: onUndo }
                        ]);
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    accessibilityRole="button"
                    activeOpacity={0.7}
                >
                    <Ionicons name="arrow-undo" size={16} color={WARNING_ORANGE} />
                    <Text style={{ color: WARNING_ORANGE, fontWeight: '700', marginLeft: 8, fontSize: 13 }}>Undo Last Change</Text>
                </TouchableOpacity>

                {/* Small gap then quick Mark Damaged action (black themed) */}
                <View style={{ height: 8 }} />

                <TouchableOpacity
                    style={[styles.markDamagedButton]}
                    onPress={() => {
                        try {
                            if (typeof onMarkDamaged === 'function') {
                                onMarkDamaged(product);
                                return;
                            }
                        } catch (e) {
                            console.warn('onMarkDamaged handler failed:', e);
                        }
                        // Fallback: show a quick alert to guide user
                        Alert.alert('Mark Damaged', 'Open the Edit Product screen and use "Mark as Damaged" to record damaged units.');
                    }}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                >
                    <Ionicons name="alert-circle" size={14} color={PURE_WHITE} />
                    <Text style={styles.markDamagedButtonText}>Mark Damaged</Text>
                </TouchableOpacity>
            </View>
        );
    };

    return (
        <KeyboardAvoidingView
            style={[styles.fullScreen, styles.addEditScreenShell]}
            behavior="height"
        >
            <ScrollView contentContainerStyle={[styles.formContentContainer, styles.addEditScrollContent]} keyboardShouldPersistTaps="handled">
                {/* Header */}
                <View style={styles.addEditHeroCard}>
                    <View style={styles.addEditHeroTopRow}>
                        <View style={styles.addEditHeroIconWrap}>
                            <Ionicons name={isEdit ? 'create-outline' : 'add-circle-outline'} size={28} color={PURE_WHITE} />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.addEditHeroTitle}>{isEdit ? 'Edit Product' : 'Add New Product'}</Text>
                            <Text style={styles.addEditHeroSubtitle}>{isEdit ? `ID: ${product.id}` : 'Fill in all required details'}</Text>
                        </View>
                        <View style={styles.addEditModePill}>
                            <Text style={styles.addEditModePillText}>{isEdit ? 'LIVE EDIT' : 'CREATE'}</Text>
                        </View>
                    </View>

                    <View style={styles.addEditHeroStatsRow}>
                        <View style={styles.addEditHeroStatPill}>
                            <Text style={styles.addEditHeroStatLabel}>Stock</Text>
                            <Text style={styles.addEditHeroStatValue}>{parsedQty}</Text>
                        </View>
                        <View style={styles.addEditHeroStatPill}>
                            <Text style={styles.addEditHeroStatLabel}>Unit Price</Text>
                            <Text style={styles.addEditHeroStatValue}>{CURRENCY_SYMBOL}{formatMoneyPreview(parsedPrice)}</Text>
                        </View>
                        <View style={styles.addEditHeroStatPill}>
                            <Text style={styles.addEditHeroStatLabel}>Draft Value</Text>
                            <Text style={styles.addEditHeroStatValue}>{CURRENCY_SYMBOL}{formatMoneyPreview(draftValue)}</Text>
                        </View>
                    </View>
                </View>

                {/* Basic Information Card */}
                <View style={styles.addEditSectionCard}>
                    <View style={styles.addEditSectionHeaderRow}>
                        <View style={[styles.addEditSectionIconWrap, { backgroundColor: LIGHT_BLUE }]}>
                            <Ionicons name="information-circle-outline" size={20} color={PRIMARY_BLUE} />
                        </View>
                        <Text style={styles.addEditSectionTitle}>Basic Information</Text>
                    </View>
                    
                    {/* Compact two-column Basic Info */}
                    <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
                        <View style={{ flex: 1, minWidth: 200 }}>
                            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginBottom: 8 }}>
                                <Ionicons name="cube-outline" size={16} color={PRIMARY_BLUE} />
                                <Text style={[styles.label, { marginTop: 0, marginBottom: 8 }]}>Product Name</Text>
                            </View>
                            <TextInput
                                style={[styles.inputForm, { borderWidth: 1, borderColor: GRAY_200, borderRadius: 8 }]}
                                placeholder="e.g., Premium Coffee Beans"
                                value={name}
                                onChangeText={setName}
                                placeholderTextColor={GRAY_400}
                            />

                            {isEdit && (
                                <>
                                    <View style={{ height: 12 }} />

                                    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginBottom: 8 }}>
                                        <Ionicons name="barcode-outline" size={16} color={SECONDARY_BLUE} />
                                        <Text style={[styles.label, { marginTop: 0, marginBottom: 8 }]}>Barcode</Text>
                                        <Text style={{ fontSize: 11, color: GRAY_500 }}>(Optional)</Text>
                                    </View>
                                    <TextInput
                                        style={[styles.inputForm, { borderWidth: 1, borderColor: GRAY_200, borderRadius: 8 }]}
                                        placeholder="e.g., CFB-101-L"
                                        value={sku}
                                        onChangeText={setSku}
                                        autoCapitalize="characters"
                                        placeholderTextColor={GRAY_400}
                                    />
                                </>
                            )}
                        </View>

                        <View style={{ width: 12 }} />

                        <View style={{ flex: 1, minWidth: 160 }}>
                            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginBottom: 8 }}>
                                <Ionicons name="pricetag-outline" size={16} color={ACCENT_GREEN} />
                                    <Text style={[styles.label, { marginTop: 0, marginBottom: 8 }]}>Unit Price ({CURRENCY_SYMBOL})</Text>
                            </View>
                            <TextInput
                                style={[styles.inputForm, { borderWidth: 1, borderColor: GRAY_200, borderRadius: 8 }]}
                                placeholder="0.00"
                                value={price}
                                onChangeText={(text) => setPrice(text.replace(/[^0-9.]/g, ''))}
                                keyboardType="numeric"
                                placeholderTextColor={GRAY_400}
                            />
                            <Text style={[styles.helperText, { marginTop: 6 }]}>e.g., 199.50 — include cents if necessary</Text>

                                <View style={{ height: 10 }} />
                                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginBottom: 8, justifyContent: 'space-between' }}>
                                    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                                        <Ionicons name="pricetag" size={16} color={SECONDARY_BLUE} />
                                        <Text style={[styles.label, { marginTop: 0, marginBottom: 8 }]}>Category</Text>
                                    </View>
                                    <TouchableOpacity
                                        onPress={() => setShowCategoryPicker(prev => !prev)}
                                        style={[styles.smallPill, { paddingVertical: 4, paddingHorizontal: 8 }]}
                                    >
                                        <Text style={[styles.helperText, { marginTop: 0, color: PRIMARY_BLUE }]}>
                                            {showCategoryPicker ? 'Hide' : 'Show'}
                                        </Text>
                                    </TouchableOpacity>
                                </View>
                                {showCategoryPicker && (
                                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingBottom: 4 }}>
                                        {DEFAULT_STORE_CATEGORIES.map((cat) => (
                                            <TouchableOpacity
                                                key={cat}
                                                onPress={() => { setCategory(cat); setCustomCategory(''); }}
                                                style={[
                                                    styles.chip,
                                                    { paddingVertical: 3, paddingHorizontal: 6, borderRadius: 8, maxWidth: 160 },
                                                    category === cat && styles.chipActive
                                                ]}
                                            >
                                                <Text
                                                    style={[styles.chipText, { fontSize: 10, lineHeight: 12 }, category === cat && styles.chipTextActive]}
                                                >
                                                    {cat}
                                                </Text>
                                            </TouchableOpacity>
                                        ))}
                                    </View>
                                )}
                                <TextInput
                                    style={[styles.inputForm, { borderWidth: 1, borderColor: GRAY_200, borderRadius: 8, marginTop: 8 }]}
                                    placeholder="Other category (optional)"
                                    value={customCategory}
                                    onChangeText={setCustomCategory}
                                    placeholderTextColor={GRAY_400}
                                />
                        </View>
                    </View>
                </View>

                {/* Inventory Card */}
                <View style={styles.addEditSectionCard}>
                    <View style={styles.addEditSectionHeaderRow}>
                        <View style={[styles.addEditSectionIconWrap, { backgroundColor: '#E3F2FD' }]}>
                            <Ionicons name="layers-outline" size={20} color={PRIMARY_BLUE} />
                        </View>
                        <Text style={styles.addEditSectionTitle}>Inventory</Text>
                    </View>
                    
                    {/* Current Stock Quantity (compact) */}
                    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                        <View style={{ flex: 1 }}>
                            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginBottom: 8 }}>
                                <Ionicons name="layers-outline" size={16} color={PRIMARY_BLUE} />
                                <Text style={[styles.label, { marginTop: 0, marginBottom: 8 }]}>Current Stock Quantity</Text>
                            </View>
                            <TextInput
                                style={[styles.inputForm, { borderWidth: 1, borderColor: GRAY_200, borderRadius: 8, width: 140 }]}
                                placeholder="0"
                                value={quantity}
                                onChangeText={(text) => setQuantity(text.replace(/[^0-9]/g, ''))}
                                keyboardType="numeric"
                                placeholderTextColor={GRAY_400}
                            />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={[styles.helperText, { marginTop: 6 }]}>Whole number only. Use 0 for out of stock.</Text>
                        </View>
                    </View>
                </View>

                {/* Expiry Date Card */}
                <View style={styles.addEditSectionCard}>
                    <View style={[styles.addEditSectionHeaderRow, { marginBottom: 12 }]}>
                        <View style={[styles.addEditSectionIconWrap, { backgroundColor: WARNING_LIGHT }]}>
                            <Ionicons name="calendar-outline" size={20} color={WARNING_ORANGE} />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.addEditSectionTitle}>Expiry Date</Text>
                            <Text style={styles.addEditSectionSubTitle}>Set when this product will expire</Text>
                        </View>
                    </View>

                    <View style={[styles.addEditExpiryStatusStrip, expiryDaysLeft != null && expiryDaysLeft < 0 ? styles.addEditExpiryStatusStripExpired : null]}>
                        <View style={styles.addEditExpiryStatusLeft}>
                            <Ionicons
                                name={expiryDaysLeft == null ? 'calendar-clear-outline' : (expiryDaysLeft < 0 ? 'alert-circle-outline' : 'time-outline')}
                                size={16}
                                color={expiryDaysLeft != null && expiryDaysLeft < 0 ? ERROR_RED : WARNING_ORANGE}
                            />
                            <Text style={[styles.addEditExpiryStatusText, expiryDaysLeft != null && expiryDaysLeft < 0 ? styles.addEditExpiryStatusTextExpired : null]}>
                                {expiryStatusText}
                            </Text>
                        </View>
                        {expirationDate ? (
                            <View style={styles.addEditExpiryDatePill}>
                                <Text style={styles.addEditExpiryDatePillText}>{formatDate(expirationDate)}</Text>
                            </View>
                        ) : null}
                    </View>

                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => setShowExpiryPicker(prev => !prev)}
                        style={styles.addEditExpiryToggleBtn}
                    >
                        <Ionicons name="calendar" size={16} color={WARNING_ORANGE} />
                        <Text style={styles.addEditExpiryToggleBtnText}>
                            {showExpiryPicker ? 'Hide expiry options' : 'Set Expiry Date'}
                        </Text>
                    </TouchableOpacity>

                    {showExpiryPicker && (
                        <View style={styles.addEditExpiryPanel}>
                            <Text style={[styles.label, { marginTop: 0, marginBottom: 8 }]}>Selected Date (YYYY-MM-DD)</Text>
                            <TextInput
                                style={[styles.inputForm, { borderWidth: 1, borderColor: GRAY_200, borderRadius: 8 }]}
                                placeholder="e.g., 2026-12-31"
                                value={expiryInput}
                                onChangeText={setExpiryInput}
                                autoCapitalize="none"
                                placeholderTextColor={GRAY_400}
                            />

                            <View style={styles.addEditQuickExpiryActionsRow}>
                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    style={[styles.addEditQuickExpiryPill, { backgroundColor: LIGHT_BLUE, borderColor: PRIMARY_BLUE }]}
                                    onPress={() => setExpiryFromDays(7)}
                                >
                                    <Text style={[styles.addEditQuickExpiryPillText, { color: PRIMARY_BLUE }]}>+7 days</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    style={[styles.addEditQuickExpiryPill, { backgroundColor: WARNING_LIGHT, borderColor: WARNING_ORANGE }]}
                                    onPress={() => setExpiryFromDays(30)}
                                >
                                    <Text style={[styles.addEditQuickExpiryPillText, { color: WARNING_ORANGE }]}>+30 days</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    style={[styles.addEditQuickExpiryPill, { backgroundColor: ERROR_LIGHT, borderColor: ERROR_RED }]}
                                    onPress={setAsExpiredDate}
                                >
                                    <Text style={[styles.addEditQuickExpiryPillText, { color: ERROR_RED }]}>Set expired</Text>
                                </TouchableOpacity>
                            </View>

                            <View style={styles.addEditExpiryMainActionRow}>
                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    style={styles.addEditExpiryApplyBtn}
                                    onPress={applyExpiryInput}
                                >
                                    <Ionicons name="checkmark-circle-outline" size={15} color={PURE_WHITE} />
                                    <Text style={styles.addEditExpiryApplyBtnText}>Apply date</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    style={styles.addEditExpiryClearBtn}
                                    onPress={clearExpiryDate}
                                >
                                    <Ionicons name="close-circle-outline" size={15} color={GRAY_600} />
                                    <Text style={styles.addEditExpiryClearBtnText}>Clear</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    )}
                </View>

                {/* Action Cards - Stock Ops, Undo Edit, Delete */}
                {isEdit && (
                    <>
                        {/* Undo Last Edit Card */}
                        {getLastEdit && (() => {
                            const lastEdit = getLastEdit(product.id);
                            if (!lastEdit) return null;
                            return (
                                <View style={styles.addEditWarningCard}>
                                    <Text style={[styles.helperText, { color: WARNING_ORANGE, marginBottom: 10, fontWeight: '600' }]}>Last edit: {lastEdit.note || 'Manual Edit'}</Text>
                                    <TouchableOpacity 
                                        style={styles.addEditUndoPrimaryBtn}
                                        onPress={() => {
                                            Alert.alert('Confirm Undo Edit', 'Revert the last edit made to this product?', [
                                                { text: 'Cancel', style: 'cancel' },
                                                { text: 'Undo Edit', style: 'default', onPress: () => handleUndoEdit && handleUndoEdit(product.id) }
                                            ]);
                                        }} 
                                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} 
                                        accessibilityRole="button"
                                        activeOpacity={0.8}
                                    >
                                        <Ionicons name="arrow-undo" size={16} color={PURE_WHITE} />
                                        <Text style={{ color: PURE_WHITE, fontWeight: '700', marginLeft: 8, fontSize: 13 }}>Undo Edit</Text>
                                    </TouchableOpacity>
                                </View>
                            );
                        })()}

                        {/* Stock Operations Card */}
                        {handleStockTransaction && userHasAnyRole(currentUser, ['Administrator', 'Staff']) && (
                            <View style={styles.addEditSectionCard}>
                                <View style={[styles.addEditSectionHeaderRow, { marginBottom: 12 }]}>
                                    <View style={[styles.addEditSectionIconWrap, { backgroundColor: '#E3F2FD' }]}>
                                        <Ionicons name="layers-outline" size={20} color={PRIMARY_BLUE} />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={styles.addEditSectionTitle}>Category Stocking</Text>
                                        <Text style={styles.addEditSectionSubTitle}>Batch operations by product category</Text>
                                    </View>
                                </View>

                                <View style={styles.addEditStockingInfoStrip}>
                                    <Ionicons name="folder-open-outline" size={14} color={PRIMARY_BLUE} />
                                    <Text style={styles.addEditStockingInfoText}>Active Category: {String(product?.category || '').trim() || 'Uncategorized'}</Text>
                                </View>

                                <Text style={[styles.helperText, { marginTop: 10, marginLeft: 0 }]}>Use Category Stocking to process restock batches or damaged units with full transaction tracking.</Text>

                                <View style={styles.addEditStockingActionRow}>
                                    <TouchableOpacity
                                        style={styles.addEditStockingPrimaryBtn}
                                        onPress={() => setScreen && setScreen('batchRestock', { initialCategory: String(product?.category || '').trim() || 'ALL', initialMode: 'RESTOCK' })}
                                        accessibilityRole="button"
                                        accessibilityLabel="Open category stock operations"
                                        accessibilityHint="Open batch stocking by category"
                                    >
                                        <Ionicons name="layers-outline" size={16} color={PURE_WHITE} />
                                        <Text style={styles.addEditStockingPrimaryBtnText}>Open Category Stocking</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={styles.addEditStockingSecondaryBtn}
                                        onPress={() => {
                                            if (typeof setPendingInventoryFilter === 'function') {
                                                setPendingInventoryFilter('DAMAGED');
                                            }
                                            setScreen && setScreen('batchRestock', { initialCategory: String(product?.category || '').trim() || 'ALL', initialMode: 'DAMAGED' });
                                        }}
                                        accessibilityRole="button"
                                        accessibilityLabel="Mark as damaged"
                                        accessibilityHint="Open batch stocking in damaged mode"
                                    >
                                        <Ionicons name="alert-circle-outline" size={16} color={PRIMARY_BLUE} />
                                        <Text style={styles.addEditStockingSecondaryBtnText}>Mark as Damaged</Text>
                                    </TouchableOpacity>
                                </View>

                                {typeof onOpenReceipt === 'function' ? (
                                    <TouchableOpacity
                                        style={styles.addEditStockingTertiaryBtn}
                                        onPress={() => onOpenReceipt(product?.id)}
                                        accessibilityRole="button"
                                        accessibilityLabel="Open receipt overview"
                                        accessibilityHint="View recent stock receipts and receive stock for this product"
                                    >
                                        <Ionicons name="receipt-outline" size={16} color={DARK_BLUE} />
                                        <Text style={styles.addEditStockingTertiaryBtnText}>Receipt Overview</Text>
                                    </TouchableOpacity>
                                ) : null}
                            </View>
                        )}
                        {handleStockTransaction && !userHasAnyRole(currentUser, ['Administrator', 'Staff']) && (
                            <View style={{ backgroundColor: GRAY_50, borderRadius: 14, padding: 14, marginBottom: 16, borderWidth: 1, borderColor: GRAY_200, borderLeftWidth: 2, borderLeftColor: GRAY_400 }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                    <Ionicons name="lock-closed" size={18} color={GRAY_500} />
                                    <Text style={[styles.helperText, { color: GRAY_600, flex: 1, marginTop: 0 }]}>You don't have permission to perform stock operations. Contact your administrator.</Text>
                                </View>
                            </View>
                        )}

                        {/* Delete Product Button Card (outer card simplified to remove thin red outline) */}
                        <View style={styles.addEditDeleteWrap}>
                            <TouchableOpacity 
                                style={styles.addEditDeleteBtn}
                                onPress={confirmDelete} 
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} 
                                accessibilityRole="button"
                                activeOpacity={0.8}
                            >
                                <Ionicons name="trash-outline" size={16} color={PURE_WHITE} />
                                <Text style={{ color: PURE_WHITE, fontWeight: '700', marginLeft: 8, fontSize: 13 }}>Delete Product</Text>
                            </TouchableOpacity>
                        </View>
                    </>
                )}
            </ScrollView>

            {/* Footer Actions */}
            <View style={[styles.formActions, styles.addEditFooterBar]}>
                <TouchableOpacity 
                    style={styles.addEditFooterSecondaryBtn}
                    onPress={handleCancel}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} 
                    accessibilityRole="button"
                    activeOpacity={0.7}
                >
                    <Ionicons name="close-circle" size={16} color={PRIMARY_BLUE} />
                    <Text style={styles.addEditFooterSecondaryText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                    style={styles.addEditFooterPrimaryBtn}
                    onPress={handleFormSave}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} 
                    accessibilityRole="button"
                    activeOpacity={0.85}
                >
                    <Ionicons name="checkmark" size={16} color={PURE_WHITE} />
                    <Text style={styles.addEditFooterPrimaryText}>{isEdit ? 'Update' : 'Add'}</Text>
                </TouchableOpacity>

                {isEdit && getLastEdit && getLastEdit(product.id) ? (
                    <TouchableOpacity 
                        style={styles.addEditFooterWarningBtn}
                        onPress={() => {
                            const last = getLastEdit ? getLastEdit(product.id) : null;
                            if (!last) { Alert.alert('Nothing to undo', 'No recent edit found for this product.'); return; }
                            Alert.alert(
                                'Undo Changes',
                                'Choose how you want to undo the last edit for this product.',
                                [
                                    { text: 'Cancel', style: 'cancel' },
                                    { text: 'Revert Form', onPress: () => {
                                        try {
                                            const pd = last.prevData || {};
                                            setName(pd.name != null ? String(pd.name) : '');
                                            setPrice(pd.price != null ? String(pd.price) : '');
                                            setQuantity(pd.quantity != null ? String(pd.quantity) : '');
                                            setCategory(pd.category != null ? String(pd.category) : '');
                                            if (pd.expiration_date !== undefined) {
                                                setExpirationDate(pd.expiration_date || null);
                                                setExpiryInput(pd.expiration_date ? String(pd.expiration_date).slice(0, 10) : '');
                                            }
                                            Alert.alert('Reverted', 'Form restored to previous values.');
                                        } catch (e) { console.warn('Failed to revert form fields:', e); Alert.alert('Error', 'Unable to revert form fields.'); }
                                    }},
                                    { text: 'Revert Saved', onPress: async () => {
                                        try {
                                            if (handleUndoEdit) {
                                                await handleUndoEdit(product.id);
                                                const pd = last.prevData || {};
                                                setName(pd.name != null ? String(pd.name) : '');
                                                setPrice(pd.price != null ? String(pd.price) : '');
                                                setQuantity(pd.quantity != null ? String(pd.quantity) : '');
                                                setCategory(pd.category != null ? String(pd.category) : '');
                                                if (pd.expiration_date !== undefined) {
                                                    setExpirationDate(pd.expiration_date || null);
                                                    setExpiryInput(pd.expiration_date ? String(pd.expiration_date).slice(0, 10) : '');
                                                }
                                            }
                                        } catch (e) {
                                            console.error('Failed to revert saved edit:', e);
                                            Alert.alert('Error', 'Failed to revert saved edit.');
                                        }
                                    }},
                                ],
                            );
                        }}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} 
                        accessibilityRole="button"
                        activeOpacity={0.7}
                    >
                        <Ionicons name="arrow-undo" size={16} color={WARNING_ORANGE} />
                        <Text style={styles.addEditFooterWarningText}>Undo</Text>
                    </TouchableOpacity>
                ) : null}
            </View>
        </KeyboardAvoidingView>
    );
};

// ===============================================
// NEW STOCK OPERATION COMPONENTS (from DRAFT 1)
// ===============================================

// [New Component: Product Selector]
const ProductSelector = ({ products, onProductSelect, selectedProduct }) => {
    // ... (ProductSelector content remains the same)
    const [searchQuery, setSearchQuery] = useState('');
    const filteredProducts = useMemo(() => {
        if (!searchQuery.trim()) return products;
        const q = normalizeForSearch(searchQuery);
        return products.filter(p => {
            const nameMatch = normalizeForSearch(p.name || '').includes(q);
            const skuMatch = normalizeForSearch(p.sku || '').includes(q);
            return nameMatch || skuMatch;
        });
    }, [products, searchQuery]);
    
    return (
        <View style={{ marginBottom: 20 }}>
            <Text style={styles.label}>Select Product</Text>
            <TextInput
                style={styles.inputForm}
                placeholder="Search by Name..."
                value={searchQuery}
         
                onChangeText={setSearchQuery}
                autoCapitalize="none"
            />
            <ScrollView style={{ maxHeight: 200, marginTop: 10, borderWidth: 1, borderColor: GRAY_200, borderRadius: 8 }}>
                {searchQuery.length > 0 && filteredProducts.map(p => (
                   
                    <TouchableOpacity
                        key={p.id}
                        style={[
                            styles.productSelectRow,
                       
                            selectedProduct?.id === p.id && styles.productSelectRowActive
                        ]}
                        onPress={() => onProductSelect(p)}
                    >
                     
                        <Text style={styles.productSelectName}>{p.name}</Text>
                        <Text style={styles.productSelectSku}>Current Qty: {p.quantity}</Text>
                    </TouchableOpacity>
                ))}
            </ScrollView>
            {selectedProduct && (
                <View style={styles.selectedProductCard}>
                   
                    <Ionicons name="checkmark-circle" size={20} color={ACCENT_GREEN} style={{ marginRight: 8 }} />
                    <Text style={styles.selectedProductText}>Selected: {selectedProduct.name} (Qty: {selectedProduct.quantity})</Text>
                </View>
            )}
        </View>
    );
};

// --- Batch Stocking Screen (Beginner-Friendly UI) ---
const BatchRestockScreen = ({ products, setScreen, onBatchRestock, initialCategory = 'ALL', initialSearchQuery = '', initialMode = 'RESTOCK' }) => {
    const [searchQuery, setSearchQuery] = useState(initialSearchQuery || '');
    const [batchName, setBatchName] = useState('');
    const [batchNote, setBatchNote] = useState('');
    const [entries, setEntries] = useState({});
    const [submitting, setSubmitting] = useState(false);
    const [operationMode, setOperationMode] = useState(['DAMAGED', 'EXPIRY'].includes(initialMode) ? initialMode : 'RESTOCK');
    const [batchExpirationDate, setBatchExpirationDate] = useState(null);
    const [batchExpiryInput, setBatchExpiryInput] = useState('');
    const [showBatchDetails, setShowBatchDetails] = useState(false);
    const [currentStep, setCurrentStep] = useState('selectOperation'); // selectOperation, selectProducts, enterQuantities

    const setBatchExpiryFromDays = useCallback((days) => {
        const base = new Date();
        base.setHours(12, 0, 0, 0);
        base.setDate(base.getDate() + days);
        const yyyy = String(base.getFullYear());
        const mm = String(base.getMonth() + 1).padStart(2, '0');
        const dd = String(base.getDate()).padStart(2, '0');
        const dateOnly = `${yyyy}-${mm}-${dd}`;
        setBatchExpirationDate(dateOnly);
        setBatchExpiryInput(dateOnly);
    }, []);

    const applyBatchExpiryInput = useCallback(() => {
        const raw = String(batchExpiryInput || '').trim();
        const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (!m) {
            Alert.alert('Invalid date', 'Use YYYY-MM-DD format (example: 2026-12-31).');
            return false;
        }
        const y = Number(m[1]);
        const mon = Number(m[2]);
        const d = Number(m[3]);
        const parsed = new Date(y, mon - 1, d, 12, 0, 0, 0);
        if (
            Number.isNaN(parsed.getTime()) ||
            parsed.getFullYear() !== y ||
            parsed.getMonth() !== mon - 1 ||
            parsed.getDate() !== d
        ) {
            Alert.alert('Invalid date', 'Please enter a real calendar date.');
            return false;
        }
        setBatchExpirationDate(raw);
        setBatchExpiryInput(raw);
        return true;
    }, [batchExpiryInput]);

    const clearBatchExpiry = useCallback(() => {
        setBatchExpirationDate(null);
        setBatchExpiryInput('');
    }, []);

    const filtered = useMemo(() => {
        const q = String(searchQuery || '').trim().toLowerCase();
        return (products || []).filter(p => {
            if (!q) return true;
            const name = String(p.name || '').toLowerCase();
            const sku = String(p.sku || '').toLowerCase();
            return name.includes(q) || sku.includes(q);
        });
    }, [products, searchQuery]);

    const selectedProducts = useMemo(() => {
        const ids = Object.keys(entries || {});
        return (products || []).filter(p => ids.includes(String(p.id)));
    }, [entries, products]);

    const productSearchResults = useMemo(() => {
        const q = String(searchQuery || '').trim().toLowerCase();
        return (products || []).filter(p => {
            // Apply search query filter
            if (q) {
                const name = String(p.name || '').toLowerCase();
                const sku = String(p.sku || '').toLowerCase();
                if (!name.includes(q) && !sku.includes(q)) return false;
            }
            
            // Apply operation-mode-specific filtering
            if (operationMode === 'DAMAGED') {
                // For DAMAGED: only show products with available stock (quantity > 0)
                // You can't mark items as damaged if you have 0 units
                const qty = parseInt(p.quantity || '0', 10) || 0;
                return qty > 0;
            }
            
            // For RESTOCK: show all products
            return true;
        }).slice(0, 12);
    }, [products, searchQuery, operationMode]);

    const selectedCount = useMemo(() => {
        // On selection step (step 2), just count products that are selected
        // On quantity entry step (step 3), validation happens during handleApply
        return Object.keys(entries || {}).length;
    }, [entries]);

    const totalUnits = useMemo(() => {
        return Object.entries(entries || {}).reduce((sum, [, v]) => {
            const raw = String(v ?? '').trim();
            if (raw === '') return sum;
            return sum + (parseInt(raw || '0', 10) || 0);
        }, 0);
    }, [entries, operationMode]);

    const setQty = (id, value) => {
        const v = String(value || '').replace(/[^0-9]/g, '');
        setEntries(prev => ({ ...(prev || {}), [id]: v }));
    };

    const bumpQty = (id, delta) => {
        setEntries(prev => {
            const current = parseInt(String(prev?.[id] || '0'), 10) || 0;
            const next = Math.max(0, current + delta);
            return { ...(prev || {}), [id]: next === 0 ? '' : String(next) };
        });
    };

    const clearAll = () => {
        setEntries({});
        setSearchQuery('');
        clearBatchExpiry();
        setCurrentStep('selectOperation');
    };

    const removeEntry = (id) => {
        setEntries(prev => {
            const next = { ...(prev || {}) };
            delete next[id];
            return next;
        });
    };

    const proceedToSelectProducts = () => {
        setCurrentStep('selectProducts');
        setSearchQuery('');
    };

    const proceedToEnterQuantities = () => {
        if (selectedCount === 0) {
            Alert.alert('No products selected', 'Please select at least one product first.');
            return;
        }
        setCurrentStep('enterQuantities');
    };

    const handleApply = async () => {
        if (operationMode === 'EXPIRY' && String(batchExpiryInput || '').trim()) {
            const ok = applyBatchExpiryInput();
            if (!ok) return;
        }

        const items = operationMode === 'EXPIRY'
            ? Object.keys(entries || {}).map(productId => ({ productId, quantity: 0 }))
            : Object.entries(entries || {})
                .map(([productId, qtyStr]) => ({ productId, raw: qtyStr, quantity: parseInt(qtyStr || '0', 10) }))
                .filter(i => (i.quantity || 0) > 0);

        if (items.length === 0) {
            const messages = {
                'RESTOCK': 'Please enter at least one quantity to add to stock.',
                'DAMAGED': 'Please enter at least one damaged quantity.',
                'EXPIRY': 'Please select at least one product to update expiry.'
            };
            Alert.alert('Nothing to apply', messages[operationMode] || 'Enter at least one quantity to apply.');
            return;
        }

        if (operationMode === 'EXPIRY' && !String(batchExpirationDate || '').trim()) {
            Alert.alert('Expiry required', 'Set a batch expiry date before applying expiry updates.');
            return;
        }
        setSubmitting(true);
        try {
            const result = await onBatchRestock?.({
                items,
                batchName: String(batchName || '').trim(),
                batchNote: String(batchNote || '').trim(),
                mode: operationMode,
                expirationDate: operationMode === 'EXPIRY' ? (batchExpirationDate || null) : null
            });
            if (result?.success) {
                clearAll();
                setBatchNote('');
                setBatchName('');
                const successMessages = {
                    'RESTOCK': `✓ Successfully added stock for ${items.length} product${items.length === 1 ? '' : 's'}!`,
                    'DAMAGED': `✓ Successfully marked ${items.length} product${items.length === 1 ? '' : 's'} as damaged!`,
                    'EXPIRY': `✓ Successfully updated expiry for ${items.length} product${items.length === 1 ? '' : 's'}!`
                };
                Alert.alert('Success', successMessages[operationMode] || 'Batch operation completed successfully!');
            }
        } finally {
            setSubmitting(false);
        }
    };

    const getStepInfo = (step) => {
        const info = {
            selectOperation: {
                icon: 'list-outline',
                title: 'What do you want to do?',
                description: 'Choose the type of inventory operation'
            },
            selectProducts: {
                icon: 'search-outline',
                title: 'Find & select products',
                description: `Selected: ${selectedCount} product${selectedCount === 1 ? '' : 's'}`
            },
            enterQuantities: {
                icon: operationMode === 'EXPIRY' ? 'calendar-outline' : 'calculator-outline',
                title: operationMode === 'EXPIRY' ? 'Set expiry for selected products' : 'Enter quantities',
                description: operationMode === 'EXPIRY'
                    ? `${selectedCount} product${selectedCount === 1 ? '' : 's'} selected`
                    : `${selectedCount} product${selectedCount === 1 ? '' : 's'} • ${totalUnits} unit${totalUnits === 1 ? '' : 's'}`
            }
        };
        return info[step] || {};
    };

    const stepInfo = getStepInfo(currentStep);

    return (
        <SafeAreaContextView style={[styles.fullScreen, { backgroundColor: LIGHT_OFF_WHITE }]}>
            {/* Header with Step Indicator */}
            <View style={[styles.dashboardHeader, { backgroundColor: PURE_WHITE, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: GRAY_200 }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 12 }}>
                    <View style={{ width: 48, height: 48, borderRadius: 12, backgroundColor: ACCENT_GREEN + '20', alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name={stepInfo.icon} size={24} color={ACCENT_GREEN} />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text style={[styles.headerMainTitle, { color: DARK_BLUE, fontSize: 20 }]}>{stepInfo.title}</Text>
                        <Text style={[styles.headerSubTitle, { color: GRAY_500, fontSize: 12 }]}>{stepInfo.description}</Text>
                    </View>
                </View>

                {/* Step Progress Indicator */}
                <View style={{ flexDirection: 'row', gap: 6 }}>
                    {['selectOperation', 'selectProducts', 'enterQuantities'].map((step, idx) => (
                        <View
                            key={step}
                            style={{
                                flex: 1,
                                height: 4,
                                borderRadius: 2,
                                backgroundColor: currentStep === step ? ACCENT_GREEN : (idx < ['selectOperation', 'selectProducts', 'enterQuantities'].indexOf(currentStep) ? ACCENT_GREEN : GRAY_200)
                            }}
                        />
                    ))}
                </View>
            </View>

            <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 16, paddingBottom: 120 }} style={{ flex: 1 }}>
                {/* STEP 1: SELECT OPERATION */}
                {currentStep === 'selectOperation' && (
                    <View style={{ gap: 12 }}>
                        <View style={{ backgroundColor: PURE_WHITE, borderRadius: 14, padding: 16, borderWidth: 1, borderColor: GRAY_200, marginBottom: 8 }}>
                            <Text style={[styles.helperText, { color: GRAY_600, marginBottom: 12 }]}>Tap an operation to get started</Text>
                        </View>

                        {/* Restock Operation */}
                        <TouchableOpacity
                            onPress={() => { setOperationMode('RESTOCK'); proceedToSelectProducts(); }}
                            style={{
                                backgroundColor: PURE_WHITE,
                                borderRadius: 14,
                                padding: 16,
                                borderWidth: 2,
                                borderColor: operationMode === 'RESTOCK' ? ACCENT_GREEN : GRAY_200,
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 14
                            }}
                        >
                            <View style={{ width: 56, height: 56, borderRadius: 12, backgroundColor: ACCENT_GREEN + '15', alignItems: 'center', justifyContent: 'center' }}>
                                <Ionicons name="add-circle-outline" size={28} color={ACCENT_GREEN} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={{ fontSize: 16, fontWeight: '700', color: DARK_BLUE }}>Add to Stock</Text>
                                <Text style={{ fontSize: 12, color: GRAY_500, marginTop: 4 }}>Increase the quantity of items in stock</Text>
                            </View>
                            <Ionicons name="chevron-forward" size={20} color={GRAY_400} />
                        </TouchableOpacity>

                        {/* Damaged Operation */}
                        <TouchableOpacity
                            onPress={() => { setOperationMode('DAMAGED'); proceedToSelectProducts(); }}
                            style={{
                                backgroundColor: PURE_WHITE,
                                borderRadius: 14,
                                padding: 16,
                                borderWidth: 2,
                                borderColor: operationMode === 'DAMAGED' ? ERROR_RED : GRAY_200,
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 14
                            }}
                        >
                            <View style={{ width: 56, height: 56, borderRadius: 12, backgroundColor: ERROR_RED + '15', alignItems: 'center', justifyContent: 'center' }}>
                                <Ionicons name="warning-outline" size={28} color={ERROR_RED} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={{ fontSize: 16, fontWeight: '700', color: DARK_BLUE }}>Mark as Damaged</Text>
                                <Text style={{ fontSize: 12, color: GRAY_500, marginTop: 4 }}>Record damaged or broken units to remove from stock</Text>
                            </View>
                            <Ionicons name="chevron-forward" size={20} color={GRAY_400} />
                        </TouchableOpacity>

                        <TouchableOpacity
                            onPress={() => {
                                setOperationMode('EXPIRY');
                                proceedToSelectProducts();
                            }}
                            style={{
                                backgroundColor: PURE_WHITE,
                                borderRadius: 14,
                                padding: 16,
                                borderWidth: 2,
                                borderColor: operationMode === 'EXPIRY' ? WARNING_ORANGE : GRAY_200,
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 14
                            }}
                        >
                            <View style={{ width: 56, height: 56, borderRadius: 12, backgroundColor: WARNING_LIGHT, alignItems: 'center', justifyContent: 'center' }}>
                                <Ionicons name="calendar-outline" size={28} color={WARNING_ORANGE} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={{ fontSize: 16, fontWeight: '700', color: DARK_BLUE }}>Set Expiry Date</Text>
                                <Text style={{ fontSize: 12, color: GRAY_500, marginTop: 4 }}>
                                    Update expiry date for multiple selected products
                                </Text>
                            </View>
                            <Ionicons name="chevron-forward" size={20} color={GRAY_400} />
                        </TouchableOpacity>
                    </View>
                )}

                {/* STEP 2: SELECT PRODUCTS */}
                {currentStep === 'selectProducts' && (
                    <View style={{ gap: 12 }}>
                        {/* Search Bar */}
                        <View style={{ backgroundColor: PURE_WHITE, borderRadius: 12, borderWidth: 1, borderColor: GRAY_200, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <Ionicons name="search-outline" size={18} color={GRAY_400} />
                            <TextInput
                                style={{ flex: 1, fontSize: 16, paddingVertical: 8, color: DARK_BLUE }}
                                placeholder="Search by product name..."
                                placeholderTextColor={GRAY_400}
                                value={searchQuery}
                                onChangeText={setSearchQuery}
                                autoCapitalize="none"
                            />
                        </View>

                        {/* Results Counter with MODE-Aware Info */}
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                            <Text style={[styles.helperText, { color: GRAY_600 }]}>
                                <Text style={{ fontWeight: '700', color: ACCENT_GREEN }}>{productSearchResults.length}</Text> result{productSearchResults.length === 1 ? '' : 's'} found
                            </Text>
                            {selectedCount > 0 && (
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                    <View style={{ backgroundColor: ACCENT_GREEN + '20', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 }}>
                                        <Text style={{ fontSize: 12, fontWeight: '700', color: ACCENT_GREEN }}>
                                            ✓ {selectedCount} selected
                                        </Text>
                                    </View>
                                    <TouchableOpacity
                                        activeOpacity={0.7}
                                        onPress={() => setEntries({})}
                                        style={{ backgroundColor: GRAY_100, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, borderWidth: 1, borderColor: GRAY_300 }}
                                    >
                                        <Text style={{ fontSize: 12, fontWeight: '700', color: GRAY_600 }}>Deselect all</Text>
                                    </TouchableOpacity>
                                </View>
                            )}
                        </View>

                        {/* Product List */}
                        <View style={{ gap: 10 }}>
                            {productSearchResults.length === 0 ? (
                                <View style={[styles.emptyStateContainer, { backgroundColor: PURE_WHITE, borderRadius: 14, padding: 32 }]}>
                                    <Ionicons name={operationMode === 'DAMAGED' && searchQuery === '' ? 'alert-circle-outline' : 'search-outline'} size={56} color={GRAY_300} />
                                    <Text style={[styles.emptyStateText, { marginTop: 12, color: DARK_BLUE }]}>
                                        {operationMode === 'DAMAGED' && searchQuery === '' ? 'No items in stock' : 'No products found'}
                                    </Text>
                                    <Text style={[styles.emptyStateSubText, { color: GRAY_500, marginTop: 6 }]}>
                                        {operationMode === 'DAMAGED' && searchQuery === '' 
                                            ? 'All products have 0 quantity in stock'
                                            : 'Try searching with a different name'}
                                    </Text>
                                </View>
                            ) : (
                                productSearchResults.map(p => {
                                    const isSelected = Object.prototype.hasOwnProperty.call(entries || {}, p.id);
                                    return (
                                        <TouchableOpacity
                                            key={p.id}
                                            onPress={() => setEntries(prev => {
                                                const next = { ...(prev || {}) };
                                                if (Object.prototype.hasOwnProperty.call(next, p.id)) {
                                                    delete next[p.id];
                                                    return next;
                                                }
                                                next[p.id] = '';
                                                return next;
                                            })}
                                            style={{
                                                backgroundColor: PURE_WHITE,
                                                borderRadius: 12,
                                                padding: 14,
                                                borderWidth: 2,
                                                borderColor: isSelected ? ACCENT_GREEN : GRAY_200,
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                gap: 12
                                            }}
                                        >
                                            <View style={{
                                                width: 48,
                                                height: 48,
                                                borderRadius: 10,
                                                backgroundColor: isSelected ? ACCENT_GREEN + '15' : GRAY_100,
                                                alignItems: 'center',
                                                justifyContent: 'center'
                                            }}>
                                                <Ionicons name={isSelected ? 'checkmark-circle' : 'radio-button-off-outline'} size={24} color={isSelected ? ACCENT_GREEN : GRAY_400} />
                                            </View>
                                            <View style={{ flex: 1 }}>
                                                <Text style={{ fontSize: 15, fontWeight: '700', color: DARK_BLUE }} numberOfLines={1}>{p.name}</Text>
                                                <Text style={{ fontSize: 11, color: GRAY_500, marginTop: 3 }}>Current stock: {p.quantity}</Text>
                                                <Text style={{ fontSize: 11, color: GRAY_400, marginTop: 2 }}>Current stock: {p.quantity}</Text>
                                            </View>
                                        </TouchableOpacity>
                                    );
                                })
                            )}
                        </View>
                    </View>
                )}

                {/* STEP 3: ENTER QUANTITIES */}
                {currentStep === 'enterQuantities' && (
                    <View style={{ gap: 12 }}>
                        {selectedProducts.length === 0 ? (
                            <View style={[styles.emptyStateContainer, { backgroundColor: PURE_WHITE, borderRadius: 14, padding: 32 }]}>
                                <Ionicons name="alert-circle-outline" size={56} color={GRAY_300} />
                                <Text style={[styles.emptyStateText, { marginTop: 12, color: DARK_BLUE }]}>No products selected</Text>
                                <Text style={[styles.emptyStateSubText, { color: GRAY_500, marginTop: 6 }]}>Go back to select products</Text>
                            </View>
                        ) : (
                            <>
                                {/* Summary Stats */}
                                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 4 }}>
                                    <View style={{ flex: 1, backgroundColor: ACCENT_GREEN + '10', borderRadius: 12, padding: 12 }}>
                                        <Text style={{ fontSize: 11, color: GRAY_600, fontWeight: '600' }}>PRODUCTS</Text>
                                        <Text style={{ fontSize: 20, fontWeight: '900', color: ACCENT_GREEN, marginTop: 4 }}>{selectedCount}</Text>
                                    </View>
                                </View>

                                {operationMode === 'EXPIRY' && (
                                    <View style={{ backgroundColor: PURE_WHITE, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: GRAY_200 }}>
                                        <Text style={{ fontSize: 12, color: GRAY_600, fontWeight: '700', marginBottom: 8 }}>Batch Expiry Date (Required)</Text>
                                        <TextInput
                                            style={{
                                                height: 42,
                                                borderRadius: 8,
                                                backgroundColor: LIGHT_OFF_WHITE,
                                                borderWidth: 1,
                                                borderColor: GRAY_300,
                                                paddingHorizontal: 12,
                                                color: DARK_BLUE,
                                                fontWeight: '600'
                                            }}
                                            placeholder="YYYY-MM-DD"
                                            placeholderTextColor={GRAY_400}
                                            value={batchExpiryInput}
                                            onChangeText={setBatchExpiryInput}
                                            autoCapitalize="none"
                                        />

                                        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                                            <TouchableOpacity
                                                activeOpacity={0.7}
                                                style={[styles.smallPill, { backgroundColor: LIGHT_BLUE, borderWidth: 1, borderColor: PRIMARY_BLUE }]}
                                                onPress={applyBatchExpiryInput}
                                            >
                                                <Text style={{ color: PRIMARY_BLUE, fontWeight: '700', fontSize: 12 }}>Apply</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity
                                                activeOpacity={0.7}
                                                style={[styles.smallPill, { backgroundColor: WARNING_LIGHT, borderWidth: 1, borderColor: WARNING_ORANGE }]}
                                                onPress={() => setBatchExpiryFromDays(7)}
                                            >
                                                <Text style={{ color: WARNING_ORANGE, fontWeight: '700', fontSize: 12 }}>+7d</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity
                                                activeOpacity={0.7}
                                                style={[styles.smallPill, { backgroundColor: WARNING_LIGHT, borderWidth: 1, borderColor: WARNING_ORANGE }]}
                                                onPress={() => setBatchExpiryFromDays(30)}
                                            >
                                                <Text style={{ color: WARNING_ORANGE, fontWeight: '700', fontSize: 12 }}>+30d</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity
                                                activeOpacity={0.7}
                                                style={[styles.smallPill, { backgroundColor: ERROR_LIGHT, borderWidth: 1, borderColor: ERROR_RED }]}
                                                onPress={() => setBatchExpiryFromDays(-1)}
                                            >
                                                <Text style={{ color: ERROR_RED, fontWeight: '700', fontSize: 12 }}>Expired</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity
                                                activeOpacity={0.7}
                                                style={[styles.smallPill, { backgroundColor: GRAY_100, borderWidth: 1, borderColor: GRAY_300 }]}
                                                onPress={clearBatchExpiry}
                                            >
                                                <Text style={{ color: GRAY_600, fontWeight: '700', fontSize: 12 }}>Clear</Text>
                                            </TouchableOpacity>
                                        </View>

                                        {batchExpirationDate ? (
                                            <Text style={{ marginTop: 8, fontSize: 11, color: ACCENT_GREEN, fontWeight: '700' }}>
                                                Selected expiry: {batchExpirationDate}
                                            </Text>
                                        ) : (
                                            <Text style={{ marginTop: 8, fontSize: 11, color: GRAY_500 }}>
                                                Set expiry to apply to all selected products.
                                            </Text>
                                        )}
                                    </View>
                                )}

                                {operationMode === 'EXPIRY' ? (
                                    <View style={{ gap: 12 }}>
                                        {selectedProducts.map(p => (
                                            <View
                                                key={p.id}
                                                style={{
                                                    backgroundColor: PURE_WHITE,
                                                    borderRadius: 12,
                                                    padding: 14,
                                                    borderWidth: 1,
                                                    borderColor: GRAY_200,
                                                    flexDirection: 'row',
                                                    alignItems: 'center',
                                                    justifyContent: 'space-between'
                                                }}
                                            >
                                                <View style={{ flex: 1 }}>
                                                    <Text style={{ fontSize: 15, fontWeight: '700', color: DARK_BLUE }}>{p.name}</Text>
                                                    <Text style={{ fontSize: 11, color: GRAY_500, marginTop: 4 }}>Current stock: {p.quantity}</Text>
                                                </View>
                                                <TouchableOpacity activeOpacity={0.7} onPress={() => removeEntry(p.id)}>
                                                    <Ionicons name="close-circle-outline" size={20} color={GRAY_400} />
                                                </TouchableOpacity>
                                            </View>
                                        ))}
                                    </View>
                                ) : (
                                    <View style={{ gap: 12 }}>
                                        {selectedProducts.map(p => (
                                            <View
                                                key={p.id}
                                                style={{
                                                    backgroundColor: PURE_WHITE,
                                                    borderRadius: 12,
                                                    padding: 14,
                                                    borderWidth: 1,
                                                    borderColor: GRAY_200
                                                }}
                                            >
                                                <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 10 }}>
                                                    <View style={{ flex: 1 }}>
                                                        <Text style={{ fontSize: 15, fontWeight: '700', color: DARK_BLUE }}>{p.name}</Text>
                                                        <Text style={{ fontSize: 11, color: GRAY_500, marginTop: 4 }}>Current stock: {p.quantity} units</Text>
                                                    </View>
                                                    <TouchableOpacity activeOpacity={0.7} onPress={() => removeEntry(p.id)}>
                                                        <Ionicons name="close-circle-outline" size={20} color={GRAY_400} />
                                                    </TouchableOpacity>
                                                </View>

                                                <View style={{ backgroundColor: GRAY_50, borderRadius: 10, padding: 12 }}>
                                                    <Text style={{ fontSize: 11, color: GRAY_600, fontWeight: '600', marginBottom: 8 }}>
                                                        {operationMode === 'DAMAGED' ? 'DAMAGED UNITS' : 'QUANTITY TO ADD'}
                                                    </Text>
                                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                                        <TouchableOpacity
                                                            activeOpacity={0.7}
                                                            style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: PURE_WHITE, borderWidth: 1, borderColor: GRAY_300, alignItems: 'center', justifyContent: 'center' }}
                                                            onPress={() => bumpQty(p.id, -1)}
                                                        >
                                                            <Text style={{ fontSize: 20, fontWeight: '700', color: DARK_BLUE }}>−</Text>
                                                        </TouchableOpacity>
                                                        <TextInput
                                                            style={{
                                                                flex: 1,
                                                                height: 44,
                                                                borderRadius: 10,
                                                                backgroundColor: PURE_WHITE,
                                                                borderWidth: 1,
                                                                borderColor: GRAY_300,
                                                                fontSize: 18,
                                                                fontWeight: '700',
                                                                textAlign: 'center',
                                                                color: DARK_BLUE
                                                            }}
                                                            placeholder="0"
                                                            keyboardType="numeric"
                                                            value={entries[p.id] || ''}
                                                            onChangeText={(v) => setQty(p.id, v)}
                                                        />
                                                        <TouchableOpacity
                                                            activeOpacity={0.7}
                                                            style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: ACCENT_GREEN, alignItems: 'center', justifyContent: 'center' }}
                                                            onPress={() => bumpQty(p.id, 1)}
                                                        >
                                                            <Text style={{ fontSize: 20, fontWeight: '700', color: PURE_WHITE }}>+</Text>
                                                        </TouchableOpacity>
                                                    </View>

                                                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                                                        <TouchableOpacity
                                                            activeOpacity={0.7}
                                                            style={{ flex: 1, paddingVertical: 8, borderRadius: 8, backgroundColor: ACCENT_GREEN + '20', alignItems: 'center' }}
                                                            onPress={() => bumpQty(p.id, 5)}
                                                        >
                                                            <Text style={{ fontSize: 12, fontWeight: '700', color: ACCENT_GREEN }}>+5</Text>
                                                        </TouchableOpacity>
                                                        <TouchableOpacity
                                                            activeOpacity={0.7}
                                                            style={{ flex: 1, paddingVertical: 8, borderRadius: 8, backgroundColor: GRAY_200, alignItems: 'center' }}
                                                            onPress={() => setQty(p.id, '')}
                                                        >
                                                            <Text style={{ fontSize: 12, fontWeight: '700', color: GRAY_600 }}>Clear</Text>
                                                        </TouchableOpacity>
                                                    </View>
                                                </View>
                                            </View>
                                        ))}
                                    </View>
                                )}

                                {/* Optional Details */}
                                <View style={{ backgroundColor: PURE_WHITE, borderRadius: 12, borderWidth: 1, borderColor: GRAY_200, padding: 12, marginTop: 4 }}>
                                    <TouchableOpacity activeOpacity={0.7} onPress={() => setShowBatchDetails(prev => !prev)} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                                        <Text style={{ fontSize: 14, fontWeight: '700', color: DARK_BLUE }}>Batch Details (Optional)</Text>
                                        <Ionicons name={showBatchDetails ? 'chevron-up-outline' : 'chevron-down-outline'} size={18} color={GRAY_400} />
                                    </TouchableOpacity>
                                    {showBatchDetails && (
                                        <View style={{ marginTop: 12, gap: 8 }}>
                                            <TextInput
                                                style={styles.inputForm}
                                                placeholder="Batch name (e.g., Morning restock)"
                                                value={batchName}
                                                onChangeText={setBatchName}
                                            />
                                            <TextInput
                                                style={[styles.inputForm, { height: 60, textAlignVertical: 'top' }]}
                                                placeholder="Add notes about this batch..."
                                                value={batchNote}
                                                onChangeText={setBatchNote}
                                                multiline
                                            />
                                        </View>
                                    )}
                                </View>
                            </>
                        )}
                    </View>
                )}
            </ScrollView>

            {/* Fixed Bottom Action Buttons */}
            <View style={{
                position: 'absolute',
                bottom: 0,
                left: 0,
                right: 0,
                backgroundColor: PURE_WHITE,
                borderTopWidth: 1,
                borderTopColor: GRAY_200,
                paddingHorizontal: 16,
                paddingVertical: 12,
                gap: 10
            }}>
                {currentStep === 'selectOperation' && (
                    <TouchableOpacity
                        style={{ backgroundColor: GRAY_200, borderRadius: 10, paddingVertical: 14, alignItems: 'center' }}
                        onPress={() => setScreen('inventoryList')}
                    >
                        <Text style={{ fontSize: 16, fontWeight: '700', color: GRAY_600 }}>Cancel</Text>
                    </TouchableOpacity>
                )}

                {currentStep === 'selectProducts' && (
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                        <TouchableOpacity
                            style={{ flex: 1, backgroundColor: GRAY_200, borderRadius: 10, paddingVertical: 14, alignItems: 'center' }}
                            onPress={() => setCurrentStep('selectOperation')}
                        >
                            <Text style={{ fontSize: 16, fontWeight: '700', color: GRAY_600 }}>← Back</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={{ flex: 1, backgroundColor: selectedCount > 0 ? ACCENT_GREEN : GRAY_300, borderRadius: 10, paddingVertical: 14, alignItems: 'center', opacity: selectedCount > 0 ? 1 : 0.6 }}
                            onPress={proceedToEnterQuantities}
                            disabled={selectedCount === 0}
                        >
                            <Text style={{ fontSize: 16, fontWeight: '700', color: PURE_WHITE }}>Next → ({selectedCount})</Text>
                        </TouchableOpacity>
                    </View>
                )}

                {currentStep === 'enterQuantities' && (
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                        <TouchableOpacity
                            style={{ flex: 1, backgroundColor: GRAY_200, borderRadius: 10, paddingVertical: 14, alignItems: 'center' }}
                            onPress={() => setCurrentStep('selectProducts')}
                        >
                            <Text style={{ fontSize: 16, fontWeight: '700', color: GRAY_600 }}>← Change Items</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={{ flex: 1, backgroundColor: ACCENT_GREEN, borderRadius: 10, paddingVertical: 14, alignItems: 'center', opacity: submitting ? 0.7 : 1 }}
                            onPress={handleApply}
                            disabled={submitting}
                        >
                            <Text style={{ fontSize: 16, fontWeight: '700', color: PURE_WHITE }}>
                                {submitting ? 'Processing…' : operationMode === 'DAMAGED' ? 'Mark Damaged' : operationMode === 'EXPIRY' ? 'Apply Expiry' : 'Complete Restock'}
                            </Text>
                        </TouchableOpacity>
                    </View>
                )}
            </View>
        </SafeAreaContextView>
    );
};

// StockOperationScreen removed — stock operations are handled inline inside Edit Product (AddEditForm)


// --- Main App Component (Updated for DB and Sync) ---

const App = () => {
    // ⚠️ NEW: Use a ref to hold the mutable database connection object
    const dbRef = useRef(null); 
    // Track the last stock change per product for undo operations (in-memory)
    const lastStockChangeRef = useRef({});
    // Track the last edit per product so users can undo an Edit Product action (in-memory)
    const lastEditRef = useRef({});

    const [state, setState] = useState({
        isLoggedIn: false,
        isLoggingIn: false,
        isDbReady: false, // NEW: Check for DB initialization
    screen: 'login', // 'login', 'inventorySummary', 'inventoryList', 'add', 'edit'
        products: [],
        activeConfig: null, // loaded from DB
        currentUser: null,
        selectedProduct: null,
        sessionToken: null,
        sessionIssuedAt: null,
        sessionExpiresAt: null,
        invalidatedSessionToken: null,
        invalidatedAt: null,
    });

    // When other screens (Add/Edit) want InventoryList to open with a specific filter,
    // they can set this pending filter and InventoryListScreen will apply it on mount.
    const [pendingInventoryFilter, setPendingInventoryFilter] = useState(null);

    // Receipt modal state (for UC07 - Receive Stock overview)
    const [receiptModal, setReceiptModal] = useState({ visible: false, product: null, transactions: [] });
    // Product details are shown using a dedicated full-screen route (state.screen = 'productDetails')
    // Sell modal state for quick sales from the list
    const [sellModal, setSellModal] = useState({ visible: false, product: null, qty: '', note: '' });
    const sellQtyInputRef = useRef(null);
    const [receiptQty, setReceiptQty] = useState('');
    const [receiptNotes, setReceiptNotes] = useState('');
    // Forgot password modal state
    const [forgotModal, setForgotModal] = useState({ visible: false, username: '', question: '', inputAnswer: '', newPassword: '' });
  
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    // Admin submenu visibility - admins must explicitly reveal admin-only entries
    const [showAdminMenu, setShowAdminMenu] = useState(false);
    // Side-menu inline search state
    const [menuSearchQuery, setMenuSearchQuery] = useState('');
    const menuSearchRef = useRef(null);
    const slideAnim = useRef(new Animated.Value(0)).current;
    
    // Menu category toggle states
    const [expandedMenuSections, setExpandedMenuSections] = useState({
        inventory: true,
        sales: true,
        monitoring: true,
        admin: false
    });

    useEffect(() => {
        if (!sellModal.visible) return;
        const timer = setTimeout(() => {
            try {
                sellQtyInputRef.current?.focus?.();
            } catch (_) {}
        }, 120);
        return () => clearTimeout(timer);
    }, [sellModal.visible]);
    
    // --- Data Loading and Initialization ---
    const loadData = useCallback(async () => {
        const db = dbRef.current; // Access the DB connection via ref
        if (state.isDbReady && db) {
            const products = await loadProductsFromDb(db);

            // load application config values from DB and expose them in state
            const cfgRows = await db.getAllAsync(`SELECT key, value FROM config;`);
            const activeCfg = {};
            (cfgRows || []).forEach(r => {
                if (!r.key) return;
                // Keep as strings but normalise some keys
                activeCfg[r.key] = r.value;
            });

            setState(prev => ({ 
                ...prev, 
                products,
                activeConfig: activeCfg,
            }));
            return products;
        }
        return [];
    }, [state.isDbReady]);

    useEffect(() => {
        // 1. Open and Initialize Database on startup
        const initDb = async () => {
            try {
                const db = await getDbConnection(); // Now properly awaits the async function
                dbRef.current = db; // Store connection in ref
                
                // Pass the connection object to initialize
                await initializeDatabase(db);
                setState(prev => ({ ...prev, isDbReady: true }));
                console.log('Database initialized successfully');
            } catch (error) {
                Alert.alert("DB Error", "Failed to initialize local database.");
                console.error('Database initialization error:', error);
            }
        };
        
        initDb();
    }, []); // Runs once on mount

    useEffect(() => {
        if (state.isDbReady) {
            // 2. Load data from DB once ready
            loadData();
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [state.isDbReady, loadData]); 

    useEffect(() => {
        if (!state.isLoggedIn) return;
        const hasToken = !!String(state.sessionToken || '').trim();
        const expiresAtMs = state.sessionExpiresAt ? new Date(state.sessionExpiresAt).getTime() : NaN;
        const isExpired = Number.isFinite(expiresAtMs) && Date.now() >= expiresAtMs;
        if (!hasToken || isExpired) {
            const reason = isExpired ? 'Your session expired. Please log in again.' : 'Session token missing. Please log in again.';
            setState(prev => ({
                ...prev,
                isLoggedIn: false,
                currentUser: null,
                screen: 'login',
                invalidatedSessionToken: prev.sessionToken || prev.invalidatedSessionToken,
                invalidatedAt: new Date().toISOString(),
                sessionToken: null,
                sessionIssuedAt: null,
                sessionExpiresAt: null,
            }));
            Alert.alert('Session Ended', reason);
        }
    }, [state.isLoggedIn, state.sessionToken, state.sessionExpiresAt]);

    // Hardware back handling (prevent app exit and navigate within the app)
    useEffect(() => {
        const onBackPress = () => {
            // Close open overlays/modals first
            if (isMenuOpen) { toggleMenu(true); return true; }
            if (receiptModal.visible) { closeReceiptOverview(); return true; }
            if (sellModal.visible) { closeSellModal(); return true; }
            if (forgotModal.visible) { closeForgotModal(); return true; }

            // If not logged in, stay on login screen (no app exit)
            if (!state.isLoggedIn) return true;

            // Navigate within the app instead of exiting
            if (state.screen === 'inventorySummary') return true;
            if (state.screen === 'inventoryList') { setScreen('inventorySummary'); return true; }
            if (state.screen === 'add' || state.screen === 'edit' || state.screen === 'productDetails') {
                setScreen('inventoryList');
                return true;
            }

            // Fallback: go to summary for any other screen
            setScreen('inventorySummary');
            return true;
        };

        const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
        return () => subscription.remove();
    }, [
        isMenuOpen,
        receiptModal.visible,
        sellModal.visible,
        forgotModal.visible,
        state.isLoggedIn,
        state.screen,
        toggleMenu,
        closeReceiptOverview,
        closeSellModal,
        closeForgotModal,
        setScreen
    ]);

    // Open a receipt overview modal for a product: fetch recent transactions and show current stock
    const openReceiptOverview = useCallback(async (productId) => {
        const db = dbRef.current;
        if (!db) return;
        try {
            const product = state.products.find(p => p.id === productId);
            // Fetch recent transactions for this product (last 10)
            let txs = [];
            try {
                txs = await db.getAllAsync(`SELECT * FROM stock_transactions WHERE product_id = ? ORDER BY timestamp DESC LIMIT 10;`, [productId]);
            } catch (e) {
                console.warn('Unable to read stock_transactions (may not exist yet):', e?.message || e);
                txs = [];
            }

            setReceiptModal({ visible: true, product, transactions: txs });
        } catch (e) {
            console.error('Failed to open receipt overview:', e);
        }
    }, [state.products]);

    const openSellModal = useCallback((product) => {
        setSellModal({ visible: true, product, qty: '0', note: '' });
    }, []);

    const openDetailsModal = useCallback((product) => {
        // Navigate to productDetails full-screen route instead of showing a pop-out modal
        setScreen('productDetails', product);
    }, [setScreen]);

    const closeSellModal = useCallback(() => {
        setSellModal({ visible: false, product: null, qty: '', note: '' });
    }, []);

    const handleConfirmSell = useCallback(async (productId, qty, note = '', options = {}) => {
        const { silent = false, skipReload = false, skipCloseModal = false } = options || {};
        // Recording a sale requires a logged-in Staff or Administrator
        if (!userHasAnyRole(state.currentUser, ['Administrator', 'Staff'])) {
            if (!silent) Alert.alert('Permission denied', 'You must be staff or admin to record a sale.');
            return { ok: false, error: 'permission' };
        }
        const db = dbRef.current;
        if (!db) {
            if (!silent) Alert.alert('Database Error', 'Local database not available.');
            return { ok: false, error: 'db' };
        }
        const product = state.products.find(p => p.id === productId);
        if (!product) {
            if (!silent) Alert.alert('Product not found', 'Unable to locate product.');
            return { ok: false, error: 'not_found' };
        }

        const q = Number(qty);
        if (Number.isNaN(q) || q <= 0) {
            if (!silent) Alert.alert('Invalid quantity', 'Enter a valid sold quantity.');
            return { ok: false, error: 'invalid_qty' };
        }
        if (product.quantity < q) {
            if (!silent) Alert.alert('Insufficient stock', `Only ${product.quantity} units available.`);
            return { ok: false, error: 'insufficient_stock' };
        }

        try {
            const saleId = uuid.v4();
            const now = new Date().toISOString();
            const unitPrice = Number(product.price || 0);
            const total = Number((unitPrice * q).toFixed(2));

            await db.withTransactionAsync(async () => {
                // Insert sale
                await db.runAsync(`INSERT INTO sales (id, timestamp, total, cashier, note, is_synced) VALUES (?, ?, ?, ?, ?, 0);`, [saleId, now, total, state.currentUser?.username || 'local', note || `Sale ${q} x ${product.name}`]);

                // Insert sale item
                const saleItemId = uuid.v4();
                await db.runAsync(`INSERT INTO sale_items (id, sale_id, product_id, quantity, price) VALUES (?, ?, ?, ?, ?);`, [saleItemId, saleId, productId, q, unitPrice]);

                // Update product quantity and mark unsynced
                const newQty = product.quantity - q;
                const txNote = `Sale (${q})`; 
                await db.runAsync(`UPDATE products SET quantity = ?, last_transaction_note = ?, updated_at = ?, is_synced = 0 WHERE id = ?;`, [newQty, txNote, now, productId]);

                // Persist stock transaction audit
                const txId = uuid.v4();
                await db.runAsync(`INSERT INTO stock_transactions (id, product_id, type, quantity_change, prev_quantity, new_quantity, note, timestamp, undone) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0);`, [txId, productId, 'SALE', -q, product.quantity, newQty, txNote, now]);

                // Persist undo entry for sale so it can be undone after restart
                try {
                    const undoId = uuid.v4();
                    const prevSnapshot = JSON.stringify({ prevQuantity: Number(product.quantity || 0), saleId });
                    await db.runAsync(`INSERT INTO undo_entries (id, product_id, type, prev_snapshot, tx_id, note, timestamp, undone) VALUES (?, ?, ?, ?, ?, ?, ?, 0);`, [undoId, productId, 'SALE', prevSnapshot, txId, txNote, now]);
                } catch (e) {
                    console.warn('Failed to persist undo entry for sale:', e?.message || e);
                }
            });

            // record lastStockChange for undo
            lastStockChangeRef.current[productId] = { prevQuantity: product.quantity, newQuantity: product.quantity - q, quantityChange: -q, note: `Sale (${q})`, timestamp: now };

            if (!skipReload) {
                await loadData();
            }
            if (!skipCloseModal) {
                closeSellModal();
            }
            if (!silent) {
                Alert.alert('Sale recorded', `Sold ${q} x ${product.name} for ${formatPrice(total)}.`, [{ text: 'OK' }]);
            }
            return { ok: true, total, qty: q, productName: product.name };
        } catch (e) {
            console.error('Failed to record quick sale:', e);
            if (!silent) Alert.alert('Error', 'Failed to record sale.');
            return { ok: false, error: 'save_failed' };
        }
    }, [state.products, state.currentUser, loadData, closeSellModal]);

    const closeReceiptOverview = useCallback(() => {
        setReceiptModal({ visible: false, product: null, transactions: [] });
    }, []);

    const openForgotModal = useCallback(async (usernamePrefill = '') => {
        const db = dbRef.current;
        let question = '';
        try {
            if (db && usernamePrefill) {
                const row = await db.getFirstAsync(`SELECT security_question FROM users WHERE username = ?;`, [usernamePrefill]);
                question = row?.security_question || '';
            }
        } catch (e) {
            console.warn('Error fetching security question:', e?.message || e);
        }
        setForgotModal({ visible: true, username: usernamePrefill, question, inputAnswer: '', newPassword: '' });
    }, []);

    const closeForgotModal = useCallback(() => setForgotModal({ visible: false, username: '', question: '', inputAnswer: '', newPassword: '' }), []);

    const handleForgotReset = useCallback(async () => {
        const db = dbRef.current;
        const { username, inputAnswer, newPassword } = forgotModal;
        if (!username) { Alert.alert('Missing Username', 'Enter your username.'); return; }
        if (!newPassword || newPassword.length < 4) { Alert.alert('Weak Password', 'Enter a new password (min 4 chars).'); return; }
        try {
            if (db) {
                const row = await db.getFirstAsync(`SELECT security_answer FROM users WHERE username = ?;`, [username]);
                if (!row) { Alert.alert('User Not Found', 'No such user exists.'); return; }
                const stored = (row.security_answer || '').toString().trim().toLowerCase();
                const provided = (inputAnswer || '').toString().trim().toLowerCase();
                if (stored && provided && stored === provided) {
                    await db.runAsync(`UPDATE users SET password = ? WHERE username = ?;`, [newPassword, username]);
                    Alert.alert('Password Reset', 'Your password has been updated locally.');
                    closeForgotModal();
                    return;
                } else {
                    Alert.alert('Incorrect Answer', 'The security answer does not match.');
                    return;
                }
            } else {
                Alert.alert('Offline Error', 'Database not initialized.');
            }
        } catch (e) {
            console.error('Forgot password failed:', e);
            Alert.alert('Error', 'Failed to reset password.');
        }
    }, [forgotModal, closeForgotModal]);

    // Handler to record a receive (from receipt modal)
    const handleReceiveFromOverview = useCallback(async (productId, qty, notes) => {
        // Delegate to existing stock transaction handler (type RECEIPT)
        await handleStockTransaction(productId, 'RECEIPT', qty, false, notes || 'Received via Receipt Overview');
        // Refresh modal transactions
        closeReceiptOverview();
    }, [handleStockTransaction, closeReceiptOverview]);

    // --- Menu Handlers (from DRAFT 1) ---
    const toggleMenu = (forceClose = false) => {
        const isOpen = forceClose ?
            false : !isMenuOpen;
        setIsMenuOpen(isOpen);
        Animated.timing(slideAnim, {
            toValue: isOpen ? 1 : 0,
            duration: 300,
            useNativeDriver: true,
        }).start();
    };

    const menuTranslate = slideAnim.interpolate({ 
        inputRange: [0, 1], 
        outputRange: [-MENU_SLIDE_WIDTH, 0], 
    });
    // Backdrop opacity follows slide animation for a smoother dim effect
    const menuBackdropOpacity = slideAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 0.6] });

    // Pre-compute menu counters so we can render them in the menu header cleanly
    const _menu_totalCount = (state.products || []).length || 0;
    const _menu_lowStockCount = (state.products || []).filter(p => Number(p.quantity || 0) <= 5 && Number(p.is_deleted || 0) === 0).length;

    const setScreen = (newScreen, product = null) => { 
        // Guard: Only administrators may open user management
        if (newScreen === 'users' && state.currentUser?.role !== 'Administrator') {
            Alert.alert('Access denied', 'Only administrators can access User Accounts.');
            return;
        }
        // Normal navigation: set the active screen and selected product
        // productDetails is now a first-class full-screen route
        if (newScreen === 'productDetails') {
            setState(prev => ({ ...prev, screen: 'productDetails', selectedProduct: product }));
            if (state.isLoggedIn && isMenuOpen) { toggleMenu(true); }
            return;
        }
        if (newScreen === 'inventoryList' && product && typeof product === 'object' && product.filter) {
            const nextFilter = String(product.filter || '').toUpperCase();
            const normalizedFilter = nextFilter === 'LOW-STOCK' ? 'LOW' : nextFilter;
            setPendingInventoryFilter(normalizedFilter || null);
            setState(prev => ({ ...prev, screen: 'inventoryList', selectedProduct: null }));
            if (state.isLoggedIn && isMenuOpen) {
                toggleMenu(true);
            }
            return;
        }
        setState(prev => ({ ...prev, screen: newScreen, selectedProduct: product })); 
        // Only close menu if we are authenticated and it's currently open 
        if (state.isLoggedIn && isMenuOpen) { 
            toggleMenu(true); 
        } 
    };

    // ╔═══════════════════════════════════════════════════════════════════════════════╗
    // ║  KEY HANDLERS SECTION - Core Business Logic                                  ║
    // ║                                                                               ║
    // ║  These handlers manage all major app operations:                             ║
    // ║  • Sync (cloud)                                                              ║
    // ║  • Login / Authentication                                                     ║
    // ║  • Stock Operations (RESTOCK, SELL, COUNT, DAMAGED)                          ║
    // ║  • Product Management (Add, Edit, Delete)                                    ║
    // ║  • Batch Operations                                                          ║
    // ║  • Modal management (Receipt, Sell, Forgot Password)                         ║
    // ╚═══════════════════════════════════════════════════════════════════════════════╝

    // --- Auth Logic (from DRAFT 1) ---
    const handleLogin = async (username, password) => {
        // Prevent re-entrant / double submissions
        if (state.isLoggingIn) return;
        // Dismiss keyboard immediately so the UI doesn't jitter
        try { Keyboard.dismiss(); } catch (_) {}
        setState(prev => ({ ...prev, isLoggingIn: true }));
        const db = dbRef.current;
            try {
                if (db) {
                    const row = await db.getFirstAsync(`SELECT username, password, role FROM users WHERE username = ?;`, [username]);
                    if (row) {
                        const stored = String(row.password || '');
                        const isHashed = stored.length === 64 && /^[0-9a-f]+$/.test(stored);
                        if (isHashed) {
                            const hashedInput = await hashPassword(password);
                            if (hashedInput === stored) {
                                const issuedAt = new Date().toISOString();
                                const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
                                const sessionToken = createSessionToken();
                                const user = { username: row.username, role: row.role };
                                setState(prev => ({
                                    ...prev,
                                    isLoggedIn: true,
                                    currentUser: user,
                                    screen: 'inventorySummary',
                                    isLoggingIn: false,
                                    sessionToken,
                                    sessionIssuedAt: issuedAt,
                                    sessionExpiresAt: expiresAt,
                                    invalidatedSessionToken: null,
                                    invalidatedAt: null,
                                }));
                                return;
                            } else {
                                setState(prev => ({ ...prev, isLoggingIn: false }));
                                Alert.alert('Login Failed', 'Invalid Credentials.');
                                return;
                            }
                        } else {
                            // Legacy plaintext password: accept it but migrate to hashed form
                            if (stored === password) {
                                try {
                                    const newHash = await hashPassword(password);
                                    await db.runAsync(`UPDATE users SET password = ? WHERE username = ?;`, [newHash, username]);
                                } catch (e) { /* non-fatal */ }
                                const issuedAt = new Date().toISOString();
                                const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
                                const sessionToken = createSessionToken();
                                const user = { username: row.username, role: row.role };
                                setState(prev => ({
                                    ...prev,
                                    isLoggedIn: true,
                                    currentUser: user,
                                    screen: 'inventorySummary',
                                    isLoggingIn: false,
                                    sessionToken,
                                    sessionIssuedAt: issuedAt,
                                    sessionExpiresAt: expiresAt,
                                    invalidatedSessionToken: null,
                                    invalidatedAt: null,
                                }));
                                return;
                            } else {
                                setState(prev => ({ ...prev, isLoggingIn: false }));
                                Alert.alert('Login Failed', 'Invalid Credentials. (Try admin/password123 or staff/staffpass)');
                                return;
                            }
                        }
                    }
                }

            // Fallback to mock users if DB not available or user not found
            const user = MOCK_USERS.find(u => u.username === username && u.password === password);
            if (user) {
                const issuedAt = new Date().toISOString();
                const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
                const sessionToken = createSessionToken();
                setState(prev => ({
                    ...prev,
                    isLoggedIn: true,
                    currentUser: user,
                    screen: 'inventorySummary',
                    isLoggingIn: false,
                    sessionToken,
                    sessionIssuedAt: issuedAt,
                    sessionExpiresAt: expiresAt,
                    invalidatedSessionToken: null,
                    invalidatedAt: null,
                }));
            } else {
                setState(prev => ({ ...prev, isLoggingIn: false }));
                Alert.alert('Login Failed', 'Invalid Credentials. (Try admin/password123 or staff/staffpass)');
            }
        } catch (e) {
            console.error('Login error:', e);
            setState(prev => ({ ...prev, isLoggingIn: false }));
            Alert.alert('Login Error', 'An error occurred during login.');
        }
    };

    const handleLogout = () => { 
        Alert.alert( 
            "Confirm Logout", 
            "Are you sure you want to log out?", 
            [ 
                { text: "Cancel", style: "cancel" }, 
                { text: "Yes, Log Out", onPress: () => setState(prev => ({ 
                    ...prev, 
                    isLoggedIn: false, 
                    currentUser: null, 
                    screen: 'login',
                    invalidatedSessionToken: prev.sessionToken || prev.invalidatedSessionToken,
                    invalidatedAt: new Date().toISOString(),
                    sessionToken: null,
                    sessionIssuedAt: null,
                    sessionExpiresAt: null,
                })) } 
            ] 
        ); 
    };

    // --- CRUD Operations (NOW ASYNCHRONOUS DB OPERATIONS) ---

    const handleAddProduct = useCallback(async (data) => {
        // Permission check: creation allowed for Staff and Administrators (case-insensitive)
        if (!userHasAnyRole(state.currentUser, ['Administrator', 'Staff'])) {
            Alert.alert('Permission denied', 'You do not have permission to add products.');
            return;
        }
        const db = dbRef.current;
        if (!db) return;
        try {
            const newId = uuid.v4(); // Generate UUID for the new record
            const timestamp = new Date().toISOString();
            
            const productToInsert = {
                id: newId,
                name: data.name,
                price: data.price,
                quantity: data.quantity,
                sku: String(data?.sku || '').trim() || null,
                category: data.category || DEFAULT_CATEGORY,
                expiration_date: data.expiration_date || null,
                last_transaction_note: 'New Product Added',
                updated_at: timestamp,
                is_synced: 0, // Mark as unsynced
                is_deleted: 0,
            };

            // Basic validation
            if (Number.isNaN(Number(data.price)) || Number(data.price) < 0) {
                Alert.alert('Invalid price', 'Price must be a non-negative number.');
                return;
            }
            if (Number.isNaN(Number(data.quantity)) || Number(data.quantity) < 0) {
                Alert.alert('Invalid quantity', 'Quantity must be a non-negative integer.');
                return;
            }

            await db.runAsync(
                `INSERT INTO products (id, name, price, quantity, sku, category, expiration_date, last_transaction_note, updated_at, is_synced, is_deleted) 
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
                [
                    productToInsert.id, productToInsert.name, productToInsert.price,
                    productToInsert.quantity, productToInsert.sku, productToInsert.category, productToInsert.expiration_date,
                    productToInsert.last_transaction_note, productToInsert.updated_at, productToInsert.is_synced, productToInsert.is_deleted
                ]
            );

            // Reload UI data to show the new product
            await loadData();

            Alert.alert(
                "Success", 
                `Product '${data.name}' added locally.`, 
                [{ text: "OK", onPress: () => setScreen('inventoryList') }]
            );
        } catch (error) {
            console.error('Failed to add product to DB:', error);
            Alert.alert("Error", "Failed to add product. Please try again.");
        }
    }, [loadData, state.currentUser]);


    const handleEditProduct = useCallback(async (editedData) => {
        // Only Staff or Administrators can edit product masters
        if (!userHasAnyRole(state.currentUser, ['Administrator', 'Staff'])) {
            Alert.alert('Permission denied', 'You do not have permission to edit product details.');
            return;
        }
        const db = dbRef.current;
        if (!db) return;
        try {
            const timestamp = new Date().toISOString();
            // Basic validation
            if (Number.isNaN(Number(editedData.price)) || Number(editedData.price) < 0) {
                Alert.alert('Invalid price', 'Price must be a non-negative number.');
                return;
            }
            if (Number.isNaN(Number(editedData.quantity)) || Number(editedData.quantity) < 0) {
                Alert.alert('Invalid quantity', 'Quantity must be a non-negative integer.');
                return;
            }
            const note = `Manual Edit (${new Date().toLocaleTimeString()})`;


            // Record previous data to allow undo of the edit (in-memory)
            try {
                const prevProduct = state.products.find(p => p.id === editedData.id);
                if (prevProduct) {
                    lastEditRef.current[editedData.id] = {
                        prevData: { name: prevProduct.name, price: prevProduct.price, quantity: prevProduct.quantity, category: prevProduct.category || null, expiration_date: prevProduct.expiration_date || null },
                        newData: { name: editedData.name, price: editedData.price, quantity: editedData.quantity, category: editedData.category || DEFAULT_CATEGORY, expiration_date: editedData.expiration_date || null },
                        note,
                        timestamp
                    };
                }
            } catch (e) {
                console.warn('Failed to record last edit for undo:', e);
            }

            const prevProduct = state.products.find(p => p.id === editedData.id);
            const immutableSku = String(prevProduct?.sku || '').trim();
            const requestedSku = String(editedData?.sku || '').trim();
            const nextSku = immutableSku || (requestedSku || null);

            await db.runAsync(
                `UPDATE products 
                 SET name = ?, price = ?, quantity = ?, sku = ?, category = ?, expiration_date = ?, last_transaction_note = ?, updated_at = ?, is_synced = 0 
                 WHERE id = ?;`,
                [
                    editedData.name, editedData.price, editedData.quantity, nextSku, editedData.category || DEFAULT_CATEGORY, editedData.expiration_date || null, note, 
                    timestamp, editedData.id
                ]
            );

            // Persist undo entry for this edit so it can be reverted after restart
            try {
                const undoId = uuid.v4();
                const prevSnapshot = JSON.stringify(lastEditRef.current[editedData.id]?.prevData || {});
                await db.runAsync(`INSERT INTO undo_entries (id, product_id, type, prev_snapshot, tx_id, note, timestamp, undone) VALUES (?, ?, ?, ?, ?, ?, ?, 0);`, [undoId, editedData.id, 'EDIT', prevSnapshot, null, note, timestamp]);
            } catch (e) {
                console.warn('Failed to persist edit undo entry:', e?.message || e);
            }

            // Reload UI data
            await loadData();
            
            Alert.alert("Success", `Product '${editedData.name}' updated locally.`);
            setScreen('inventoryList');
        } catch (error) {
            console.error('Failed to update product in DB:', error);
            Alert.alert("Error", "Failed to update product. Please try again.");
        }
    }, [loadData, state.currentUser]);

    // Clear expiration_date for a product (mark as unexpired)
    const handleClearExpiration = useCallback(async (productId) => {
        const db = dbRef.current;
        if (!db) return;
        try {
            const timestamp = new Date().toISOString();
            await db.runAsync(
                `UPDATE products SET expiration_date = NULL, is_synced = 0, updated_at = ? WHERE id = ?;`,
                [timestamp, productId]
            );
            await loadData();
            Alert.alert('Success', 'Expiration cleared for the product.');
        } catch (e) {
            console.error('Failed to clear expiration:', e);
            Alert.alert('Error', 'Unable to clear expiration.');
        }
    }, [loadData, state.currentUser]);


    const handleDeleteProduct = useCallback(async (productId, productName) => {
        // Only Administrator and Staff can mark products for deletion
        if (!userHasAnyRole(state.currentUser, ['Administrator', 'Staff'])) {
            Alert.alert('Permission denied', 'You do not have permission to delete products.');
            return;
        }
        if (!productId) {
            Alert.alert('Delete Failed', 'Missing product ID. Please try again.');
            return;
        }
        const db = dbRef.current;
        if (!db) return;
        try {
            const timestamp = new Date().toISOString();
            const note = `Marked for Deletion (${new Date().toLocaleTimeString()})`;

            // Soft delete: Mark as deleted and unsynced
            await db.runAsync(
                `UPDATE products 
                 SET is_deleted = 1, is_synced = 0, last_transaction_note = ?, updated_at = ? 
                 WHERE id = ?;`,
                [note, timestamp, productId]
            );

            // Keep UI responsive even before DB reload completes.
            setState(prev => ({
                ...prev,
                products: (prev.products || []).filter(p => p.id !== productId)
            }));

            // Reload UI data (will filter out is_deleted=1 records)
            await loadData();
            
            Alert.alert("Deleted", `Product '${productName}' has been deleted.`);
            setScreen('inventoryList');
        } catch (error) {
            console.error('Failed to delete product in DB:', error);
            Alert.alert("Error", "Failed to delete product. Please try again.");
        }
    }, [loadData, setScreen, state.currentUser]);


    const handleStockTransaction = useCallback(async (productId, type, quantityNum, isCount, notes, opts = {}) => {
        /**
         * HANDLE STOCK TRANSACTION
         * 
         * Processes single-product stock operations with full audit trail.
         * 
         * @param {string} productId    - ID of the product to update
         * @param {string} type         - Transaction type (RECEIPT, SALES, etc.)
         * @param {number} quantityNum  - Qty to add/set (sign doesn't matter, logic handles it)
         * @param {boolean} isCount     - TRUE = set exact count; FALSE = add to current qty
         * @param {string} notes        - User-entered notes/reason for change
         * @param {object} opts         - Optional flags (e.g., { isAdjustment: true })
         * 
         * FLOW:
         * 1. Verify user has Staff or Admin role (permission check)
         * 2. Find product in state
         * 3. Calculate new quantity (if isCount: set exact value; else: add to current)
         * 4. Update products table + set is_synced = 0
         * 5. Insert audit row in stock_transactions table
         * 6. Save last change to ref for undo capability
         * 7. Reload data and alert user
         * 
         * DATABASE UPDATES:
         * - products.quantity, .last_transaction_note, .updated_at, .is_synced
         * - stock_transactions: INSERT new row with type, qty change, before/after values
         */
        // Stock operations require Staff or Administrator privileges
        if (!userHasAnyRole(state.currentUser, ['Administrator', 'Staff'])) {
            Alert.alert('Permission denied', 'You do not have permission to modify stock.');
            return;
        }
        const db = dbRef.current;
        if (!db) return;
        try {
            const product = state.products.find(p => p.id === productId);
            if (!product) throw new Error('Product not found for transaction.');
            
            let newQuantity;
            if (isCount) {
                newQuantity = quantityNum; // Stock Count sets the quantity directly
            } else {
                newQuantity = product.quantity + quantityNum; // RECEIPT adds quantity
            }

            // Validation: prevent negative resulting quantity
            if (!Number.isFinite(Number(newQuantity)) || Number(newQuantity) < 0) {
                Alert.alert('Invalid operation', 'Resulting quantity would be negative. Operation aborted.');
                return;
            }

            const transactionNote = notes.trim() || 'Stock update';
            const timestamp = new Date().toISOString();

            // Update DB record
            await db.runAsync(
                `UPDATE products 
                 SET quantity = ?, last_transaction_note = ?, updated_at = ?, is_synced = 0 
                 WHERE id = ?;`,
                [newQuantity, transactionNote, timestamp, productId]
            );

            // Persist stock transaction audit row for all adjustment paths and save undo entry
            try {
                const txId = uuid.v4();
                const normalizedType = isCount ? 'COUNT' : (type || 'ADJUSTMENT');
                const qtyChange = newQuantity - Number(product.quantity || 0);
                await db.runAsync(
                    `INSERT INTO stock_transactions (id, product_id, type, quantity_change, prev_quantity, new_quantity, note, timestamp, undone) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0);`,
                    [txId, productId, normalizedType, qtyChange, Number(product.quantity || 0), newQuantity, transactionNote, timestamp]
                );

                // Persist undo entry so undo can survive app restart
                try {
                    const undoId = uuid.v4();
                    const prevSnapshot = JSON.stringify({ prevQuantity: Number(product.quantity || 0) });
                    await db.runAsync(`INSERT INTO undo_entries (id, product_id, type, prev_snapshot, tx_id, note, timestamp, undone) VALUES (?, ?, ?, ?, ?, ?, ?, 0);`, [undoId, productId, normalizedType, prevSnapshot, txId, transactionNote, timestamp]);
                } catch (e) {
                    console.warn('Failed to persist undo entry for stock transaction:', e?.message || e);
                }
            } catch (e) {
                console.warn('Failed to write stock transaction audit row:', e?.message || e);
            }

            // Record last stock change for undo capability (in-memory)
            try {
                lastStockChangeRef.current[productId] = {
                    prevQuantity: product.quantity,
                    newQuantity,
                    quantityChange: newQuantity - product.quantity,
                    note: transactionNote,
                    timestamp
                };
            } catch (e) {
                console.warn('Failed to record last stock change for undo:', e);
            }

            // Reload UI data
            await loadData();

            if (opts?.skipAlert !== true) {
                Alert.alert("Success", `Stock updated successfully.`);
            }
            // Only navigate back to inventory list if the caller allows it (default behavior)
            if (!opts || opts.navigateToInventory !== false) {
                setScreen('inventoryList');
            }
        } catch (error) {
            console.error('Failed to handle stock transaction in DB:', error);
            Alert.alert("Error", "Failed to execute stock transaction. Please try again.");
        }
    }, [state.products, loadData, state.currentUser]);

    const handleBatchRestock = useCallback(async ({ items, batchName = '', batchNote = '', mode = 'RESTOCK', expirationDate = null }) => {
        // Stock operations require Staff or Administrator privileges
        if (!userHasAnyRole(state.currentUser, ['Administrator', 'Staff'])) {
            Alert.alert('Permission denied', 'You do not have permission to modify stock.');
            return { success: false };
        }
        const db = dbRef.current;
        if (!db) {
            Alert.alert('Database Error', 'Local database not available.');
            return { success: false };
        }
        const operationMode = ['DAMAGED', 'EXPIRY'].includes(mode) ? mode : 'RESTOCK';
        const validItems = operationMode === 'EXPIRY'
            ? (items || []).filter(i => !!i?.productId)
            : (items || []).filter(i => {
                const q = Number(i.quantity);
                return q > 0;
            });
        if (validItems.length === 0) {
            Alert.alert('Nothing to apply', 'Enter at least one quantity to apply.');
            return { success: false };
        }

        if (operationMode === 'EXPIRY' && !String(expirationDate || '').trim()) {
            Alert.alert('Expiry required', 'Set an expiry date before applying expiry updates.');
            return { success: false };
        }

        const timestamp = new Date().toISOString();
        const notePrefix = batchName ? `Batch ${batchName}` : operationMode === 'DAMAGED' ? 'Batch Damaged' : operationMode === 'EXPIRY' ? 'Batch Expiry' : 'Batch Restock';
        let processed = 0;

        if (operationMode === 'DAMAGED') {
            const insufficient = [];
            validItems.forEach(item => {
                const product = state.products.find(p => p.id === item.productId);
                const qty = Number(item.quantity) || 0;
                if (!product) return;
                const prevQty = Number(product.quantity || 0);
                if (qty > prevQty) insufficient.push(product.name || product.id);
            });
            if (insufficient.length > 0) {
                Alert.alert('Insufficient stock', `Damaged quantities exceed stock for: ${insufficient.slice(0, 5).join(', ')}${insufficient.length > 5 ? '…' : ''}`);
                return { success: false };
            }
        }

        try {
            await db.withTransactionAsync(async () => {
                for (const item of validItems) {
                    const product = state.products.find(p => p.id === item.productId);
                    if (!product) continue;
                    const qty = Number(item.quantity) || 0;
                    if (operationMode !== 'EXPIRY' && qty <= 0) continue;

                    const prevQty = Number(product.quantity || 0);
                    const newQty = operationMode === 'DAMAGED' ? prevQty - qty : operationMode === 'EXPIRY' ? prevQty : prevQty + qty;
                    const expirySegment = '';
                    const note = operationMode === 'DAMAGED'
                        ? `${notePrefix} • Loss (-${qty})${batchNote ? ` • ${batchNote}` : ''}`
                        : operationMode === 'EXPIRY'
                            ? `${notePrefix}${batchNote ? ` • ${batchNote}` : ''} • Exp: ${expirationDate}`
                        : `${notePrefix} (+${qty})${batchNote ? ` • ${batchNote}` : ''}${expirySegment}`;

                    if (operationMode === 'EXPIRY') {
                        await db.runAsync(
                            `UPDATE products SET expiration_date = ?, last_transaction_note = ?, updated_at = ?, is_synced = 0 WHERE id = ?;`,
                            [expirationDate, note, timestamp, product.id]
                        );
                    } else {
                        await db.runAsync(
                            `UPDATE products SET quantity = ?, last_transaction_note = ?, updated_at = ?, is_synced = 0 WHERE id = ?;`,
                            [newQty, note, timestamp, product.id]
                        );
                    }

                    // Record audit transaction (if table exists)
                    try {
                        const txId = uuid.v4();
                        const txType = operationMode === 'DAMAGED' ? 'DAMAGED' : operationMode === 'EXPIRY' ? 'EXPIRY_UPDATE' : 'RECEIPT';
                        const qtyChange = operationMode === 'EXPIRY' ? 0 : newQty - prevQty;
                        await db.runAsync(
                            `INSERT INTO stock_transactions (id, product_id, type, quantity_change, prev_quantity, new_quantity, note, timestamp, undone) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0);`,
                            [txId, product.id, txType, qtyChange, prevQty, newQty, note, timestamp]
                        );

                        // Persist undo entry for each batch item so undos survive restart
                        try {
                            const undoId = uuid.v4();
                            const prevSnapshot = JSON.stringify({ prevQuantity: prevQty });
                            await db.runAsync(`INSERT INTO undo_entries (id, product_id, type, prev_snapshot, tx_id, note, timestamp, undone) VALUES (?, ?, ?, ?, ?, ?, ?, 0);`, [undoId, product.id, txType, prevSnapshot, txId, note, timestamp]);
                        } catch (e) {
                            console.warn('Failed to persist batch undo entry:', e?.message || e);
                        }

                        if (operationMode === 'DAMAGED') {
                            const lossId = uuid.v4();
                            await db.runAsync(
                                `INSERT INTO loss_records (id, product_id, quantity, reason, timestamp, source_tx_id, created_by, undone) VALUES (?, ?, ?, ?, ?, ?, ?, 0);`,
                                [lossId, product.id, qty, note, timestamp, txId, state.currentUser?.username || 'local']
                            );
                        }
                    } catch (e) {
                        console.warn('Failed to insert stock transaction (table may be missing):', e?.message || e);
                    }

                    // Track for undo (per product)
                    try {
                        lastStockChangeRef.current[product.id] = {
                            prevQuantity: prevQty,
                            newQuantity: newQty,
                            quantityChange: newQty - prevQty,
                            note,
                            timestamp
                        };
                    } catch (e) {
                        console.warn('Failed to record last stock change for batch:', e);
                    }
                    processed += 1;
                }
            });

            await loadData();
            Alert.alert('Batch update complete', `Updated ${processed} product${processed !== 1 ? 's' : ''}.`);
            return { success: true };
        } catch (e) {
            console.error('Batch stocking failed:', e);
            Alert.alert('Error', 'Failed to apply batch stocking.');
            return { success: false };
        }
    }, [state.products, state.currentUser, loadData]);

    // Undo last stock change for a product (if available)
    const handleUndoStock = useCallback(async (productId) => {
        const db = dbRef.current;
        if (!db) return;
        // Try in-memory ref first, otherwise fall back to persisted undo_entries
        let last = lastStockChangeRef.current[productId];
        let persisted = null;
        try {
            if (!last) {
                persisted = await db.getFirstAsync(`SELECT * FROM undo_entries WHERE product_id = ? AND undone = 0 ORDER BY timestamp DESC LIMIT 1;`, [productId]);
                if (persisted) {
                    try {
                        const snap = JSON.parse(persisted.prev_snapshot || '{}');
                        last = { prevQuantity: snap.prevQuantity ?? null, timestamp: persisted.timestamp, note: persisted.note || `Undo ${persisted.type}` };
                    } catch (_) {
                        last = { prevQuantity: null, timestamp: persisted.timestamp, note: persisted.note || `Undo ${persisted.type}` };
                    }
                }
            }
        } catch (e) {
            console.warn('Failed to query undo_entries for undo:', e?.message || e);
        }

        if (!last || last.prevQuantity === undefined || last.prevQuantity === null) {
            Alert.alert('Nothing to undo', 'No recent stock change found for this product.');
            return;
        }

        try {
            const timestamp = new Date().toISOString();
            const undoNote = `Undo: Reverted ${last.quantityChange >= 0 ? '+'+last.quantityChange : last.quantityChange} change. Original note: ${last.note}`;

            await db.runAsync(
                `UPDATE products SET quantity = ?, last_transaction_note = ?, updated_at = ?, is_synced = 0 WHERE id = ?;`,
                [last.prevQuantity, undoNote, timestamp, productId]
            );

            // Mark corresponding stock transaction(s) and undo_entries as undone if we have persisted entry
            try {
                if (persisted && persisted.tx_id) {
                    await db.runAsync(`UPDATE stock_transactions SET undone = 1 WHERE id = ?;`, [persisted.tx_id]);
                    await db.runAsync(`UPDATE undo_entries SET undone = 1 WHERE id = ?;`, [persisted.id]);
                } else {
                    await db.runAsync(`UPDATE stock_transactions SET undone = 1 WHERE product_id = ? AND timestamp = ? AND undone = 0;`, [productId, last.timestamp]);
                }
            } catch (e) {
                console.warn('Failed to mark stock transaction/undo entry as undone:', e?.message || e);
            }

            // Clear the in-memory last change if present
            try { delete lastStockChangeRef.current[productId]; } catch (_) {}

            await loadData();
            Alert.alert('Undo Successful', `Reverted last stock change for product ID ${productId}.`);
        } catch (e) {
            console.error('Failed to undo stock change:', e);
            Alert.alert('Error', 'Failed to undo stock change.');
        }
    }, [loadData]);

    // Undo last product edit (revert name/price/quantity to previous values)
    const handleUndoEdit = useCallback(async (productId) => {
        const db = dbRef.current;
        if (!db) return;
        // Prefer in-memory edit ref; otherwise consult persisted undo_entries
        let lastEdit = lastEditRef.current[productId];
        let persisted = null;
        try {
            if (!lastEdit) {
                persisted = await db.getFirstAsync(`SELECT * FROM undo_entries WHERE product_id = ? AND type = 'EDIT' AND undone = 0 ORDER BY timestamp DESC LIMIT 1;`, [productId]);
                if (persisted) {
                    try {
                        const snap = JSON.parse(persisted.prev_snapshot || '{}');
                        lastEdit = { prevData: snap, note: persisted.note || 'Undo Edit' };
                    } catch (_) {
                        lastEdit = { prevData: {}, note: persisted.note || 'Undo Edit' };
                    }
                }
            }
        } catch (e) {
            console.warn('Failed to query undo_entries for edit undo:', e?.message || e);
        }

        if (!lastEdit || !lastEdit.prevData) {
            Alert.alert('Nothing to undo', 'No recent edit found for this product.');
            return;
        }

        try {
            const { prevData } = lastEdit;
            const timestamp = new Date().toISOString();
            const undoNote = `Undo Edit: Restored previous values. Original note: ${lastEdit.note}`;

            await db.runAsync(
                `UPDATE products SET name = ?, price = ?, quantity = ?, category = ?, last_transaction_note = ?, updated_at = ?, is_synced = 0 WHERE id = ?;`,
                [prevData.name, prevData.price, prevData.quantity, prevData.category || null, undoNote, timestamp, productId]
            );

            // Mark persisted undo entry as used
            try {
                if (persisted && persisted.id) {
                    await db.runAsync(`UPDATE undo_entries SET undone = 1 WHERE id = ?;`, [persisted.id]);
                }
            } catch (e) {
                console.warn('Failed to mark undo_entries as undone for edit:', e?.message || e);
            }

            // Clear in-memory edit
            try { delete lastEditRef.current[productId]; } catch (_) {}

            await loadData();
            Alert.alert('Undo Successful', `Reverted last edit for product ID ${productId}.`);
        } catch (e) {
            console.error('Failed to undo product edit:', e);
            Alert.alert('Error', 'Failed to undo product edit.');
        }
    }, [loadData]);

    // Undo last DAMAGED transaction for a product
    const handleUndoDamaged = useCallback(async (productId) => {
        if (!userHasAnyRole(state.currentUser, ['Administrator', 'Staff'])) {
            Alert.alert('Permission denied', 'You do not have permission to undo damaged records.');
            return;
        }

        const db = dbRef.current;
        if (!db) return;

        try {
            const product = state.products.find(p => p.id === productId);
            if (!product) {
                Alert.alert('Product not found', 'Unable to locate this product.');
                return;
            }

            const lastDamagedTx = await db.getFirstAsync(
                `SELECT id, quantity_change, prev_quantity, new_quantity, note, timestamp
                 FROM stock_transactions
                 WHERE product_id = ? AND type = 'DAMAGED' AND undone = 0
                 ORDER BY timestamp DESC
                 LIMIT 1;`,
                [productId]
            );

            if (!lastDamagedTx) {
                Alert.alert('Nothing to undo', 'No pending damaged transaction found for this product.');
                return;
            }

            const prevQty = Number(lastDamagedTx.prev_quantity);
            const newQty = Number(lastDamagedTx.new_quantity);
            const qtyChange = Number(lastDamagedTx.quantity_change || 0);
            const currentQty = Number(product.quantity || 0);

            let restoredQty = Number.isFinite(prevQty)
                ? prevQty
                : Number.isFinite(newQty)
                    ? newQty - qtyChange
                    : currentQty - qtyChange;

            if (!Number.isFinite(restoredQty) || restoredQty < 0) {
                restoredQty = currentQty;
            }

            const timestamp = new Date().toISOString();
            const restoredUnits = Math.max(0, restoredQty - currentQty);
            const undoNote = `Undo Damaged (+${restoredUnits}) • Reverted: ${String(lastDamagedTx.note || 'Damaged adjustment')}`;

            await db.withTransactionAsync(async () => {
                await db.runAsync(
                    `UPDATE products SET quantity = ?, last_transaction_note = ?, updated_at = ?, is_synced = 0 WHERE id = ?;`,
                    [restoredQty, undoNote, timestamp, productId]
                );

                await db.runAsync(
                    `UPDATE stock_transactions SET undone = 1 WHERE id = ?;`,
                    [lastDamagedTx.id]
                );

                try {
                    await db.runAsync(
                        `UPDATE loss_records SET undone = 1 WHERE id = (
                            SELECT id FROM loss_records
                            WHERE product_id = ? AND source_tx_id = ? AND undone = 0
                            ORDER BY timestamp DESC
                            LIMIT 1
                        );`,
                        [productId, lastDamagedTx.id]
                    );
                } catch (e) {
                    console.warn('Failed to mark loss record as undone:', e?.message || e);
                }

                const undoTxId = uuid.v4();
                await db.runAsync(
                    `INSERT INTO stock_transactions (id, product_id, type, quantity_change, prev_quantity, new_quantity, note, timestamp, undone) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0);`,
                    [undoTxId, productId, 'DAMAGED_UNDO', restoredQty - currentQty, currentQty, restoredQty, undoNote, timestamp]
                );
            });

            try {
                delete lastStockChangeRef.current[productId];
            } catch (_) {}

            await loadData();
            Alert.alert('Undo Successful', `Restored ${restoredUnits} unit${restoredUnits === 1 ? '' : 's'} for ${product.name}.`);
        } catch (e) {
            console.error('Failed to undo damaged transaction:', e);
            Alert.alert('Error', 'Failed to undo damaged transaction.');
        }
    }, [state.products, state.currentUser, loadData]);

    const forceRelogin = useCallback((reason = 'session_refresh') => {
        setState(prev => ({
            ...prev,
            isLoggedIn: false,
            currentUser: null,
            screen: 'login',
            invalidatedSessionToken: prev.sessionToken || prev.invalidatedSessionToken,
            invalidatedAt: new Date().toISOString(),
            sessionToken: null,
            sessionIssuedAt: null,
            sessionExpiresAt: null,
            reloginReason: reason,
        }));
    }, []);


    // --- Render Logic (from DRAFT 1) ---
    const renderScreen = () => { 
        if (!state.isDbReady) {
            return (
                <View style={styles.fullScreenCenter}>
                    <Text style={{ fontSize: 20, color: DARK_BLUE }}>
                        <Ionicons name="refresh" size={20} /> Initializing Database...
                    </Text>
                </View>
            );
        }

        if (!state.isLoggedIn || !state.sessionToken) { 
            return <LoginScreen handleLogin={handleLogin} openForgot={openForgotModal} isLoggingIn={state.isLoggingIn} language={state.activeConfig?.language || 'en'} />; 
        } 
        
        switch (state.screen) { 
            case 'inventorySummary': 
                return ( 
                    <InventorySummaryScreen products={state.products} setScreen={setScreen} activeConfig={state.activeConfig} db={dbRef.current} /> 
                ); 
            case 'inventoryList': 
                return ( 
                    <InventoryListScreen 
                                products={state.products} 
                                setScreen={setScreen} 
                                onEdit={(product) => setScreen('edit', product)} 
                                onDelete={handleDeleteProduct} 
                                onClearExpiration={handleClearExpiration}
                                onSell={(product) => openSellModal(product)}
                                onOpenDetails={(p) => openDetailsModal(p)}
                                activeConfig={state.activeConfig}
                                initialFilter={pendingInventoryFilter}
                                onAppliedInitialFilter={() => setPendingInventoryFilter(null)}
                                db={state.db}
                            /> 
                ); 
            // inventoryList handled above
            case 'add': 
                return ( 
                    <AddEditForm 
                        handleSave={handleAddProduct} 
                        handleCancel={() => setScreen('inventoryList')} 
                        product={null}
                        setScreen={setScreen}
                                setPendingInventoryFilter={setPendingInventoryFilter}
                    /> 
                ); 
            case 'edit': 
                return ( 
                    <AddEditForm 
                        handleSave={handleEditProduct} 
                        handleCancel={() => setScreen('inventoryList')} 
                        handleDelete={handleDeleteProduct} 
                        product={state.selectedProduct} 
                        handleStockTransaction={handleStockTransaction}
                        handleUndoStock={handleUndoStock}
                        getLastStockChange={(id) => lastStockChangeRef.current[id]}
                        handleUndoEdit={handleUndoEdit}
                        getLastEdit={(id) => lastEditRef.current[id]}
                        onOpenReceipt={openReceiptOverview}
                        currentUser={state.currentUser}
                        setScreen={setScreen}
                                setPendingInventoryFilter={setPendingInventoryFilter}
                    /> 
                ); 
            case 'productDetails':
                return (
                    <ProductDetailsScreen
                        product={state.selectedProduct}
                        db={dbRef.current}
                        setScreen={setScreen}
                        onClearExpiration={handleClearExpiration}
                        currentUser={state.currentUser}
                        isModal={true}
                        onSell={(p) => openSellModal(p)}
                    />
                );
            
            case 'stockHistory':
                return (<StockHistoryScreen db={dbRef.current} />);
            case 'search':
                return (<SearchScreen products={state.products} setScreen={setScreen} onEdit={(p)=>setScreen('edit', p)} onDelete={handleDeleteProduct} onClearExpiration={handleClearExpiration} onSell={(p)=>openSellModal(p)} onOpenDetails={(p)=>openDetailsModal(p)} activeConfig={state.activeConfig} initialFocus={state.selectedProduct?.initialFocus ?? state.selectedProduct?.autoFocusSearch} initialQuery={state.selectedProduct?.initialQuery ?? ''} />);
            case 'users':
                return (<UsersScreen db={dbRef.current} setCurrentUser={(u)=>setState(prev=>({...prev, currentUser: u}))} currentUser={state.currentUser} onRequireRelogin={forceRelogin} />);
            case 'sellProduct':
                return (
                    <SellProductScreen
                        products={state.products}
                        onSell={(product, quantity, note = '', options = {}) => handleConfirmSell(product.id, quantity, note, options)}
                        activeConfig={state.activeConfig}
                    />
                );
            case 'salesSummary':
                return (<SalesSummaryScreen db={dbRef.current} />);
            case 'expiringItems':
                return (<ExpiringItemsScreen db={dbRef.current} onUpdatedExpiration={loadData} setScreen={setScreen} />);
            case 'aboutToExpire':
                return (<AboutToExpireScreen db={dbRef.current} onUpdatedExpiration={loadData} setScreen={setScreen} />);
            case 'expiryOverview':
                return (<ExpiryOverviewScreen products={state.products} setScreen={setScreen} onClearExpiration={handleClearExpiration} />);
            case 'batchRestock':
                return (
                    <BatchRestockScreen
                        products={state.products}
                        setScreen={setScreen}
                        onBatchRestock={handleBatchRestock}
                        initialCategory={state.selectedProduct?.initialCategory ?? state.selectedProduct?.category ?? 'ALL'}
                        initialSearchQuery={state.selectedProduct?.initialSearchQuery ?? ''}
                        initialMode={state.selectedProduct?.initialMode ?? 'RESTOCK'}
                    />
                );
            case 'damagedItems':
                return (<DamagedItemsScreen products={state.products} setScreen={setScreen} onUndoDamaged={handleUndoDamaged} db={dbRef.current} />);
            case 'expiredItems':
                return (<ExpiredItemsScreen products={state.products} setScreen={setScreen} onClearExpiration={handleClearExpiration} />);
            default: 
                return <Text>Loading...</Text>; 
        } 
    };

    const headerTitle = useMemo(() => {
        const lang = state.activeConfig?.language || 'en';
        const titleMap = {
            en: {
                inventorySummary: 'Inventory Summary',
                inventoryList: 'Inventory List',
                add: 'Add Product',
                edit: 'Edit Product',
                stockHistory: 'Stock History',
                users: 'User Accounts',
                sellProduct: 'Sell Product',
                salesSummary: 'Sales Summary',
                expiringItems: 'Expiring Items',
                aboutToExpire: 'About to Expire',
                expiredItems: 'Expired Items',
                expiryOverview: 'Expiry Overview',
                batchRestock: 'Stock',
                damagedItems: 'Damaged Items'
            },
            tl: {
                inventorySummary: 'Buod ng Imbentaryo',
                inventoryList: 'Listahan ng Imbentaryo',
                add: 'Magdagdag ng Produkto',
                edit: 'I-edit ang Produkto',
                stockHistory: 'Kasaysayan ng Stock',
                users: 'Mga Akawnt ng User',
                sellProduct: 'Ipagbenta ang Produkto',
                salesSummary: 'Buod ng Benta',
                expiringItems: 'Mga Produktong Malapit mag-expire',
                aboutToExpire: 'Mga Malapit Mag-expire',
                expiredItems: 'Mga Nag-expire',
                expiryOverview: 'Buod ng Expiry',
                batchRestock: 'Stock',
                damagedItems: 'Mga Sirang Item'
            }
        };
        const screenTitles = titleMap[lang] || titleMap['en'];
        return screenTitles[state.screen] || (lang === 'tl' ? 'CIMS' : 'CIMS');
    }, [state.screen, state.activeConfig?.language]);

    // Menu labels helper
    const menuLabels = useMemo(() => {
        const lang = state.activeConfig?.language || 'en';
        return {
            inventory: lang === 'tl' ? 'IMBENTARYO' : 'INVENTORY',
            summary: lang === 'tl' ? 'Buod' : 'Summary',
            products: lang === 'tl' ? 'Mga Produkto' : 'Products',
            batchStock: lang === 'tl' ? 'Stock' : 'Stock',
            addItem: lang === 'tl' ? 'Magdagdag ng Item' : 'Add Item',
            search: lang === 'tl' ? 'Maghanap' : 'Search',
            salesReports: lang === 'tl' ? 'BENTA & ULAT' : 'SALES & REPORTS',
            salesSummary: lang === 'tl' ? 'Buod ng Benta' : 'Sales Summary',
            monitoring: lang === 'tl' ? 'PAGSUBAYBAY' : 'MONITORING',
            stockHistory: lang === 'tl' ? 'Kasaysayan ng Stock' : 'Stock History',
            admin: lang === 'tl' ? 'ADMIN' : 'ADMIN',
            users: lang === 'tl' ? 'Mga User' : 'Users',
            logout: lang === 'tl' ? 'Mag-logout' : 'Logout'
        };
    }, [state.activeConfig?.language]);

    const headerIconName = useMemo(() => { 
        if (state.screen === 'inventorySummary') return 'stats-chart-outline'; 
        if (state.screen === 'inventoryList') return 'list-outline'; 
        if (state.screen === 'add') return 'add-circle-outline'; 
        if (state.screen === 'edit') return 'create-outline'; 
        if (state.screen === 'stockHistory') return 'time-outline';
        if (state.screen === 'users') return 'people-outline';
        if (state.screen === 'sellProduct') return 'bag-check-outline';
        if (state.screen === 'expiringItems') return 'alert-circle-outline';
        if (state.screen === 'aboutToExpire') return 'alert-circle-outline';
        if (state.screen === 'expiredItems') return 'time-outline';
        if (state.screen === 'expiryOverview') return 'calendar-outline';
        if (state.screen === 'batchRestock') return 'layers-outline';
        if (state.screen === 'damagedItems') return 'alert-circle-outline';
        // details modal uses a cube icon where applicable in-UI; not a separate screen
        return 'home-outline'; 
    }, [state.screen]);


    // --- Main Render Structure (from DRAFT 1) ---
    return (
        <SafeAreaProvider>
        <View style={styles.fullScreen}>
            <RNStatusBar style="dark" backgroundColor={PURE_WHITE} />

            {/* Main Header */}
            {state.isLoggedIn && (
                <View style={styles.header}>
                    <TouchableOpacity activeOpacity={0.7} onPress={() => toggleMenu()} style={styles.menuButton}>
                        <Ionicons name="menu" size={28} color={PRIMARY_BLUE} />
                    </TouchableOpacity>
                    <View style={styles.headerTitleGroup}>
                         <Ionicons name={headerIconName} size={18} color={PRIMARY_BLUE} style={{ marginRight: 8 }} />
                        <Text style={styles.headerTitle}>{headerTitle}</Text>
                    </View>
                    <TouchableOpacity activeOpacity={0.7} onPress={() => setScreen('search', { initialFocus: true })} accessibilityRole="button" accessibilityLabel="Open product search" accessibilityHint="Open product search and focus input" style={styles.headerSearchButton}>
                        <Ionicons name="search-outline" size={20} color={PRIMARY_BLUE} />
                    </TouchableOpacity>
                    {/* removed DB export / share debug buttons for production-ready header */}
                </View>
            )}

            {/* Quick actions removed - search is accessible via header button now */}

            {/* Main Screen Content */}
            <View style={[styles.contentContainer, state.isLoggedIn && styles.contentWithTabs]}>
                {renderScreen()}
            </View>
            {state.isLoggedIn && (
                <View style={styles.tabBarFlat}>
                    {(() => {
                        const activeInventoryTab = INVENTORY_TAB_SCREENS.has(state.screen);
                        const activeSalesTab = SALES_TAB_SCREENS.has(state.screen);
                        return (
                            <>
                    <TouchableOpacity
                        style={[styles.tabItem, activeInventoryTab && styles.tabItemActive]}
                        onPress={() => setScreen('inventorySummary')}
                    >
                        <Ionicons name="stats-chart-outline" size={20} color={activeInventoryTab ? PRIMARY_BLUE : GRAY_500} />
                        <Text style={[styles.tabLabel, activeInventoryTab && styles.tabLabelActive]}>Summary</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.tabItem, activeInventoryTab && styles.tabItemActive]}
                        onPress={() => setScreen('inventoryList')}
                    >
                        <Ionicons name="list-outline" size={20} color={activeInventoryTab ? PRIMARY_BLUE : GRAY_500} />
                        <Text style={[styles.tabLabel, activeInventoryTab && styles.tabLabelActive]}>Products</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.tabItem, activeInventoryTab && styles.tabItemActive]}
                        onPress={() => setScreen('batchRestock')}
                    >
                        <Ionicons name="layers-outline" size={20} color={activeInventoryTab ? PRIMARY_BLUE : GRAY_500} />
                        <Text style={[styles.tabLabel, activeInventoryTab && styles.tabLabelActive]}>Stock</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.tabItem, activeSalesTab && styles.tabItemActive]}
                        onPress={() => setScreen('sellProduct')}
                    >
                        <Ionicons name="bag-check-outline" size={20} color={activeSalesTab ? ACCENT_GREEN : GRAY_500} />
                        <Text style={[styles.tabLabel, activeSalesTab && { color: ACCENT_GREEN }]}>Sell</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.tabItem, activeSalesTab && styles.tabItemActive]}
                        onPress={() => setScreen('salesSummary')}
                    >
                        <Ionicons name="analytics-outline" size={20} color={activeSalesTab ? PRIMARY_BLUE : GRAY_500} />
                        <Text style={[styles.tabLabel, activeSalesTab && styles.tabLabelActive]}>Summary</Text>
                    </TouchableOpacity>
                            </>
                        );
                    })()}
                </View>
            )}
            {/* Receipt Overview Modal (used for UC07 Receive Stock) */}
            <Modal visible={receiptModal.visible} transparent animationType="slide" onRequestClose={closeReceiptOverview}>
                <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 20 }}>
                    <View style={{ backgroundColor: PURE_WHITE, borderRadius: 12, padding: 16, maxHeight: '85%' }}>
                        <Text style={[styles.formTitle, { marginBottom: 6 }]}>{receiptModal.product ? receiptModal.product.name : 'Receipt Overview'}</Text>
                        <Text style={styles.formSubtitle}>{receiptModal.product ? `Current Qty: ${receiptModal.product.quantity}` : ''}</Text>

                        <Text style={[styles.label, { marginTop: 12 }]}>Recent Changes</Text>
                        <ScrollView style={{ maxHeight: 180, marginBottom: 8 }}>
                            {receiptModal.transactions && receiptModal.transactions.length > 0 ? (
                                receiptModal.transactions.map(t => (
                                    <View key={t.id} style={{ paddingVertical: 8, borderBottomWidth: 1, borderColor: GRAY_200 }}>
                                        <Text style={styles.helperText}>{t.timestamp} — {t.type} — {t.quantity_change >= 0 ? '+'+t.quantity_change : t.quantity_change} pcs</Text>
                                        <Text style={styles.productSku}>{t.note}</Text>
                                    </View>
                                ))
                            ) : (
                                <Text style={styles.helperText}>No recent transactions found.</Text>
                            )}
                        </ScrollView>

                        <Text style={styles.label}>Receive Quantity</Text>
                        <TextInput style={styles.inputForm} value={receiptQty} onChangeText={(t) => setReceiptQty(t.replace(/[^0-9]/g, ''))} keyboardType='numeric' placeholder='Quantity to Receive' />
                        <Text style={styles.label}>Notes (optional)</Text>
                        <TextInput style={[styles.inputForm, { height: 70, textAlignVertical: 'top' }]} value={receiptNotes} onChangeText={setReceiptNotes} multiline />

                        
                        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 12 }}>
                            <TouchableOpacity activeOpacity={0.7} style={[styles.cancelButton, { marginRight: 8 }]} onPress={closeReceiptOverview}><Text style={styles.cancelButtonText}>Cancel</Text></TouchableOpacity>
                            <TouchableOpacity activeOpacity={0.7} style={styles.saveButton} onPress={() => { const q = parseInt(receiptQty || '0', 10) || 0; handleReceiveFromOverview(receiptModal.product.id, q, receiptNotes); setReceiptQty(''); setReceiptNotes(''); }}>
                                <Text style={styles.saveButtonText}>Confirm Receive</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
            {/* Quick Sell Modal: prompt how many sold and calculate total */}
            <Modal visible={sellModal.visible} transparent animationType="slide" onRequestClose={closeSellModal}>
                <KeyboardAvoidingView
                    style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' }}
                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                >
                    <View style={{ flex: 1, justifyContent: 'center', padding: 20 }}>
                    <View style={{ backgroundColor: PURE_WHITE, borderRadius: 14, padding: 16, maxHeight: '82%', borderWidth: 1, borderColor: GRAY_200 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                                <View style={[styles.inventoryTitleIconWrap, { marginRight: 8, width: 34, height: 34 }]}>
                                    <Ionicons name="bag-check-outline" size={16} color={ACCENT_GREEN} />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.formTitle, { marginBottom: 2 }]}>{sellModal.product ? `Sell: ${sellModal.product.name}` : 'Sell Product'}</Text>
                                    <Text style={styles.formSubtitle}>{sellModal.product ? `Current Qty: ${sellModal.product.quantity || 0}` : ''}</Text>
                                </View>
                            </View>
                            <View style={styles.inventoryStatPill}>
                                <Text style={styles.inventoryStatLabel}>In Stock</Text>
                                <Text style={[styles.inventoryStatValue, { color: Number(sellModal?.product?.quantity || 0) > 0 ? ACCENT_GREEN : ERROR_RED }]}>{Number(sellModal?.product?.quantity || 0)}</Text>
                            </View>
                        </View>

                        <ScrollView keyboardShouldPersistTaps="handled" style={{ marginTop: 12 }} contentContainerStyle={{ paddingBottom: 8 }}>
                            <Text style={styles.label}>Quantity to sell</Text>
                            <View style={styles.searchInputContainer}>
                                <View style={styles.searchIconContainer}>
                                    <Ionicons name="calculator-outline" size={18} color={PRIMARY_BLUE} />
                                </View>
                                <TextInput
                                    ref={sellQtyInputRef}
                                    style={styles.searchInput}
                                    keyboardType='numeric'
                                    placeholder="0"
                                    placeholderTextColor={GRAY_400}
                                    value={sellModal.qty}
                                    onChangeText={(t) => setSellModal(prev => ({ ...prev, qty: t.replace(/[^0-9]/g, '') }))}
                                    accessibilityLabel="Quantity to sell"
                                    accessibilityHint="Enter the number of units to sell"
                                />
                            </View>
                            <TouchableOpacity
                                activeOpacity={0.7}
                                style={{
                                    marginTop: 8,
                                    alignSelf: 'stretch',
                                    width: '100%',
                                    backgroundColor: LIGHT_BLUE,
                                    borderWidth: 1,
                                    borderColor: PRIMARY_BLUE,
                                    borderRadius: 8,
                                    paddingHorizontal: 12,
                                    paddingVertical: 10,
                                    alignItems: 'center',
                                    opacity: Number(sellModal?.product?.quantity || 0) > 0 ? 1 : 0.6
                                }}
                                disabled={Number(sellModal?.product?.quantity || 0) <= 0}
                                onPress={() => setSellModal(prev => ({ ...prev, qty: String(Math.max(0, Number(prev?.product?.quantity || 0))) }))}
                            >
                                <Text style={{ color: PRIMARY_BLUE, fontWeight: '700', fontSize: 12 }}>Sell All Stock</Text>
                            </TouchableOpacity>

                            <Text style={[styles.label, { marginTop: 12 }]}>Unit price</Text>
                            <Text style={styles.helperText}>{sellModal.product ? formatPrice(sellModal.product.price) : '—'}</Text>

                            <Text style={[styles.label, { marginTop: 12 }]}>Total</Text>
                            <Text style={[styles.formTitle, { fontSize: 18 }]}>
                                {sellModal.product && sellModal.qty ? formatPrice(Number(sellModal.product.price || 0) * Number(sellModal.qty || 0)) : formatPrice(0)}
                            </Text>

                        </ScrollView>

                        <View style={{ flexDirection: 'column', justifyContent: 'flex-end', marginTop: 12, paddingTop: 8, borderTopWidth: 1, borderTopColor: GRAY_200, gap: 8, alignItems: 'stretch' }}>
                            <TouchableOpacity activeOpacity={0.7} style={[styles.cancelButton, { width: '100%', flex: 0 }]} onPress={closeSellModal}><Text style={styles.cancelButtonText}>Cancel</Text></TouchableOpacity>
                            <TouchableOpacity
                                activeOpacity={0.7}
                                style={[styles.saveButton, { width: '100%', flex: 0 }]}
                                onPress={async () => {
                                    const q = parseInt(sellModal.qty || '0', 10) || 0;
                                    if (q <= 0) { Alert.alert('Invalid quantity', 'Enter a quantity greater than zero.'); return; }
                                    // validate stock
                                    if (sellModal.product && sellModal.product.quantity < q) { Alert.alert('Insufficient stock', `Only ${sellModal.product.quantity} units available.`); return; }
                                    await handleConfirmSell(sellModal.product.id, q, '');
                                    // navigate to summary report after recording sale
                                    setScreen('salesSummary');
                                }}
                            >
                                <Ionicons name="checkmark" size={18} color="#FFF" style={{ marginRight: 8 }} />
                                <Text style={styles.saveButtonText}>Record Sale</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                    </View>
                </KeyboardAvoidingView>
            </Modal>

            {/* Product details are now presented as a full-screen screen route (see case 'productDetails') */}
            {/* Forgot Password Modal */}
            <Modal visible={forgotModal.visible} transparent animationType="slide" onRequestClose={closeForgotModal}>
                <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 20 }}>
                    <View style={{ backgroundColor: PURE_WHITE, borderRadius: 12, padding: 16 }}>
                        <Text style={[styles.formTitle, { marginBottom: 6 }]}>Forgot Password</Text>
                        <Text style={styles.formSubtitle}>Reset your password offline using your security answer.</Text>

                        <Text style={styles.label}>Username</Text>
                        <TextInput style={styles.inputForm} value={forgotModal.username} onChangeText={(t) => setForgotModal(prev => ({ ...prev, username: t }))} autoCapitalize='none' />

                        <Text style={styles.label}>Security Question</Text>
                        <Text style={styles.helperText}>{forgotModal.question || 'No security question configured. Contact admin.'}</Text>

                        <Text style={styles.label}>Answer</Text>
                        <TextInput style={styles.inputForm} value={forgotModal.inputAnswer} onChangeText={(t) => setForgotModal(prev => ({ ...prev, inputAnswer: t }))} />

                        <Text style={styles.label}>New Password</Text>
                        <TextInput style={styles.inputForm} secureTextEntry value={forgotModal.newPassword} onChangeText={(t) => setForgotModal(prev => ({ ...prev, newPassword: t }))} />

                        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 12 }}>
                            <TouchableOpacity activeOpacity={0.7} style={[styles.cancelButton, { marginRight: 8 }]} onPress={closeForgotModal}><Text style={styles.cancelButtonText}>Cancel</Text></TouchableOpacity>
                            <TouchableOpacity activeOpacity={0.7} style={styles.saveButton} onPress={handleForgotReset}><Text style={styles.saveButtonText}>Reset Password</Text></TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Side Menu Backdrop */}
            {state.isLoggedIn && isMenuOpen && (
                <TouchableWithoutFeedback onPress={() => toggleMenu(true)}>
                    <Animated.View style={[styles.menuBackdrop, { opacity: menuBackdropOpacity }]} />
                </TouchableWithoutFeedback>
            )}

            {/* Side Menu */}
            {state.isLoggedIn && (
                <Animated.View style={[styles.menuContainer, { transform: [{ translateX: menuTranslate }] }] }>
                    <ScrollView contentContainerStyle={styles.menuScrollContent}>
                        <View>
                            {/* Menu header (improved): avatar, username, role, quick stats & search */}
                            <View style={styles.menuHeaderTop}>
                                <View style={styles.menuHeaderInner}>
                                    <View style={styles.userIconContainer}>
                                        <View style={styles.userIconCircleLarge}>
                                            <Text style={styles.userInitials}>{String(state.currentUser?.username || 'U').slice(0,1).toUpperCase()}</Text>
                                        </View>
                                    </View>
                                    <View style={{ flex: 1, marginLeft: 12 }}>
                                        <Text style={styles.menuUsernamePrimary}>{state.currentUser?.username || 'Unknown'}</Text>
                                        <Text style={styles.menuRolePrimary}>Role — {String(state.currentUser?.role || 'Guest')}</Text>
                                    </View>
                                </View>

                                <View style={styles.menuQuickStatsRow}>
                                    <View style={styles.menuStatItemSmall}>
                                        <Text style={styles.menuStatCountSmall}>{_menu_totalCount}</Text>
                                        <Text style={styles.menuStatLabelSmall}>Items</Text>
                                    </View>
                                    <View style={styles.menuStatItemSmall}>
                                        <Text style={styles.menuStatCountSmall}>{_menu_lowStockCount}</Text>
                                        <Text style={styles.menuStatLabelSmall}>Low</Text>
                                    </View>
                                </View>

                                <View style={styles.menuSearchContainerAlt}>
                                    <Ionicons name="search" size={16} color={GRAY_400} style={{ marginRight: 8 }} />
                                    <TextInput
                                        ref={menuSearchRef}
                                        placeholder="Search products, actions"
                                        placeholderTextColor={GRAY_400}
                                        style={styles.menuSearchInputAlt}
                                        value={menuSearchQuery}
                                        onChangeText={setMenuSearchQuery}
                                        accessibilityLabel="Quick search"
                                        accessibilityHint="Type a product name here then press enter to open the full search screen with results"
                                        onSubmitEditing={() => {
                                            // navigate to full search screen and provide initial query + focus
                                            setScreen('search', { initialFocus: true, initialQuery: menuSearchQuery });
                                            // clear temporary menu search state
                                            setMenuSearchQuery('');
                                            setIsMenuOpen(false);
                                        }}
                                    />
                                    {menuSearchQuery ? (
                                        <TouchableOpacity activeOpacity={0.7} onPress={() => { setMenuSearchQuery(''); menuSearchRef.current?.clear?.(); menuSearchRef.current?.focus?.(); }} accessibilityRole="button" accessibilityLabel="Clear quick search" accessibilityHint="Clear the quick search field" style={{ marginLeft: 8 }}>
                                            <Ionicons name="close-circle" size={18} color={GRAY_400} />
                                        </TouchableOpacity>
                                    ) : null}
                                </View>
                            </View>

                            <View style={styles.menuNav}>
                                {/* INVENTORY Section - Toggle-able */}
                                <View style={styles.menuSection}>
                                    <TouchableOpacity 
                                        style={styles.menuSectionHeader}
                                        onPress={() => setExpandedMenuSections(prev => ({ ...prev, inventory: !prev.inventory }))}
                                        activeOpacity={0.7}
                                    >
                                        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                                            <Ionicons name="cube-outline" size={20} color={PRIMARY_BLUE} style={{ marginRight: 10 }} />
                                            <Text style={styles.menuSectionHeaderText}>{menuLabels.inventory}</Text>
                                        </View>
                                        <Ionicons 
                                            name={expandedMenuSections.inventory ? "chevron-down" : "chevron-forward"} 
                                            size={20} 
                                            color={PRIMARY_BLUE} 
                                        />
                                    </TouchableOpacity>
                                    
                                    {expandedMenuSections.inventory && (
                                        <View style={{ marginTop: 8 }}>
                                            <TouchableOpacity 
                                                activeOpacity={0.7}
                                                style={[styles.menuItem, state.screen === 'inventorySummary' && styles.menuItemActive]} 
                                                onPress={() => setScreen('inventorySummary')}
                                            >
                                                <Ionicons name="stats-chart-outline" size={22} color={state.screen === 'inventorySummary' ? PRIMARY_BLUE : GRAY_500} />
                                                <Text style={[styles.menuItemText, state.screen === 'inventorySummary' && styles.menuItemTextActive]}>{menuLabels.summary}</Text>
                                            </TouchableOpacity>

                                            <TouchableOpacity 
                                                activeOpacity={0.7}
                                                style={[styles.menuItem, state.screen === 'inventoryList' && styles.menuItemActive]} 
                                                onPress={() => setScreen('inventoryList')} 
                                            > 
                                                <Ionicons name="list-outline" size={22} color={state.screen === 'inventoryList' ? PRIMARY_BLUE : GRAY_500} /> 
                                                <Text style={[styles.menuItemText, state.screen === 'inventoryList' && styles.menuItemTextActive]}>{menuLabels.products}</Text> 
                                            </TouchableOpacity>

                                            <TouchableOpacity 
                                                activeOpacity={0.7}
                                                style={[styles.menuItem, state.screen === 'batchRestock' && styles.menuItemActive]} 
                                                onPress={() => setScreen('batchRestock')} 
                                            > 
                                                <Ionicons name="layers-outline" size={22} color={state.screen === 'batchRestock' ? PRIMARY_BLUE : GRAY_500} /> 
                                                <Text style={[styles.menuItemText, state.screen === 'batchRestock' && styles.menuItemTextActive]}>{menuLabels.batchStock}</Text> 
                                            </TouchableOpacity>

                                            <TouchableOpacity 
                                                activeOpacity={0.7}
                                                style={[styles.menuItem, state.screen === 'add' && styles.menuItemActive]} 
                                                onPress={() => setScreen('add')} 
                                            > 
                                                <Ionicons name="add-circle-outline" size={22} color={state.screen === 'add' ? PRIMARY_BLUE : GRAY_500} /> 
                                                <Text style={[styles.menuItemText, state.screen === 'add' && styles.menuItemTextActive]}>{menuLabels.addItem}</Text> 
                                            </TouchableOpacity>

                                            <TouchableOpacity 
                                                activeOpacity={0.7}
                                                style={[styles.menuItem, state.screen === 'search' && styles.menuItemActive]} 
                                                onPress={() => setScreen('search', { initialFocus: true })} 
                                            > 
                                                <Ionicons name="search-outline" size={22} color={state.screen === 'search' ? PRIMARY_BLUE : GRAY_500} /> 
                                                <Text style={[styles.menuItemText, state.screen === 'search' && styles.menuItemTextActive]}>{menuLabels.search}</Text> 
                                            </TouchableOpacity>
                                        </View>
                                    )}
                                </View>

                                {/* SALES & REPORTS Section - Toggle-able */}
                                <View style={styles.menuSection}>
                                    <TouchableOpacity 
                                        style={styles.menuSectionHeader}
                                        onPress={() => setExpandedMenuSections(prev => ({ ...prev, sales: !prev.sales }))}
                                        activeOpacity={0.7}
                                    >
                                        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                                            <Ionicons name="receipt-outline" size={20} color={ACCENT_GREEN} style={{ marginRight: 10 }} />
                                            <Text style={styles.menuSectionHeaderText}>{menuLabels.salesReports}</Text>
                                        </View>
                                        <Ionicons 
                                            name={expandedMenuSections.sales ? "chevron-down" : "chevron-forward"} 
                                            size={20} 
                                            color={ACCENT_GREEN} 
                                        />
                                    </TouchableOpacity>

                                    {expandedMenuSections.sales && (
                                        <View style={{ marginTop: 8 }}>
                                            <TouchableOpacity 
                                                activeOpacity={0.7}
                                                style={[styles.menuItem, state.screen === 'salesSummary' && styles.menuItemActive]} 
                                                onPress={() => setScreen('salesSummary')} 
                                            > 
                                                <Ionicons name="analytics-outline" size={22} color={state.screen === 'salesSummary' ? ACCENT_GREEN : GRAY_500} /> 
                                                <Text style={[styles.menuItemText, state.screen === 'salesSummary' && { color: ACCENT_GREEN, fontWeight: '700' }]}>Sales Summary</Text> 
                                            </TouchableOpacity>

                                            <TouchableOpacity 
                                                activeOpacity={0.7}
                                                style={[styles.menuItem, state.screen === 'stockHistory' && styles.menuItemActive]} 
                                                onPress={() => setScreen('stockHistory')} 
                                            > 
                                                <Ionicons name="time-outline" size={22} color={state.screen === 'stockHistory' ? ACCENT_GREEN : GRAY_500} /> 
                                                <Text style={[styles.menuItemText, state.screen === 'stockHistory' && { color: ACCENT_GREEN, fontWeight: '700' }]}>History</Text> 
                                            </TouchableOpacity>
                                        </View>
                                    )}
                                </View>

                                {/* MONITORING Section - Toggle-able */}
                                <View style={styles.menuSection}>
                                    <TouchableOpacity 
                                        style={styles.menuSectionHeader}
                                        onPress={() => setExpandedMenuSections(prev => ({ ...prev, monitoring: !prev.monitoring }))}
                                        activeOpacity={0.7}
                                    >
                                        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                                            <Ionicons name="alert-circle-outline" size={20} color={WARNING_ORANGE} style={{ marginRight: 10 }} />
                                            <Text style={styles.menuSectionHeaderText}>{menuLabels.monitoring}</Text>
                                        </View>
                                        <Ionicons 
                                            name={expandedMenuSections.monitoring ? "chevron-down" : "chevron-forward"} 
                                            size={20} 
                                            color={WARNING_ORANGE} 
                                        />
                                    </TouchableOpacity>

                                    {expandedMenuSections.monitoring && (
                                        <View style={{ marginTop: 8 }}>
                                            <TouchableOpacity 
                                                activeOpacity={0.7}
                                                style={[styles.menuItem, state.screen === 'expiryOverview' && styles.menuItemActive]} 
                                                onPress={() => setScreen('expiryOverview')} 
                                            > 
                                                <Ionicons name="calendar-outline" size={22} color={state.screen === 'expiryOverview' ? WARNING_ORANGE : GRAY_500} /> 
                                                <Text style={[styles.menuItemText, state.screen === 'expiryOverview' && { color: WARNING_ORANGE, fontWeight: '700' }]}>Expiry Overview</Text> 
                                            </TouchableOpacity>

                                            <TouchableOpacity 
                                                activeOpacity={0.7}
                                                style={[styles.menuItem, state.screen === 'damagedItems' && styles.menuItemActive]} 
                                                onPress={() => setScreen('damagedItems')} 
                                            > 
                                                <Ionicons name="alert-circle-outline" size={22} color={state.screen === 'damagedItems' ? ERROR_RED : GRAY_500} /> 
                                                <Text style={[styles.menuItemText, state.screen === 'damagedItems' && { color: ERROR_RED, fontWeight: '700' }]}>Damaged</Text> 
                                            </TouchableOpacity>

                                        </View>
                                    )}
                                </View>

                                {/* Admin section: only shows when admin AND showAdminMenu is true */}
                                {userIsAdmin(state.currentUser) && (
                                    <View style={styles.menuSection}>
                                        <TouchableOpacity 
                                            style={styles.menuSectionHeader}
                                            onPress={() => setExpandedMenuSections(prev => ({ ...prev, admin: !prev.admin }))}
                                            activeOpacity={0.7}
                                        >
                                            <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                                                <Ionicons name="shield-checkmark-outline" size={20} color={PRIMARY_BLUE} style={{ marginRight: 10 }} />
                                                <Text style={styles.menuSectionHeaderText}>{menuLabels.admin}</Text>
                                            </View>
                                            <Ionicons 
                                                name={expandedMenuSections.admin ? "chevron-down" : "chevron-forward"} 
                                                size={20} 
                                                color={PRIMARY_BLUE} 
                                            />
                                        </TouchableOpacity>

                                        {expandedMenuSections.admin && (
                                            <View style={{ marginTop: 8 }}>
                                                <TouchableOpacity 
                                                    activeOpacity={0.7}
                                                    style={[styles.menuItem, state.screen === 'users' && styles.menuItemActive]} 
                                                    onPress={() => setScreen('users')} 
                                                > 
                                                    <Ionicons name="people-outline" size={22} color={state.screen === 'users' ? PRIMARY_BLUE : GRAY_500} /> 
                                                    <Text style={[styles.menuItemText, state.screen === 'users' && styles.menuItemTextActive]}>{menuLabels.users}</Text> 
                                                </TouchableOpacity>
                                            </View>
                                        )}
                                    </View>
                                )}
                            </View>
                        </View>
                        
                        {/* Logout Button: High-contrast red for clarity */}
                        <TouchableOpacity activeOpacity={0.7} style={styles.logoutButton} onPress={handleLogout}>
                            <Ionicons name="log-out-outline" size={24} color="#FFF" style={{ marginRight: 10 }} />
                            <Text style={styles.logoutButtonText}>{menuLabels.logout}</Text>
                        </TouchableOpacity>
                    </ScrollView>
                </Animated.View>
            )}

            <StatusBar style="dark" />
        </View>
        </SafeAreaProvider>
    );
};

// ===============================================
// --- STYLESHEET (from DRAFT 1) ---
// ===============================================

const styles = StyleSheet.create({
    fullScreen: {
        flex: 1,
        backgroundColor: LIGHT_OFF_WHITE,
    },
    fullScreenCenter: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: LIGHT_OFF_WHITE,
    },
    contentContainer: {
        flex: 1,
        backgroundColor: LIGHT_OFF_WHITE,
        paddingTop: Platform.OS === 'android' ? 0 : 0, 
    },
    contentWithTabs: {
        paddingBottom: 76,
    },
    // --- Header ---
    header: {
        paddingTop: (RNStatusBar?.currentHeight || 20) + 10,
        paddingBottom: 12,
        paddingHorizontal: 16,
        backgroundColor: PURE_WHITE,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderBottomWidth: 1,
        borderBottomColor: GRAY_100,
    },
    menuButton: {
        padding: 8,
        borderRadius: 8,
        marginLeft: 4,
    },
    headerSearchButton: {
        padding: 8,
        marginLeft: 8,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerTitleGroup: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
        marginLeft: 12,
    },
    headerTitle: {
        fontSize: 17,
        fontWeight: '700',
        color: DARK_BLUE,
        letterSpacing: 0.2,
    },
    statusIndicator: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: GRAY_100,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: GRAY_200,
        marginHorizontal: 8,
    },
    statusText: {
        fontSize: 11,
        fontWeight: '600',
        color: GRAY_600,
        letterSpacing: 0.3,
    },
    // Quick actions toolbar under header
    quickActionsBar: {
        flexDirection: 'row',
        paddingHorizontal: 12,
        paddingVertical: 10,
        backgroundColor: 'rgba(11,61,145,0.95)',
        alignItems: 'center',
        gap: 8,
        justifyContent: 'flex-start',
        borderBottomWidth: 0.5,
        borderBottomColor: 'rgba(255,255,255,0.06)'
    },
    quickAction: {
        marginRight: 8,
        borderRadius: 8,
        paddingHorizontal: 10,
        paddingVertical: 8,
        backgroundColor: 'rgba(255,255,255,0.12)',
        flexDirection: 'row',
        alignItems: 'center',
    },
    quickActionPrimary: {
        backgroundColor: ACCENT_GREEN,
        paddingHorizontal: 12,
    },
    // --- Side Menu ---
    menuBackdrop: {
        position: 'absolute',
        top: 0,
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: 'rgba(2,62,138,0.12)',
        zIndex: 10,
    },
    menuContainer: {
        position: 'absolute',
        top: 0,
        bottom: 0,
        left: 0,
        width: MENU_SLIDE_WIDTH,
        backgroundColor: PURE_WHITE,
        zIndex: 20,
        borderRightWidth: 1,
        borderRightColor: GRAY_200,
    },
    // Added for scrollability and to keep the logout button at the bottom
    menuScrollContent: {
        flexGrow: 1,
        justifyContent: 'space-between',
        paddingVertical: 24,
    },
    menuHeader: {
        paddingHorizontal: 20,
        paddingBottom: 24,
        borderBottomWidth: 1.5,
        borderBottomColor: GRAY_100,
        marginBottom: 18,
    },
    // Improved header layout (top of side menu)
    menuHeaderTop: {
        paddingHorizontal: 18,
        paddingVertical: 14,
        backgroundColor: PURE_WHITE,
        borderBottomWidth: 0,
        marginBottom: 8,
    },
    menuHeaderInner: { flexDirection: 'row', alignItems: 'center' },
    userIconCircleLarge: { width: 64, height: 64, borderRadius: 18, backgroundColor: 'rgba(10,122,79,0.06)', alignItems: 'center', justifyContent: 'center' },
    userInitials: { fontSize: 22, fontWeight: '800', color: PRIMARY_BLUE },
    menuUsernamePrimary: { fontSize: 18, fontWeight: '800', color: DARK_BLUE },
    menuRolePrimary: { fontSize: 12, color: GRAY_400, marginTop: 4 },
    menuQuickStatsRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4, marginTop: 12 },
    menuStatItemSmall: { alignItems: 'center', flex: 1, paddingVertical: 8, marginHorizontal: 6, borderRadius: 10, backgroundColor: 'rgba(245,247,250,0.9)', borderWidth: 1, borderColor: GRAY_100 },
    menuStatCountSmall: { fontSize: 16, fontWeight: '800', color: DARK_BLUE, textAlign: 'center' },
    menuStatLabelSmall: { fontSize: 11, color: GRAY_400, textAlign: 'center', marginTop: 2 },
    menuSearchContainerAlt: { marginTop: 12, paddingHorizontal: 10, paddingVertical: 10, backgroundColor: LIGHT_OFF_WHITE, borderRadius: 12, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: GRAY_200 },
    menuSearchInputAlt: { flex: 1, fontSize: 13, color: DARK_BLUE },
    userIconContainer: {
        alignItems: 'center',
        marginBottom: 
        14,
    },
    menuUsername: {
        fontSize: 19,
        fontWeight: '800',
        color: DARK_BLUE,
        textAlign: 'center',
    },
    menuRole: {
        fontSize: 13,
        color: GRAY_500,
        textAlign: 'center',
        fontWeight: '500',
        marginTop: 4,
    },
    menuNav: {
        paddingHorizontal: 16,
    },
    menuSection: {
        marginBottom: 12,
    },
    menuSectionHeader: {
        paddingVertical: 10,
        paddingHorizontal: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 8,
        borderRadius: 8,
        backgroundColor: GRAY_100,
    },
    menuSectionHeaderText: {
        fontSize: 13,
        fontWeight: '800',
        color: DARK_BLUE,
        letterSpacing: 0.5,
    },
    menuItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderRadius: 12,
        marginBottom: 8,
        backgroundColor: PURE_WHITE,
        borderWidth: 1,
        borderColor: GRAY_200,
    },
    menuItemActive: {
        backgroundColor: LIGHT_BLUE,
        borderColor: PRIMARY_BLUE,
        borderWidth: 1.5,
        borderLeftWidth: 4,
        paddingLeft: 10,
    },
    menuItemText: {
        fontSize: 15,
        marginLeft: 14,
        color: GRAY_600,
        fontWeight: '600',
        letterSpacing: 0.2,
    },
    menuItemTextActive: {
        color: PRIMARY_BLUE,
        fontWeight: '700',
        letterSpacing: 0.3,
    },
    tabBar: {
        height: 60,
        backgroundColor: PURE_WHITE,
        borderTopWidth: 1,
        borderTopColor: GRAY_100,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-around',
        paddingBottom: 8,
        paddingTop: 8,
    },
    tabBarFlat: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: 64,
        backgroundColor: PURE_WHITE,
        borderTopWidth: 1,
        borderTopColor: GRAY_100,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-around',
        paddingBottom: Platform.OS === 'ios' ? 12 : 8,
        paddingTop: 8,
    },
    tabItem: {
        alignItems: 'center',
        justifyContent: 'center',
        minWidth: 64,
    },
    tabItemActive: {
        backgroundColor: 'transparent',
    },
    tabLabel: {
        fontSize: 11,
        color: GRAY_400,
        marginTop: 6,
        fontWeight: '700',
        letterSpacing: 0.3,
    },
    tabLabelActive: {
        color: PRIMARY_BLUE,
        fontWeight: '800',
        letterSpacing: 0.4,
    },
    logoutButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: ERROR_RED,
        borderWidth: 0,
        padding: 16,
        margin: 16,
        borderRadius: 10,
    },
    logoutButtonText: {
        color: PURE_WHITE,
        fontSize: 15,
        fontWeight: '700',
    },
    // --- Login Screen ---
    loginContainer: {
        width: '88%',
        padding: 28,
        backgroundColor: PURE_WHITE,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: GRAY_200,
    },
    loginTitle: {
        fontSize: 28,
        fontWeight: '800',
        color: DARK_BLUE,
        marginBottom: 32,
        textAlign: 'center',
        letterSpacing: -0.6,
    },
    inputGroup: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: PURE_WHITE,
        borderRadius: 12,
        marginBottom: 16,
        paddingHorizontal: 14,
        borderWidth: 1.5,
        borderColor: GRAY_300,
    },
    inputIcon: {
        marginRight: 12,
    },
    input: {
        flex: 1,
        height: 50,
        fontSize: 16,
        color: DARK_BLUE,
        fontWeight: '500',
    },
    togglePassword: {
        padding: 8,
    },
    loginButton: {
        backgroundColor: PRIMARY_BLUE,
        padding: 14,
        borderRadius: 10,
        alignItems: 'center',
        marginBottom: 14,
    },
    loginButtonDisabled: {
        opacity: 0.7,
        backgroundColor: '#6B88C6',
    },
    loginButtonText: {
        color: PURE_WHITE,
        fontSize: 17,
        fontWeight: '800',
    },
    forgotPassword: {
        textAlign: 'center',
        color: PRIMARY_BLUE,
        fontSize: 14,
        marginTop: 12,
        fontWeight: '600',
    },
    // --- Inventory Screens Shared Styles ---
    dashboardHeader: {
        paddingHorizontal: 16,
        paddingVertical: 12,
        backgroundColor: PURE_WHITE,
        borderBottomWidth: 1,
        borderBottomColor: GRAY_200,
    },
    screenHeader: {
        paddingHorizontal: 14,
        paddingTop: 14,
        paddingBottom: 12,
        backgroundColor: PURE_WHITE,
        borderBottomWidth: 0,
        borderBottomColor: GRAY_100,
    },
    inventoryHeaderCard: {
        marginHorizontal: 12,
        marginTop: 10,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: GRAY_200,
        borderBottomWidth: 1,
        ...Platform.select({
            ios: {
                shadowColor: DARK_BLUE,
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.06,
                shadowRadius: 14,
            },
            android: {
                elevation: 3,
            },
        }),
    },
    screenHeaderScrolled: {
        shadowColor: DARK_BLUE,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 4,
        elevation: 2,
    },
    screenHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        gap: 12,
    },
    inventoryTitleWrap: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    inventoryTitleIconWrap: {
        width: 38,
        height: 38,
        borderRadius: 11,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: LIGHT_BLUE,
        borderWidth: 1,
        borderColor: GRAY_200,
    },
    screenTitle: {
        fontSize: 23,
        fontWeight: '800',
        color: DARK_BLUE,
        letterSpacing: -0.4,
    },
    screenSubtitle: {
        fontSize: 13,
        color: GRAY_500,
        marginTop: 6,
        fontWeight: '500',
    },
    searchToggleButton: {
        width: 38,
        height: 38,
        borderRadius: 10,
        backgroundColor: PURE_WHITE,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: GRAY_200,
    },
    dashboardHeaderScrolled: {
        shadowColor: DARK_BLUE,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05, 
        shadowRadius: 3, 
        elevation: 1,
    },
    headerTitleContainer: {
        marginBottom: 15,
    },
    headerMainTitle: {
        fontSize: 24,
        fontWeight: 'bold',
        color: DARK_BLUE,
        letterSpacing: -0.5,
    },
    headerSubTitle: {
        fontSize: 14,
        color: GRAY_500,
        marginTop: 6,
        fontWeight: '500',
    },
    listSectionHeader: {
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: 10,
        backgroundColor: PURE_WHITE,
        borderBottomWidth: 1,
        borderBottomColor: GRAY_100,
    },
    listTitle: {
        fontSize: 18,
        fontWeight: '800',
        color: DARK_BLUE,
        letterSpacing: -0.2,
    },
    listSubtitle: {
        marginTop: 2,
        fontSize: 12,
        color: GRAY_500,
        fontWeight: '600',
    },
    // --- Inventory Summary Screen Specific Styles ---
    summaryHeader: {
        paddingHorizontal: 16,
        paddingTop: 16,
        paddingBottom: 10,
    },
    summaryHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    summaryHeaderTitle: {
        fontSize: 24,
        fontWeight: '800',
        color: DARK_BLUE,
    },
    summaryHeaderSubtitle: {
        fontSize: 13,
        color: GRAY_500,
        marginTop: 4,
        fontWeight: '500',
    },
    summaryHeaderIcon: {
        backgroundColor: LIGHT_BLUE,
        width: 44,
        height: 44,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: '#BFDBFE',
    },
    summaryGrid: {
        paddingHorizontal: 12,
        paddingTop: 6,
    },
    summaryRow: {
        flexDirection: 'row',
        gap: 12,
        marginBottom: 12,
    },
    summaryCard: {
        flex: 1,
        backgroundColor: PURE_WHITE,
        borderRadius: 14,
        padding: 16,
        borderWidth: 1,
        borderLeftWidth: 4,
        borderColor: GRAY_200,
        shadowColor: DARK_BLUE,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 6,
        elevation: 2,
    },
    summaryCardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 10,
    },
    summaryCardLabel: {
        fontSize: 12,
        color: GRAY_500,
        fontWeight: '700',
        letterSpacing: 0.4,
    },
    summaryCardIcon: {
        width: 34,
        height: 34,
        borderRadius: 9,
        alignItems: 'center',
        justifyContent: 'center',
    },
    summaryCardValue: {
        fontSize: 28,
        fontWeight: '900',
        marginBottom: 6,
        color: DARK_BLUE,
        letterSpacing: -0.5,
    },
    summaryCardCaption: {
        fontSize: 12,
        color: GRAY_500,
        fontWeight: '600',
    },
    sectionBlock: {
        paddingHorizontal: 16,
        marginTop: 8,
        marginBottom: 18,
    },
    sectionTitle: {
        fontSize: 15,
        fontWeight: '700',
        color: DARK_BLUE,
        marginBottom: 10,
    },
    syncCard: {
        borderRadius: 14,
        padding: 16,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderWidth: 1,
    },
    syncCardPending: {
        backgroundColor: '#FFF3E0',
        borderColor: '#FFE0B2',
    },
    syncCardOk: {
        backgroundColor: '#E8F5E9',
        borderColor: '#C8E6C9',
    },
    syncCardTitle: {
        fontSize: 14,
        fontWeight: '700',
        color: DARK_BLUE,
        marginBottom: 4,
    },
    syncCardSubtitle: {
        fontSize: 12,
        color: GRAY_500,
    },
    actionCard: {
        borderRadius: 14,
        paddingVertical: 16,
        paddingHorizontal: 18,
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
        shadowColor: PRIMARY_BLUE,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.12,
        shadowRadius: 8,
        elevation: 3,
    },
    actionCardPrimary: {
        backgroundColor: PRIMARY_BLUE,
    },
    actionCardSecondary: {
        backgroundColor: ACCENT_GREEN,
    },
    actionCardText: {
        color: PURE_WHITE,
        fontSize: 16,
        fontWeight: '800',
        marginLeft: 14,
        flex: 1,
        letterSpacing: 0.2,
    },
    statCardsContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: 8,
        gap: 10,
    },
    statCard: {
        width: '32%',
        backgroundColor: GRAY_100,
        padding: 14,
        borderRadius: 14,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: GRAY_200,
    },
    statCount: {
        fontSize: 24,
        fontWeight: '800',
        color: DARK_BLUE,
        marginTop: 8,
    },
    statLabel: {
        fontSize: 12,
        color: GRAY_500,
        textAlign: 'center',
        fontWeight: '600',
        marginTop: 4,
    },
    summaryActionsContainer: {
        marginTop: 20,
        marginBottom: 24,
    },
    summaryActionsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 8,
        gap: 12,
    },
    summaryActionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        minWidth: 180,
        marginRight: 12,
        borderRadius: 14,
        marginBottom: 12,
        ...Platform.select({
            ios: {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.15,
                shadowRadius: 8,
            },
            android: {
                elevation: 6,
            },
        }),
    },
    summaryActionButtonText: {
        color: PURE_WHITE,
        fontSize: 15,
        fontWeight: '700',
    },
    // --- Inventory List Screen Specific Styles ---
    searchBarContainer: {
        flexDirection: 'column',
        alignItems: 'center',
        marginBottom: 8,
        gap: 0,
        width: '100%',
    },
    searchInputContainer: {
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: PURE_WHITE,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: GRAY_200,
        height: 48,
    },
    searchInputContainerFocused: {
        borderColor: PRIMARY_BLUE,
        backgroundColor: PURE_WHITE,
        borderWidth: 2,
    },
    searchIconContainer: {
        paddingHorizontal: 14,
        justifyContent: 'center',
        alignItems: 'center',
    },
    searchButtonImproved: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: PRIMARY_BLUE,
        paddingVertical: 10,
        paddingHorizontal: 16,
        borderRadius: 10,
        height: 48,
        minWidth: 52,
        alignSelf: 'center',
    },
    searchButtonText: {
        color: PURE_WHITE,
        fontSize: 14,
        fontWeight: '700',
        letterSpacing: 0.3,
    },
    // Prominent search styles for SearchScreen
    searchProminentContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: PURE_WHITE,
        borderRadius: 12,
        paddingHorizontal: 12,
        height: 64,
    },
    searchProminentInput: {
        flex: 1,
        fontSize: 18,
        fontWeight: '600',
        color: DARK_BLUE,
        height: '100%',
        paddingHorizontal: 12,
        backgroundColor: 'transparent',
    },
    clearIconButton: {
        padding: 8,
        marginLeft: 8,
    },
    searchHintButton: {
        paddingHorizontal: 10,
        paddingVertical: 6,
        marginLeft: 8,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
    },
    resultRow: {
        marginHorizontal: 12,
        marginBottom: 10,
    },
    emptyStateSubText: {
        color: GRAY_400,
        fontSize: 13,
        marginTop: 6,
        textAlign: 'center',
        maxWidth: 380,
    },
    searchInput: {
        flex: 1,
        fontSize: 15,
        fontWeight: '500',
        color: DARK_BLUE,
        height: '100%',
        paddingHorizontal: 10,
        backgroundColor: 'transparent',
    },
    userAccountInputRow: {
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FAFCFF',
        borderRadius: 10,
        borderWidth: 1.5,
        borderColor: '#D9E8FF',
        minHeight: 48,
    },
    userAccountInputIconWrap: {
        width: 44,
        height: '100%',
        borderRightWidth: 1,
        borderRightColor: '#D9E8FF',
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#EFF6FF',
        borderTopLeftRadius: 10,
        borderBottomLeftRadius: 10,
    },
    userAccountInput: {
        flex: 1,
        height: '100%',
        fontSize: 15,
        color: DARK_BLUE,
        fontWeight: '600',
        paddingHorizontal: 12,
        backgroundColor: 'transparent',
    },
    userAccountCurrentSessionPill: {
        marginTop: 8,
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: LIGHT_BLUE,
        borderWidth: 1,
        borderColor: '#CFE1FF',
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 6,
    },
    userAccountCurrentSessionText: {
        marginLeft: 6,
        fontSize: 12,
        fontWeight: '700',
        color: DARK_BLUE,
    },
    userAccountRowCard: {
        marginBottom: 10,
        padding: 10,
        borderWidth: 1,
        borderColor: GRAY_200,
        borderRadius: 12,
        backgroundColor: '#FCFDFF',
    },
    userAccountRowCardActive: {
        borderColor: PRIMARY_BLUE,
        backgroundColor: '#F5FAFF',
    },
    userAccountAvatarWrap: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: '#E8F1FF',
        borderWidth: 1,
        borderColor: '#CFE1FF',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 10,
    },
    userAccountAvatarText: {
        fontSize: 14,
        fontWeight: '900',
        color: PRIMARY_BLUE,
    },
    userAccountCurrentBadge: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 999,
        backgroundColor: '#DBEAFE',
        borderWidth: 1,
        borderColor: '#BFDBFE',
    },
    userAccountCurrentBadgeText: {
        fontSize: 10,
        fontWeight: '800',
        color: PRIMARY_BLUE,
        textTransform: 'uppercase',
        letterSpacing: 0.4,
    },
    userAccountActionRow: {
        marginTop: 10,
        flexDirection: 'row',
        gap: 8,
    },
    userAccountActionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 8,
        paddingHorizontal: 10,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#D9E8FF',
        backgroundColor: '#F8FBFF',
    },
    userAccountActionButtonDisabled: {
        backgroundColor: GRAY_100,
        borderColor: GRAY_300,
    },
    userAccountActionDeleteButton: {
        borderColor: '#FECACA',
        backgroundColor: '#FEF2F2',
    },
    userAccountActionText: {
        marginLeft: 6,
        fontSize: 12,
        fontWeight: '700',
        color: DARK_BLUE,
    },
    userAccountCreateHint: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#EEF5FF',
        borderWidth: 1,
        borderColor: '#D7E6FF',
        borderRadius: 10,
        paddingHorizontal: 10,
        paddingVertical: 8,
        marginBottom: 10,
    },
    userAccountCreateHintText: {
        marginLeft: 6,
        color: DARK_BLUE,
        fontSize: 12,
        fontWeight: '600',
        flex: 1,
    },
    userAccountCreateCard: {
        marginTop: 8,
        backgroundColor: PURE_WHITE,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: GRAY_200,
        padding: 6,
    },
    userAccountCreateFieldLabel: {
        fontSize: 10,
        fontWeight: '700',
        color: GRAY_500,
        marginBottom: 3,
        marginLeft: 2,
    },
    userAccountCompactInputRow: {
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FAFCFF',
        borderRadius: 7,
        borderWidth: 1,
        borderColor: '#D9E8FF',
        height: 34,
    },
    userAccountCompactInputIconWrap: {
        width: 24,
        height: 34,
        borderRightWidth: 1,
        borderRightColor: '#D9E8FF',
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#EFF6FF',
        borderTopLeftRadius: 7,
        borderBottomLeftRadius: 7,
    },
    userAccountCompactInput: {
        flex: 1,
        height: 34,
        fontSize: 12,
        color: DARK_BLUE,
        fontWeight: '500',
        paddingHorizontal: 6,
        paddingVertical: 0,
        textAlignVertical: 'center',
        backgroundColor: 'transparent',
    },
    userAccountCredentialsRow: {
        width: '100%',
        flexDirection: 'column',
        gap: 0,
    },
    userAccountCredentialsRowWide: {
        flexDirection: 'row',
        gap: 8,
        alignItems: 'flex-start',
    },
    userAccountCredentialCol: {
        width: '100%',
    },
    userAccountCredentialColWide: {
        flex: 1,
        width: 0,
    },
    userAccountSaveButtonCompact: {
        minHeight: 30,
        paddingVertical: 5,
        paddingHorizontal: 12,
        borderRadius: 7,
    },
    userAccountSaveButtonCompactText: {
        fontSize: 11,
        letterSpacing: 0.2,
    },
    userAccountCompactHelper: {
        marginLeft: 0,
        marginTop: 4,
        fontSize: 10,
    },
    userAccountOptionalGrid: {
        flexDirection: 'row',
        gap: 6,
        marginTop: 6,
    },
    userAccountOptionalGridItem: {
        flex: 1,
    },
    userAccountRoleRow: {
        flexDirection: 'row',
        gap: 6,
    },
    userAccountRoleButton: {
        flex: 1,
        minHeight: 34,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: GRAY_200,
        backgroundColor: PURE_WHITE,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 6,
    },
    userAccountRoleButtonActive: {
        backgroundColor: LIGHT_BLUE,
        borderColor: PRIMARY_BLUE,
    },
    userAccountRoleButtonText: {
        fontWeight: '700',
        color: DARK_BLUE,
        fontSize: 12,
    },
    userAccountRoleButtonTextActive: {
        color: PRIMARY_BLUE,
    },
    userAccountSecurityToggle: {
        marginTop: 6,
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#D9E8FF',
        backgroundColor: '#F7FBFF',
        borderRadius: 999,
        paddingHorizontal: 8,
        paddingVertical: 4,
    },
    userAccountSecurityToggleText: {
        marginLeft: 4,
        fontSize: 11,
        fontWeight: '700',
        color: PRIMARY_BLUE,
    },
    userAccountEditModalCard: {
        backgroundColor: PURE_WHITE,
        borderRadius: 14,
        padding: 16,
        borderWidth: 1,
        borderColor: GRAY_200,
    },
    disabledActionButton: {
        backgroundColor: GRAY_100,
        borderColor: GRAY_300,
    },
    disabledActionButtonText: {
        color: GRAY_500,
    },
    clearFiltersButton: {
        paddingVertical: 8,
        paddingHorizontal: 10,
        alignItems: 'center',
        justifyContent: 'center'
    },
    // Stock history / small search styles
    searchBarRow: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: PURE_WHITE,
        borderWidth: 1,
        borderColor: GRAY_200,
        paddingVertical: 8,
        paddingHorizontal: 10,
        borderRadius: 10,
        marginBottom: 10,
    },
    smallSearchInput: {
        flex: 1,
        paddingVertical: 4,
        fontSize: 13,
        color: DARK_BLUE,
    },
    stockRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        paddingHorizontal: 12,
        borderRadius: 10,
        backgroundColor: PURE_WHITE,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: GRAY_200,
    },
    stockLeft: { width: 48, alignItems: 'center', justifyContent: 'center' },
    stockIconWrap: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    stockMid: { flex: 1, paddingHorizontal: 10 },
    stockRight: { alignItems: 'flex-end' },
    stockTitle: { fontWeight: '800', color: DARK_BLUE },
    stockNote: { color: GRAY_500, fontSize: 12, marginTop: 4 },
    stockTimestamp: { color: GRAY_400, fontSize: 11, marginBottom: 8 },
    qtyBadge: { paddingVertical: 4, paddingHorizontal: 8, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    qtyBadgeText: { fontWeight: '800', fontSize: 12 },
    searchCollapsed: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 14,
        paddingVertical: 11,
        borderRadius: 12,
        backgroundColor: PURE_WHITE,
        borderWidth: 1,
        borderColor: GRAY_200,
    },
    clearButton: {
        padding: 12,
        marginLeft: 6,
        justifyContent: 'center',
        alignItems: 'center',
    },
    filterChipsContainer: {
        flexDirection: 'row',
        marginTop: 4,
        marginBottom: 0,
        gap: 8,
        paddingRight: 6,
        paddingBottom: 2,
    },
    chip: {
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 999,
        backgroundColor: GRAY_50,
        borderWidth: 1,
        borderColor: GRAY_200,
        flexDirection: 'row',
        alignItems: 'center',
    },
    chipActive: {
        backgroundColor: PRIMARY_BLUE,
        borderColor: PRIMARY_BLUE,
    },
    // icon-only chip/button used in InventoryList filter row
    chipIconButton: {
        width: 44,
        height: 44,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: GRAY_200,
        borderWidth: 1.5,
        borderColor: GRAY_300,
        marginRight: 8,
    },
    chipIconActive: {
        backgroundColor: PRIMARY_BLUE,
        borderColor: DARK_BLUE,
    },
    chipText: {
        color: GRAY_500,
        fontWeight: '700',
        fontSize: 12,
    },
    chipTextActive: { 
        color: PURE_WHITE,
    },
    chipCountBadge: {
        marginLeft: 8,
        minWidth: 20,
        height: 20,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: GRAY_100,
        paddingHorizontal: 6,
    },
    chipCountBadgeActive: {
        backgroundColor: 'rgba(255,255,255,0.2)',
    },
    chipCountText: {
        fontSize: 11,
        fontWeight: '800',
        color: GRAY_600,
    },
    chipCountTextActive: {
        color: PURE_WHITE,
    },
    inventoryHeaderStats: {
        flexDirection: 'row',
        gap: 8,
        marginTop: 10,
        marginBottom: 10,
    },
    inventoryStatPill: {
        flex: 1,
        backgroundColor: GRAY_50,
        borderWidth: 1,
        borderColor: GRAY_200,
        borderRadius: 10,
        paddingVertical: 9,
        paddingHorizontal: 10,
    },
    inventoryStatLabel: {
        fontSize: 11,
        color: GRAY_500,
        fontWeight: '700',
        marginBottom: 2,
    },
    inventoryStatValue: {
        fontSize: 16,
        color: DARK_BLUE,
        fontWeight: '900',
    },
    listContentContainer: {
        paddingHorizontal: 12,
        paddingTop: 10,
        paddingBottom: 110,
    },
    noResultsContainer: {
        justifyContent: 'flex-start',
        alignItems: 'center',
        paddingVertical: 42,
        marginTop: 8,
        backgroundColor: PURE_WHITE,
        borderWidth: 1,
        borderColor: GRAY_200,
        borderRadius: 12,
    },
    noResultsText: {
        fontSize: 20,
        fontWeight: '700',
        color: GRAY_500,
        marginTop: 12,
    },
    noResultsSubText: {
        fontSize: 14,
        color: GRAY_400,
        marginBottom: 24,
        fontWeight: '500',
    },
    clearSearchButton: {
        paddingHorizontal: 22,
        paddingVertical: 12,
        backgroundColor: PRIMARY_BLUE,
        borderRadius: 12,
        shadowColor: PRIMARY_BLUE,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.28,
        shadowRadius: 8,
        elevation: 5,
    },
    clearSearchButtonText: {
        color: PURE_WHITE,
        fontWeight: '700',
        fontSize: 14,
    },
    emptyStateContainer: {
        justifyContent: 'flex-start',
        alignItems: 'center',
        paddingVertical: 40,
        marginTop: 8,
        backgroundColor: PURE_WHITE,
        borderWidth: 1,
        borderColor: GRAY_200,
        borderRadius: 12,
    },
    emptyStateText: {
        fontSize: 22,
        fontWeight: '600',
        color: DARK_BLUE,
        marginTop: 10,
    },
    emptyStateSubText: {
        fontSize: 14,
        color: GRAY_500,
        marginTop: 5, 
        textAlign: 'center',
    },
    // --- Product Card ---
    productCard: {
        backgroundColor: PURE_WHITE,
        borderRadius: 15,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: GRAY_200,
        overflow: 'hidden',
        ...Platform.select({
            ios: {
                shadowColor: DARK_BLUE,
                shadowOffset: { width: 0, height: 5 },
                shadowOpacity: 0.04,
                shadowRadius: 8,
            },
            android: {
                elevation: 1,
            },
        }),
    },
    productCardLowStockBorder: {
        borderColor: ERROR_RED,
        borderWidth: 2,
    },
    productCardExpired: {
        borderColor: ERROR_RED,
        borderWidth: 2,
        backgroundColor: ERROR_LIGHT,
    },
    productCardExpiredRibbon: {
        position: 'absolute',
        left: 0,
        top: 0,
        bottom: 0,
        width: 8,
        backgroundColor: ERROR_RED,
        borderTopLeftRadius: 16,
        borderBottomLeftRadius: 16,
        zIndex: 3,
    },
    cardContent: {
        // align inner content columns with list/search container padding (16px)
        paddingVertical: 14,
        paddingHorizontal: 0,
    },
    productHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 12,
        paddingHorizontal: 16, // align header columns with list padding
    },
    productName: {
        fontSize: 18,
        fontWeight: '800',
        color: DARK_BLUE,
        marginBottom: 4,
        flex: 1,
        letterSpacing: -0.3,
    },
    productSku: {
        fontSize: 12,
        color: GRAY_500,
        fontWeight: '600',
        letterSpacing: 0.2,
    },
    productPrice: {
        fontSize: 32,
        fontWeight: '900',
        color: PRIMARY_BLUE,
        letterSpacing: 0.5,
    },
    productDetailsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-start',
        flexWrap: 'wrap',
        marginTop: 10,
        marginBottom: 12,
        gap: 8,
        paddingHorizontal: 16, // align details columns with list padding
    },
    quantityPill: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: LIGHT_BLUE,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: GRAY_200,
    },
    quantityPillLow: {
        backgroundColor: ERROR_LIGHT,
        borderColor: ERROR_RED,
    },
    quantityText: {
        fontSize: 13,
        fontWeight: '700',
        color: PRIMARY_BLUE,
        marginLeft: 6,
        letterSpacing: 0.2,
    },
    lastNoteText: {
        fontSize: 12,
        color: GRAY_500,
        marginTop: 6,
        fontWeight: '600',
    },
    statusPill: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 8,
    },
    statusSynced: {
        backgroundColor: ACCENT_GREEN,
    },
    statusPending: {
        backgroundColor: WARNING_ORANGE,
    },
    statusTextSync: {
        fontSize: 11,
        fontWeight: '700',
        color: PURE_WHITE,
        marginLeft: 6,
        letterSpacing: 0.3,
    },
    cardActions: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        alignItems: 'center',
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderTopWidth: 1,
        borderTopColor: GRAY_200,
        backgroundColor: GRAY_50,
    },
    iconButton: {
        padding: 8,
        marginLeft: 12,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: 'transparent',
        backgroundColor: 'transparent',
    },
    iconButtonDelete: {
        backgroundColor: '#FEF2F2',
        borderColor: '#FFCCCB',
    },
    sellActionButton: {
        marginLeft: 12,
        borderRadius: 9,
        borderWidth: 1,
        borderColor: ACCENT_GREEN,
        backgroundColor: ACCENT_GREEN,
        paddingHorizontal: 10,
        paddingVertical: 7,
        flexDirection: 'row',
        alignItems: 'center',
    },
    sellActionButtonDisabled: {
        borderColor: GRAY_300,
        backgroundColor: GRAY_100,
    },
    sellActionText: {
        marginLeft: 6,
        fontSize: 12,
        fontWeight: '700',
        color: PURE_WHITE,
    },
    sellActionTextDisabled: {
        color: GRAY_500,
    },
    inventoryListPageContent: {
        paddingBottom: 10,
    },
    inventoryListBodyCard: {
        marginTop: 8,
        marginHorizontal: 12,
        marginBottom: 6,
        borderRadius: 16,
        backgroundColor: PURE_WHITE,
        borderWidth: 1,
        borderColor: GRAY_200,
        ...Platform.select({
            ios: {
                shadowColor: DARK_BLUE,
                shadowOffset: { width: 0, height: 6 },
                shadowOpacity: 0.05,
                shadowRadius: 10,
            },
            android: {
                elevation: 2,
            },
        }),
    },
    listSectionHeaderInline: {
        paddingHorizontal: 14,
        paddingTop: 14,
        paddingBottom: 10,
        borderBottomWidth: 1,
        borderBottomColor: GRAY_100,
    },
    inventoryActiveFilterPill: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: LIGHT_BLUE,
        borderWidth: 1,
        borderColor: GRAY_200,
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 999,
        gap: 5,
    },
    inventoryActiveFilterText: {
        color: PRIMARY_BLUE,
        fontSize: 12,
        fontWeight: '800',
    },
    // --- FAB ---
    fabContainer: {
        position: 'absolute',
        bottom: 30,
        right: 20,
    },
    fabPill: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: PRIMARY_BLUE,
        paddingVertical: 12,
        paddingHorizontal: 18,
        borderRadius: 24,
    },
    fabLabel: {
        color: PURE_WHITE,
        fontSize: 15,
        fontWeight: '700',
        marginLeft: 10,
    },
    // --- Form Screen (Add/Edit) ---
    formContentContainer: { 
        padding: 20, 
        backgroundColor: PURE_WHITE, 
    },
    addEditScreenShell: {
        backgroundColor: LIGHT_OFF_WHITE,
    },
    addEditScrollContent: {
        backgroundColor: LIGHT_OFF_WHITE,
        paddingBottom: 24,
    },
    addEditHeroCard: {
        backgroundColor: PURE_WHITE,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: '#E3EDF8',
        paddingHorizontal: 16,
        paddingVertical: 14,
        marginBottom: 18,
        shadowColor: '#102A43',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.06,
        shadowRadius: 16,
        elevation: 5,
    },
    addEditHeroTopRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    addEditHeroIconWrap: {
        width: 50,
        height: 50,
        borderRadius: 12,
        backgroundColor: PRIMARY_BLUE,
        alignItems: 'center',
        justifyContent: 'center',
    },
    addEditHeroTitle: {
        fontSize: 22,
        fontWeight: '800',
        color: DARK_BLUE,
    },
    addEditHeroSubtitle: {
        marginTop: 4,
        fontSize: 13,
        color: GRAY_500,
        fontWeight: '600',
    },
    addEditModePill: {
        borderRadius: 999,
        borderWidth: 1,
        borderColor: '#D7E9FF',
        backgroundColor: '#EFF6FF',
        paddingHorizontal: 10,
        paddingVertical: 6,
    },
    addEditModePillText: {
        fontSize: 10,
        fontWeight: '800',
        color: PRIMARY_BLUE,
        letterSpacing: 0.4,
    },
    addEditHeroStatsRow: {
        marginTop: 12,
        flexDirection: 'row',
        gap: 8,
    },
    addEditHeroStatPill: {
        flex: 1,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#E7EFF9',
        backgroundColor: '#F8FBFF',
        paddingHorizontal: 10,
        paddingVertical: 8,
    },
    addEditHeroStatLabel: {
        fontSize: 10,
        color: GRAY_500,
        fontWeight: '700',
    },
    addEditHeroStatValue: {
        marginTop: 4,
        fontSize: 14,
        color: DARK_BLUE,
        fontWeight: '900',
    },
    addEditSectionCard: {
        backgroundColor: PURE_WHITE,
        borderRadius: 14,
        padding: 18,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: '#E3EDF8',
        shadowColor: '#0B1F33',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.04,
        shadowRadius: 10,
        elevation: 2,
    },
    addEditSectionHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginBottom: 18,
    },
    addEditSectionIconWrap: {
        width: 36,
        height: 36,
        borderRadius: 9,
        alignItems: 'center',
        justifyContent: 'center',
    },
    addEditSectionTitle: {
        fontSize: 15,
        fontWeight: '800',
        color: DARK_BLUE,
    },
    addEditSectionSubTitle: {
        fontSize: 12,
        color: GRAY_500,
        marginTop: 2,
    },
    addEditExpiryStatusStrip: {
        marginBottom: 10,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#F3D39F',
        backgroundColor: '#FFF9EC',
        paddingHorizontal: 10,
        paddingVertical: 8,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
    },
    addEditExpiryStatusStripExpired: {
        borderColor: '#FFCFCF',
        backgroundColor: '#FFF2F2',
    },
    addEditExpiryStatusLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        flex: 1,
    },
    addEditExpiryStatusText: {
        fontSize: 12,
        color: WARNING_ORANGE,
        fontWeight: '700',
    },
    addEditExpiryStatusTextExpired: {
        color: ERROR_RED,
    },
    addEditExpiryDatePill: {
        borderRadius: 999,
        borderWidth: 1,
        borderColor: '#E5EDF8',
        backgroundColor: PURE_WHITE,
        paddingHorizontal: 8,
        paddingVertical: 4,
    },
    addEditExpiryDatePillText: {
        fontSize: 10,
        color: DARK_BLUE,
        fontWeight: '800',
    },
    addEditExpiryToggleBtn: {
        borderWidth: 1,
        borderColor: WARNING_ORANGE,
        backgroundColor: WARNING_LIGHT,
        borderRadius: 10,
        paddingVertical: 11,
        paddingHorizontal: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
    },
    addEditExpiryToggleBtnText: {
        marginLeft: 8,
        fontWeight: '700',
        color: WARNING_ORANGE,
    },
    addEditExpiryPanel: {
        marginTop: 12,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#E6EEF8',
        backgroundColor: '#FAFCFF',
        paddingHorizontal: 10,
        paddingVertical: 10,
    },
    addEditQuickExpiryActionsRow: {
        flexDirection: 'row',
        gap: 8,
        marginTop: 10,
    },
    addEditQuickExpiryPill: {
        flex: 1,
        borderRadius: 8,
        paddingVertical: 9,
        borderWidth: 1,
        alignItems: 'center',
    },
    addEditQuickExpiryPillText: {
        fontWeight: '700',
        fontSize: 12,
    },
    addEditExpiryMainActionRow: {
        flexDirection: 'row',
        gap: 8,
        marginTop: 10,
    },
    addEditExpiryApplyBtn: {
        flex: 1,
        borderRadius: 8,
        paddingVertical: 10,
        backgroundColor: PRIMARY_BLUE,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: 6,
    },
    addEditExpiryApplyBtnText: {
        color: PURE_WHITE,
        fontWeight: '800',
    },
    addEditExpiryClearBtn: {
        minWidth: 96,
        borderRadius: 8,
        paddingVertical: 10,
        paddingHorizontal: 10,
        backgroundColor: GRAY_200,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: 6,
    },
    addEditExpiryClearBtnText: {
        color: GRAY_600,
        fontWeight: '800',
    },
    addEditStockingInfoStrip: {
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#DDEAFE',
        backgroundColor: '#EFF6FF',
        paddingHorizontal: 10,
        paddingVertical: 8,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
    },
    addEditStockingInfoText: {
        color: PRIMARY_BLUE,
        fontSize: 12,
        fontWeight: '700',
    },
    addEditStockingActionRow: {
        flexDirection: 'row',
        gap: 8,
        marginTop: 12,
    },
    addEditStockingPrimaryBtn: {
        flex: 1,
        borderRadius: 10,
        paddingVertical: 12,
        paddingHorizontal: 12,
        backgroundColor: PRIMARY_BLUE,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: 8,
        minHeight: 44,
    },
    addEditStockingPrimaryBtnText: {
        color: PURE_WHITE,
        fontSize: 12,
        fontWeight: '800',
    },
    addEditStockingSecondaryBtn: {
        flex: 1,
        borderRadius: 10,
        paddingVertical: 12,
        paddingHorizontal: 12,
        borderWidth: 1,
        borderColor: '#DDEAFE',
        backgroundColor: '#F5F9FF',
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: 8,
        minHeight: 44,
    },
    addEditStockingSecondaryBtnText: {
        color: PRIMARY_BLUE,
        fontSize: 12,
        fontWeight: '800',
    },
    addEditStockingTertiaryBtn: {
        marginTop: 9,
        borderRadius: 10,
        paddingVertical: 11,
        paddingHorizontal: 12,
        borderWidth: 1,
        borderColor: '#E3EDF8',
        backgroundColor: '#FBFDFF',
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: 8,
        minHeight: 42,
    },
    addEditStockingTertiaryBtnText: {
        color: DARK_BLUE,
        fontSize: 12,
        fontWeight: '800',
    },
    addEditWarningCard: {
        backgroundColor: WARNING_LIGHT,
        borderRadius: 14,
        padding: 14,
        marginBottom: 16,
        borderWidth: 1.5,
        borderColor: WARNING_ORANGE,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
    },
    addEditUndoPrimaryBtn: {
        flex: 1,
        borderRadius: 10,
        paddingVertical: 11,
        paddingHorizontal: 14,
        backgroundColor: WARNING_ORANGE,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        minHeight: 44,
    },
    addEditDeleteWrap: {
        backgroundColor: 'transparent',
        borderRadius: 14,
        padding: 0,
        marginBottom: 16,
        borderWidth: 0,
    },
    addEditDeleteBtn: {
        flex: 1,
        borderRadius: 10,
        paddingVertical: 12,
        paddingHorizontal: 14,
        backgroundColor: ERROR_RED,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        minHeight: 44,
    },
    formTitle: {
        fontSize: 22,
        fontWeight: '700',
        color: DARK_BLUE,
        marginBottom: 6,
    },
    /* Damaged / Expired custom cards */
    damagedCard: {
        backgroundColor: PURE_WHITE,
        borderRadius: 12,
        padding: 14,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: '#F5C6CB',
    },
    productCardDamaged: {
        backgroundColor: '#0F0F0F',
        borderColor: '#222',
        borderWidth: 1,
    },
    damagedCardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
    damagedBadge: { backgroundColor: ERROR_RED, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
    damagedBadgeText: { color: PURE_WHITE, fontWeight: '800', fontSize: 12 },
    damagedCardNew: {
        shadowColor: 'rgba(0,0,0,0.4)',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.4,
        shadowRadius: 18,
        elevation: 8,
        borderWidth: 1,
        borderColor: '#1A1A1A',
        backgroundColor: '#0B0B0B',
    },
    damagedAvatar: {
        width: 56,
        height: 56,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 0.5,
        borderColor: 'rgba(255,255,255,0.1)',
    },
    damagedAvatarText: {
        fontSize: 18,
        fontWeight: '900',
    },
    damagedProductName: {
        fontWeight: '800',
        fontSize: 16,
    },
    damagedStatusBadge: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 10,
        borderWidth: 0.5,
        borderColor: '#444',
    },
    expiredCardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
    expiredBadge: { backgroundColor: WARNING_ORANGE, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
    expiredBadgeText: { color: '#663C00', fontWeight: '800', fontSize: 12 },
    productNameSmall: { fontSize: 16, fontWeight: '800', color: DARK_BLUE },
    productSkuSmall: { fontSize: 12, color: GRAY_500, fontWeight: '600' },
    cardMetaText: { fontSize: 13, color: GRAY_500, marginTop: 6 },
    cardActionsRow: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 10 },
    actionButton: { paddingHorizontal: 12, paddingVertical: 8, backgroundColor: PRIMARY_BLUE, borderRadius: 10 },
    actionButtonText: { color: PURE_WHITE, fontWeight: '700' },
    formSubtitle: {
        fontSize: 15,
        color: GRAY_500,
        marginBottom: 8,
        fontWeight: '500',
    },
    label: {
        fontSize: 14,
        fontWeight: '700',
        color: DARK_BLUE,
        marginTop: 16,
        marginBottom: 10,
    },
    inputForm: {
        borderWidth: 1,
        borderColor: GRAY_300,
        backgroundColor: PURE_WHITE,
        padding: 12,
        borderRadius: 10,
        fontSize: 15,
        color: '#000',
        height: 44,
        fontWeight: '500',
    },
    smallPill: {
        paddingVertical: 6,
        paddingHorizontal: 10,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: GRAY_200,
        backgroundColor: GRAY_100,
        marginBottom: 6,
    },
    statusBadgeDamaged: { backgroundColor: '#111111', borderWidth: 0, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10, marginLeft: 8 },
    statusBadgeText: { color: PURE_WHITE, fontWeight: '800', fontSize: 12 },
    statusBadgeExpired: { backgroundColor: '#FFF4F4', borderWidth: 1, borderColor: ERROR_RED, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10, marginLeft: 8 },
    statusBadgeTextExpired: { color: ERROR_RED, fontWeight: '800', fontSize: 12 },
    statusBadgeWarning: { backgroundColor: WARNING_LIGHT, borderWidth: 0, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10, marginLeft: 8 },
    statusBadgeTextWarning: { color: WARNING_ORANGE, fontWeight: '800', fontSize: 12 },
    statusBadgeSoon: { backgroundColor: WARNING_LIGHT, borderWidth: 1, borderColor: WARNING_ORANGE, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10, marginLeft: 8 },
    statusBadgeTextSoon: { color: WARNING_ORANGE, fontWeight: '800', fontSize: 11 },
    statusBadgeTracked: { backgroundColor: LIGHT_BLUE, borderWidth: 1, borderColor: GRAY_200, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10, marginLeft: 8 },
    statusBadgeTextTracked: { color: PRIMARY_BLUE, fontWeight: '800', fontSize: 11 },
    expiryInfoPill: {
        flexDirection: 'row',
        alignItems: 'center',
        flexShrink: 1,
        borderRadius: 8,
        borderWidth: 1,
        paddingVertical: 6,
        paddingHorizontal: 10,
        marginLeft: 4,
    },
    expiryInfoPillNormal: {
        backgroundColor: LIGHT_BLUE,
        borderColor: GRAY_200,
    },
    expiryInfoPillWarning: {
        backgroundColor: WARNING_LIGHT,
        borderColor: WARNING_ORANGE,
    },
    expiryInfoPillExpired: {
        backgroundColor: ERROR_LIGHT,
        borderColor: ERROR_RED,
    },
    expiryInfoText: {
        marginLeft: 6,
        fontSize: 12,
        fontWeight: '700',
        flexShrink: 1,
    },
    productExpiryPanel: {
        marginHorizontal: 16,
        marginBottom: 10,
        padding: 10,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: GRAY_200,
        backgroundColor: GRAY_50,
    },
    productExpiryPanelExpired: {
        borderColor: ERROR_RED,
        backgroundColor: ERROR_LIGHT,
    },
    productExpiryTopRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 8,
        gap: 8,
    },
    productExpiryTitleWrap: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    productExpiryTitle: {
        fontSize: 12,
        fontWeight: '800',
    },
    productExpiryStatusChip: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 999,
        borderWidth: 1,
    },
    productExpiryStatusChipNormal: {
        borderColor: GRAY_200,
        backgroundColor: PURE_WHITE,
    },
    productExpiryStatusChipExpired: {
        borderColor: ERROR_RED,
        backgroundColor: PURE_WHITE,
    },
    productExpiryStatusText: {
        fontSize: 11,
        fontWeight: '800',
    },
    productExpiryMetaRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    productExpiryMetaChip: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: PURE_WHITE,
        borderWidth: 1,
        borderColor: GRAY_200,
        borderRadius: 999,
        paddingHorizontal: 8,
        paddingVertical: 5,
    },
    productExpiryMetaText: {
        marginLeft: 5,
        fontSize: 11,
        fontWeight: '700',
        color: GRAY_600,
    },
    productExpiryClearButton: {
        marginTop: 8,
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: GRAY_200,
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 6,
        backgroundColor: PURE_WHITE,
    },
    productExpiryClearText: {
        marginLeft: 6,
        color: GRAY_600,
        fontSize: 11,
        fontWeight: '800',
    },
    expiryMonitorToggleActive: {
        backgroundColor: LIGHT_BLUE,
        borderColor: PRIMARY_BLUE,
    },
    tagChip: {
        backgroundColor: '#F7FBFF',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8,
        borderWidth: 0.5,
        borderColor: '#E6F1FF',
        minWidth: 80,
        alignItems: 'center',
        justifyContent: 'center',
    },
    // Action chip used for small actions like Edit to match product tag visuals
    actionChip: {
        backgroundColor: '#F7FBFF',
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 10,
        borderWidth: 0.5,
        borderColor: '#E6F1FF',
        minHeight: 36,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
    },
    // expiryBadge previously had a boxed background. Product list now uses a compact icon-only badge
    expiryBadge: {
        marginLeft: 6,
    },
    expiryCard: {
        shadowColor: 'rgba(6,21,52,0.08)',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.08,
        shadowRadius: 18,
        elevation: 8,
        borderWidth: 0,
    },
    expiryCardExpired: {
        borderColor: ERROR_RED,
        borderWidth: 1.5,
        backgroundColor: '#FFF1F1',
    },
    expiryAvatar: {
        width: 56,
        height: 56,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 0.5,
        borderColor: 'rgba(15,23,42,0.06)'
    },
    expiryAvatarText: {
        fontSize: 18,
        fontWeight: '900',
    },
    progressBarOuter: {
        height: 8,
        backgroundColor: '#F1F5F9',
        borderRadius: 6,
        overflow: 'hidden',
    },
    progressBarInner: {
        height: '100%',
        borderRadius: 6,
    },
    badgeText: {
        fontSize: 12,
        fontWeight: '800',
        letterSpacing: 0.3,
    },
    // subtle card for grouped column content (Master attributes / Inventory metrics)
    columnCard: {
        backgroundColor: '#FBFDFF',
        padding: 12,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#EFF6FF',
        marginTop: 8,
    },
    // Product details styling
    detailOuter: {
        backgroundColor: PURE_WHITE,
        borderRadius: 12,
        padding: 16,
        borderWidth: 1,
        borderColor: GRAY_200,
        marginBottom: 12,
    },
    detailCard: {
        width: '100%',
        backgroundColor: 'transparent'
    },
    detailColumns: {
        flexDirection: 'row',
        gap: 14,
    },
    detailLeft: {
        flex: 1.05,
        minWidth: 180,
        paddingRight: 6,
    },
    detailRight: {
        flex: 0.95,
        paddingLeft: 10,
        borderLeftWidth: 0.3,
        borderLeftColor: 'rgba(15,23,42,0.04)',
        marginLeft: 6,
    },
    metricRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: 8,
    },
    metricCard: {
        flex: 1,
        alignItems: 'center',
        paddingVertical: 14,
        paddingHorizontal: 12,
        borderRadius: 12,
        backgroundColor: '#FFF',
        borderWidth: 1,
        borderColor: '#F1F5F9',
        marginRight: 6,
        flexDirection: 'row',
        justifyContent: 'space-between',
        shadowColor: 'rgba(2,62,138,0.06)',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.06,
        shadowRadius: 14,
        elevation: 6,
    },
    metricValue: {
        fontSize: 20,
        fontWeight: '900',
        color: DARK_BLUE,
    },
    metricLabel: {
        fontSize: 11,
        color: GRAY_500,
        marginTop: 6,
        fontWeight: '700'
    },
    metricIconWrap: {
        width: 36,
        height: 36,
        borderRadius: 10,
        backgroundColor: '#F6FBFF',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 0.5,
        borderColor: '#ECF6FF',
        marginRight: 10,
    },
    fieldError: {
        color: ERROR_RED,
        fontSize: 12,
        marginTop: 6,
        marginLeft: 4,
        fontWeight: '700',
    },
    helperText: {
        fontSize: 12,
        color: GRAY_500,
        marginTop: 6,
        marginLeft: 4,
        fontWeight: '500',
    },
    deleteButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: ERROR_RED,
        padding: 12,
        borderRadius: 10,
        marginTop: 24,
        marginBottom: 16,
        shadowColor: ERROR_RED,
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.18,
        shadowRadius: 6,
        elevation: 3,
    },
    deleteButtonText: {
        color: PURE_WHITE,
        fontSize: 15,
        fontWeight: '700',
    },
    markDamagedButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#111111',
        padding: 10,
        borderRadius: 10,
        marginTop: 10,
        marginBottom: 8,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.18,
        shadowRadius: 5,
        elevation: 2,
    },
    markDamagedButtonText: {
        color: PURE_WHITE,
        fontSize: 14,
        fontWeight: '800',
    },
    formActions: {
        flexDirection: 'row',
        borderTopWidth: 1,
        borderTopColor: GRAY_100,
        padding: 12,
        backgroundColor: PURE_WHITE,
        gap: 8,
    },
    addEditFooterBar: {
        paddingHorizontal: 16,
        paddingVertical: 12,
        gap: 10,
        borderTopColor: '#E3EDF8',
        backgroundColor: '#F9FCFF',
    },
    addEditFooterSecondaryBtn: {
        flex: 1,
        borderRadius: 10,
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderWidth: 1.5,
        borderColor: PRIMARY_BLUE,
        backgroundColor: 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        minHeight: 44,
    },
    addEditFooterSecondaryText: {
        color: PRIMARY_BLUE,
        fontWeight: '700',
        marginLeft: 8,
        fontSize: 13,
    },
    addEditFooterPrimaryBtn: {
        flex: 1,
        borderRadius: 10,
        paddingVertical: 12,
        paddingHorizontal: 14,
        backgroundColor: ACCENT_GREEN,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        minHeight: 44,
        shadowColor: ACCENT_GREEN,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
        elevation: 6,
    },
    addEditFooterPrimaryText: {
        color: PURE_WHITE,
        fontWeight: '800',
        marginLeft: 8,
        fontSize: 13,
    },
    addEditFooterWarningBtn: {
        flex: 1,
        borderRadius: 10,
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderWidth: 1.5,
        borderColor: WARNING_ORANGE,
        backgroundColor: 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        minHeight: 44,
    },
    addEditFooterWarningText: {
        color: WARNING_ORANGE,
        fontWeight: '700',
        marginLeft: 8,
        fontSize: 13,
    },
    cancelButton: {
        flex: 1,
        padding: 12,
        borderRadius: 10,
        alignItems: 'center',
        backgroundColor: GRAY_100,
        borderWidth: 1,
        borderColor: GRAY_200,
    },
    cancelButtonText: {
        color: DARK_BLUE,
        fontSize: 15,
        fontWeight: '700',
    },
    saveButton: {
        flex: 2,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: PRIMARY_BLUE,
        padding: 12,
        borderRadius: 10,
    },
    saveButtonText: {
        color: PURE_WHITE,
        fontSize: 15,
        fontWeight: '700',
    },

    productDetailFooter: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        marginTop: 20,
        paddingHorizontal: 4,
        paddingBottom: 8,
        // Add extra bottom spacing so buttons don't get hidden behind nav bars
        paddingTop: 8,
    },
    productDetailStickyFooter: {
        position: 'absolute',
        left: 12,
        right: 12,
        bottom: 12,
        borderTopWidth: 0.5,
        borderTopColor: '#EEF6FF',
        backgroundColor: PURE_WHITE,
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 14,
        // Keep footer content aligned to the right
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-end',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -6 },
        shadowOpacity: 0.06,
        shadowRadius: 14,
        elevation: 12,
    },
    productDetailHeroCard: {
        backgroundColor: PURE_WHITE,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: '#EAF1FA',
        paddingHorizontal: 14,
        paddingVertical: 14,
        shadowColor: '#0B2E4B',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.06,
        shadowRadius: 18,
        elevation: 5,
    },
    productDetailHeroTopRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 10,
    },
    productDetailHeaderPill: {
        minHeight: 30,
        minWidth: 30,
        borderRadius: 9,
        borderWidth: 1,
        borderColor: GRAY_200,
        backgroundColor: '#FAFCFF',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 9,
        gap: 5,
    },
    productDetailHeaderPillText: {
        fontSize: 11,
        color: DARK_BLUE,
        fontWeight: '700',
    },
    productDetailScreenTitle: {
        fontSize: 13,
        color: GRAY_500,
        fontWeight: '700',
        letterSpacing: 0.3,
    },
    productDetailProductName: {
        fontSize: 22,
        fontWeight: '900',
        color: DARK_BLUE,
        lineHeight: 28,
    },
    productDetailSubMeta: {
        marginTop: 4,
        color: GRAY_500,
        fontSize: 12,
        fontWeight: '600',
    },
    productDetailHeaderChipsRow: {
        marginTop: 12,
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        alignItems: 'center',
    },
    productDetailHeroChip: {
        borderRadius: 999,
        borderWidth: 1,
        borderColor: '#DFE9F6',
        backgroundColor: '#F7FAFE',
        paddingHorizontal: 10,
        paddingVertical: 6,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
    },
    productDetailHeroChipSupplier: {
        backgroundColor: '#EFF6FF',
        borderColor: '#DDEBFF',
    },
    productDetailHeroChipText: {
        fontSize: 11,
        fontWeight: '700',
        color: DARK_BLUE,
    },
    productDetailStockBadge: {
        borderRadius: 999,
        borderWidth: 1,
        borderColor: '#DBF1E5',
        backgroundColor: '#F1FCF6',
        paddingHorizontal: 10,
        paddingVertical: 6,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
    },
    productDetailStockBadgeLow: {
        borderColor: '#FFD8D8',
        backgroundColor: '#FFF4F4',
    },
    productDetailStockBadgeText: {
        fontSize: 11,
        fontWeight: '800',
    },
    productDetailHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 12, backgroundColor: 'transparent', borderBottomWidth: 0, borderBottomColor: 'transparent', shadowColor: 'transparent', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0, shadowRadius: 0, elevation: 0 },
    backBtn: { padding: 8, marginRight: 8 },
    productDetailTitle: { fontSize: 18, fontWeight: '900', color: DARK_BLUE, flex: 1, marginLeft: 6 },
    headerAction: { padding: 8 },
    detailSectionCard: {
        backgroundColor: PURE_WHITE,
        borderWidth: 1,
        borderColor: '#EAF1FA',
        borderRadius: 14,
        padding: 14,
        marginBottom: 12,
        shadowColor: '#102A43',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.04,
        shadowRadius: 14,
        elevation: 3,
    },
    detailSectionHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 10,
        gap: 8,
    },
    productDetailSectionTitle: {
        fontSize: 15,
        fontWeight: '900',
        color: DARK_BLUE,
    },
    productDetailMetaChip: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#DCEAFE',
        backgroundColor: '#EFF6FF',
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 5,
    },
    productDetailMetaChipExpired: {
        borderColor: ERROR_RED,
        backgroundColor: ERROR_LIGHT,
    },
    productDetailMetaText: {
        marginLeft: 6,
        fontSize: 11,
        fontWeight: '800',
    },
    productDetailFactsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginBottom: 12,
    },
    productDetailFactTile: {
        width: '48.5%',
        backgroundColor: '#F8FBFF',
        borderRadius: 11,
        borderWidth: 1,
        borderColor: '#E5F0FB',
        paddingHorizontal: 10,
        paddingVertical: 9,
        minHeight: 68,
    },
    productDetailFactLabel: {
        fontSize: 11,
        color: GRAY_500,
        fontWeight: '700',
    },
    productDetailFactValue: {
        marginTop: 5,
        fontSize: 16,
        color: DARK_BLUE,
        fontWeight: '900',
    },
    productDetailFactValueSmall: {
        marginTop: 5,
        fontSize: 12,
        color: DARK_BLUE,
        fontWeight: '700',
        lineHeight: 16,
    },
    productDetailDescriptionBox: {
        marginTop: 2,
        backgroundColor: '#FBFDFF',
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#EAF1FA',
        paddingHorizontal: 10,
        paddingVertical: 9,
    },
    productDetailDescriptionToggle: {
        marginTop: 8,
        alignSelf: 'flex-start',
    },
    productDetailNoteBox: {
        marginTop: 10,
        backgroundColor: '#F9FBFD',
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#E7EEF6',
        paddingHorizontal: 10,
        paddingVertical: 9,
    },
    productDetailMutedText: {
        fontSize: 12,
        color: GRAY_500,
        fontWeight: '500',
    },
    productDetailLowStockAlert: {
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#FFD7D7',
        backgroundColor: '#FFF4F4',
        paddingHorizontal: 10,
        paddingVertical: 8,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginBottom: 10,
    },
    productDetailLowStockText: {
        flex: 1,
        fontSize: 12,
        color: ERROR_RED,
        fontWeight: '700',
    },
    productDetailMetricRow: {
        flexDirection: 'row',
        gap: 8,
    },
    productDetailMetricCard: {
        flex: 1,
        borderRadius: 11,
        borderWidth: 1,
        borderColor: '#E6F0FA',
        backgroundColor: '#FAFCFF',
        paddingHorizontal: 10,
        paddingVertical: 10,
        minHeight: 88,
    },
    productDetailMetricIconWrap: {
        width: 24,
        height: 24,
        borderRadius: 8,
        backgroundColor: PURE_WHITE,
        borderWidth: 1,
        borderColor: '#E6EEF8',
        alignItems: 'center',
        justifyContent: 'center',
    },
    productDetailMetricLabel: {
        marginTop: 7,
        fontSize: 10,
        color: GRAY_500,
        fontWeight: '700',
    },
    productDetailMetricValue: {
        marginTop: 4,
        fontSize: 17,
        color: DARK_BLUE,
        fontWeight: '900',
    },
    productDetailActionsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        flexWrap: 'wrap',
        justifyContent: 'flex-end',
    },
    productDetailOutlineBtn: {
        borderRadius: 999,
        borderWidth: 1,
        borderColor: '#DEE9F7',
        backgroundColor: PURE_WHITE,
        paddingHorizontal: 10,
        paddingVertical: 6,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
    },
    productDetailOutlineBtnText: {
        fontSize: 11,
        color: PRIMARY_BLUE,
        fontWeight: '800',
    },
    productDetailHistoryRow: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 11,
        borderWidth: 1,
        borderColor: '#E8EFF7',
        backgroundColor: '#FCFDFF',
        paddingHorizontal: 10,
        paddingVertical: 9,
        marginBottom: 8,
    },
    productDetailHistoryLeft: {
        marginRight: 8,
    },
    productDetailHistoryIcon: {
        width: 30,
        height: 30,
        borderRadius: 9,
        alignItems: 'center',
        justifyContent: 'center',
    },
    productDetailHistoryBody: {
        flex: 1,
    },
    productDetailHistoryTitle: {
        fontSize: 12,
        color: DARK_BLUE,
        fontWeight: '700',
    },
    productDetailHistoryMeta: {
        marginTop: 2,
        fontSize: 11,
        color: GRAY_500,
    },
    productDetailHistoryQtyPill: {
        borderRadius: 999,
        borderWidth: 1,
        borderColor: '#E4ECF6',
        backgroundColor: '#F8FBFF',
        paddingHorizontal: 8,
        paddingVertical: 5,
    },
    productDetailHistoryQtyText: {
        fontSize: 11,
        fontWeight: '800',
    },
    productDetailBottomActions: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 2,
    },
    productDetailInlineActionRow: {
        marginTop: 12,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: '#EAF1FA',
        flexDirection: 'row',
        gap: 10,
    },
    productDetailBottomSecondaryBtn: {
        flex: 1,
        minHeight: 44,
        borderRadius: 11,
        borderWidth: 1.5,
        borderColor: PRIMARY_BLUE,
        backgroundColor: '#F4F9FF',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
        paddingHorizontal: 10,
    },
    productDetailBottomSecondaryText: {
        color: PRIMARY_BLUE,
        fontSize: 13,
        fontWeight: '800',
    },
    productDetailBottomPrimaryBtn: {
        flex: 1,
        minHeight: 44,
        borderRadius: 11,
        backgroundColor: ACCENT_GREEN,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
        paddingHorizontal: 10,
        shadowColor: ACCENT_GREEN,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.16,
        shadowRadius: 8,
        elevation: 5,
    },
    productDetailBottomPrimaryBtnDisabled: {
        backgroundColor: GRAY_300,
        shadowColor: GRAY_300,
    },
    productDetailBottomPrimaryText: {
        color: PURE_WHITE,
        fontSize: 13,
        fontWeight: '900',
    },
    stickySecondaryBtn: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: GRAY_200, backgroundColor: PURE_WHITE, minWidth: 110, justifyContent: 'center' },
    stickySecondaryText: { marginLeft: 8, fontWeight: '800', color: DARK_BLUE },
    stickyPrimaryBtn: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 18, borderRadius: 12, backgroundColor: PRIMARY_BLUE, minWidth: 120, justifyContent: 'center', shadowColor: PRIMARY_BLUE, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.18, shadowRadius: 12, elevation: 10 },
    stickyPrimaryText: { color: PURE_WHITE, fontWeight: '900', marginLeft: 6 },
    // --- Stock Operation Specific Styles (from DRAFT 1) ---
    productSelectRow: {
        padding: 14,
        borderBottomWidth: 1,
        borderBottomColor: GRAY_100,
        backgroundColor: PURE_WHITE,
    },
    productSelectRowActive: {
        backgroundColor: '#F5F9FF',
        borderLeftWidth: 2,
        borderLeftColor: PRIMARY_BLUE,
        paddingLeft: 10,
    },
    productSelectName: {
        fontSize: 15,
        fontWeight: '700',
        color: DARK_BLUE,
    },
    productSelectSku: {
        fontSize: 12,
        color: GRAY_500,
        fontWeight: '500',
    },
    selectedProductCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#E6FFEE',
        padding: 12,
        borderRadius: 12,
        marginTop: 12,
        borderWidth: 2,
        borderColor: ACCENT_GREEN,
        shadowColor: ACCENT_GREEN,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.15,
        shadowRadius: 6,
        elevation: 3,
    },
    selectedProductText: {
        fontSize: 14,
        fontWeight: '700',
        color: ACCENT_GREEN,
    },
    transactionTypeContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
        marginBottom: 18,
    },
    productDetailsModalOuter: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.45)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 16,
    },
    productDetailsModalCard: {
        width: '98%',
        maxWidth: 1100,
        maxHeight: '96%',
        backgroundColor: PURE_WHITE,
        borderRadius: 16,
        padding: 24,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 18 },
        shadowOpacity: 0.12,
        shadowRadius: 28,
        elevation: 18,
    },
    productDetailsModalCardFull: {
        width: '100%',
        height: '100%',
        maxWidth: '100%',
        maxHeight: '100%',
        borderRadius: 0,
        padding: 18,
        marginTop: Platform.OS === 'android' ? (RNStatusBar?.currentHeight || 0) : 6,
    },
    // Rounded bottom-sheet style for modal on narrow screens (fits content and keeps rounded top corners)
    productDetailsModalCardSheet: {
        width: '100%',
        alignSelf: 'stretch',
        maxHeight: '92%',
        backgroundColor: PURE_WHITE,
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        borderBottomLeftRadius: 12,
        borderBottomRightRadius: 12,
        padding: 18,
        marginHorizontal: 0,
        marginBottom: Platform.OS === 'android' ? 0 : 8,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -6 },
        shadowOpacity: 0.1,
        shadowRadius: 18,
        elevation: 18,
    },
    productDetailsModalOuterFull: {
        justifyContent: 'flex-end',
        alignItems: 'stretch',
        padding: 0,
        paddingBottom: 8,
    },
    modalHandleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 8,
    },
    modalHandle: {
        width: 48,
        height: 5,
        borderRadius: 99,
        backgroundColor: GRAY_200,
        alignSelf: 'center',
        marginVertical: 6,
    },
    modalCloseBtn: {
        padding: 8,
    },
    productDetailsModalFooter: {
        marginTop: 12,
        borderTopWidth: 1,
        borderTopColor: GRAY_100,
        paddingTop: 12,
    },
    modalFooterBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: GRAY_200,
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderRadius: 12,
        backgroundColor: PURE_WHITE,
        minWidth: 110,
        justifyContent: 'center'
    },
    chipTransaction: {
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 12,
        backgroundColor: GRAY_200,
        borderWidth: 1.5,
        borderColor: GRAY_300,
    },
    chipTransactionActive: {
        backgroundColor: PRIMARY_BLUE,
        borderColor: DARK_BLUE,
        ...Platform.select({
            ios: { shadowColor: PRIMARY_BLUE, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.18, shadowRadius: 8 },
            android: { elevation: 6 }
        })
    },
    chipTransactionText: {
        color: GRAY_500,
        fontWeight: '700',
        fontSize: 13,
    },
    chipTransactionTextActive: {
        color: PURE_WHITE,
    
    },
});

export default App;