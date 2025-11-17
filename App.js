import { StatusBar } from 'expo-status-bar';
import React, { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import {
    StatusBar as RNStatusBar,
    Platform,
    StyleSheet,
    Text,
    View,
    SafeAreaView,
    TouchableOpacity,
    TextInput,
    ScrollView,
    Alert,
    Dimensions,
    Animated,
    KeyboardAvoidingView,
    Keyboard,
    TouchableWithoutFeedback,
    Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// --- NEW OFFLINE-FIRST INTEGRATION ---
// Import DB functions from external file
import { getDbConnection, initializeDatabase, exportDatabase, ensureDbPersisted } from './database'; 
import { Share } from 'react-native';
import uuid from 'react-native-uuid';
import NetInfo from '@react-native-community/netinfo';

// --- Color Definitions (from DRAFT 1) ---
const PRIMARY_BLUE = '#2563EB';
// Modern bright blue
const ACCENT_GREEN = '#10B981'; // Success/Synced
const DARK_BLUE = '#1E40AF';
// Darker shade for text contrast
const LIGHT_OFF_WHITE = '#F8FAFC'; // Modern light background
const ERROR_RED = '#EF4444';
// Modern red for errors
const WARNING_ORANGE = '#F59E0B'; // Modern amber for warnings
const GRAY_50 = '#F9FAFB';
const GRAY_100 = '#F3F4F6';
const GRAY_200 = '#E5E7EB';
const GRAY_300 = '#D1D5DB';
const GRAY_400 = '#9CA3AF';
const GRAY_500 = '#6B7280';

// Enhanced color palette for polished UI
const SECONDARY_BLUE = '#3B82F6';
const LIGHT_BLUE = '#EFF6FF';
const SUCCESS_LIGHT = '#D1FAE5';
const ERROR_LIGHT = '#FEE2E2';
const WARNING_LIGHT = '#FEF3C7';
const PURE_BLACK = '#000000';
const PURE_WHITE = '#FFFFFF';
// --- Responsive Menu Width (80% of screen width) ---
const { width: screenWidth } = Dimensions.get('window');
const MENU_SLIDE_WIDTH = screenWidth * 0.8;


// --- Mock Data (Simulating Local Database) ---
const MOCK_USERS = [
  { username: 'admin', password: 'password123', role: 'Administrator' },
  { username: 'staff', password: 'staffpass', role: 'Staff' },
];
const CURRENCY_SYMBOL = '₱';

// --- Utility Functions (from DRAFT 1) ---

/** Generates a basic SKU from name and ID */
const generateSku = (name, id) => {
    const slug = name.toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-*|-*$/g, '');
    return `${slug}-${id.substring(0, 4)}`.toUpperCase(); // Use a short UUID part for SKU
};

/** Formats a price number to Philippine Peso currency string */
const formatPrice = (price) => {
    return `${CURRENCY_SYMBOL}${price.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;
};

// ===============================================================
// === DATABASE & SYNC SERVICE (Now uses external database.js) ===
// ===============================================================


/** Fetches all non-deleted products and transforms them for the UI */
async function loadProductsFromDb(db) {
    if (!db) {
        console.error('Database object is null.');
        return [];
    }
    try {
        // NOTE: db.getAllAsync is available on the Expo SQLite object
        const results = await db.getAllAsync(`
            SELECT * FROM products WHERE is_deleted = 0 ORDER BY name COLLATE NOCASE ASC;
        `);

        return results.map(p => ({
            id: p.id,
            name: p.name,
            price: p.price,
            quantity: p.quantity,
            sku: generateSku(p.name, p.id), // Calculate SKU for display
            syncStatus: p.is_synced === 1 ? 'SYNCED' : 'PENDING_SYNC',
            lastTransaction: p.last_transaction_note || 'N/A', // Map DB note to UI field
            is_deleted: p.is_deleted,
            updated_at: p.updated_at,
        }));
    } catch (error) {
        console.error('Error loading products from DB:', error);
        return [];
    }
}


// ------------------------------------
// MOCK API HELPERS (Implement these for your real backend)
// ------------------------------------

// IMPORTANT: This is a simulation. Replace with actual fetch calls.
const MOCK_API_ENDPOINT = 'https://api.example.com/inventory';
async function uploadChangesToRemote(pendingChanges) {
    console.log(`SIMULATING UPLOAD of ${pendingChanges.length} changes to ${MOCK_API_ENDPOINT}`);
    // Simulate network delay and success
    await new Promise(resolve => setTimeout(resolve, 1500)); 
    console.log('SIMULATED UPLOAD SUCCESSFUL.');
    return { success: true };
}

async function downloadChangesFromRemote(lastSyncTimestamp) {
    console.log(`SIMULATING DOWNLOAD of changes since ${lastSyncTimestamp}`);
    // Simulate fetching changes from server
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Simulate remote updates (e.g., an item added remotely or an update to a synced item)
    const remoteUpdates = [
        // Example: a remote update for a potentially already synced item
        // { id: 'remote-123', name: 'Server Update Item', price: 99.99, quantity: 50, updated_at: new Date().toISOString() },
    ];

    console.log(`SIMULATED DOWNLOAD found ${remoteUpdates.length} updates.`);
    return remoteUpdates;
}


// ------------------------------------
// CORE SYNCHRONIZATION LOGIC
// ------------------------------------

async function syncData(db, onSyncComplete) {
    const start = Date.now();
    console.log('Starting data synchronization...');
    let syncSuccess = false;

    if (!db) {
        console.error('DB not ready for sync.');
        onSyncComplete(false);
        return;
    }

    try {
        const netState = await NetInfo.fetch();
        if (!netState.isConnected) {
            console.log('Sync skipped: Device is offline.');
            Alert.alert('Offline', 'Cannot sync data. The device is currently offline.');
            onSyncComplete(false);
            return;
        }

        // --- A. UPLOAD Local Changes ---
        
        // Fetch all unsynced or deleted records
        const pendingChanges = await db.getAllAsync(
            `SELECT * FROM products WHERE is_synced = 0 OR is_deleted = 1;`
        );
        
        if (pendingChanges.length > 0) {
            console.log(`Found ${pendingChanges.length} records to upload.`);
            
            // 1. Send to Remote API
            await uploadChangesToRemote(pendingChanges); 

            // 2. Mark successful changes as synced in a single transaction
            await db.withTransactionAsync(async () => {
                for (const row of pendingChanges) {
                    if (row.is_deleted === 1) {
                        // Hard delete locally if marked for deletion and uploaded successfully
                        await db.runAsync(`DELETE FROM products WHERE id = ?;`, [row.id]);
                    } else {
                        // Mark as fully synced
                        await db.runAsync(`UPDATE products SET is_synced = 1 WHERE id = ?;`, [row.id]);
                    }
                }
            });
            console.log('Local changes uploaded successfully.');
        }


        // --- B. DOWNLOAD Remote Changes ---
        
        const lastSyncTimestamp = '2024-01-01T00:00:00.000Z'; 
        const remoteUpdates = await downloadChangesFromRemote(lastSyncTimestamp); 

        if (remoteUpdates.length > 0) {
            console.log(`Found ${remoteUpdates.length} remote updates to process.`);

            await db.withTransactionAsync(async () => {
                for (const remoteItem of remoteUpdates) {
                    const localItem = await db.getFirstAsync(
                        `SELECT updated_at, is_synced FROM products WHERE id = ?;`,
                        [remoteItem.id]
                    );

                    // Conflict Resolution: Last-Write-Wins logic
                    if (!localItem) {
                        // Case 1: New remote record. Insert it.
                        await db.runAsync(
                            `INSERT INTO products (id, name, price, quantity, last_transaction_note, updated_at, is_synced, is_deleted)
                             VALUES (?, ?, ?, ?, ?, ?, 1, 0)`,
                            [
                                remoteItem.id, remoteItem.name, remoteItem.price, 
                                remoteItem.quantity || 0, remoteItem.last_transaction_note || 'Remote Sync', 
                                remoteItem.updated_at
                            ]
                        );
                    } else if (localItem.is_synced === 1 && new Date(remoteItem.updated_at) > new Date(localItem.updated_at)) {
                         // Case 2: Local is synced AND Remote is newer. Overwrite local.
                        await db.runAsync(
                            `UPDATE products 
                             SET name = ?, price = ?, quantity = ?, last_transaction_note = ?, updated_at = ?, is_synced = 1, is_deleted = 0
                             WHERE id = ?;`,
                            [
                                remoteItem.name, remoteItem.price, remoteItem.quantity || 0, 
                                remoteItem.last_transaction_note || 'Remote Sync', remoteItem.updated_at, 
                                remoteItem.id
                            ]
                        );
                    }
                }
            });
            console.log('Remote updates successfully merged.');
        }
        
        const duration = ((Date.now() - start) / 1000).toFixed(2);
        console.log(`Data synchronization complete in ${duration}s! ✅`);
        syncSuccess = true;

    } catch (error) {
        console.error('An error occurred during synchronization:', error);
        Alert.alert('Sync Failed', 'An error occurred during sync. Check console for details.');
    } finally {
        onSyncComplete(syncSuccess); 
    }
}

// ===============================================================
// === END DATABASE & SYNC SERVICE ===
// ===============================================================


// --- Custom Screen Components (from DRAFT 1) ---

const LoginScreen = ({ handleLogin, openForgot }) => {
    // ... (LoginScreen content remains the same)
    const [username, setUsername] = useState('admin');
    const [password, setPassword] = useState('password123');
    const [showPassword, setShowPassword] = useState(false);
    return (
        <KeyboardAvoidingView
            style={styles.fullScreenCenter}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
            <View style={styles.loginContainer}>
                <Ionicons name="lock-closed" size={48} color={PRIMARY_BLUE} style={{ marginBottom: 20 }} />

                <Text style={styles.loginTitle}>Cooperative Inventory Management System</Text>

            
                <View style={styles.inputGroup}>
                    <Ionicons name="person-circle-outline" size={24} color="#666" style={styles.inputIcon} />
                    <TextInput
                        style={styles.input}
                        placeholder="User Name (admin or staff)"
                        value={username}
                        onChangeText={setUsername}
                        autoCapitalize="none"
                        autoCorrect={false}
                    />
                </View>

            
                <View style={[styles.inputGroup, { marginBottom: 30 }]}>

                    <Ionicons name="key-outline" size={24} color="#666" style={styles.inputIcon} />
                    <TextInput
                         style={styles.input}
                        placeholder="Password"
                        value={password}
                        onChangeText={setPassword}
                        secureTextEntry={!showPassword}
                        autoCorrect={false}
                />


                    <TouchableOpacity
                         style={styles.togglePassword}
                        onPress={() => setShowPassword(!showPassword)}
                    >

                   
                        <Ionicons name={showPassword ?
"eye-off-outline" : "eye-outline"} size={24} color="#666" />
                    </TouchableOpacity>
                </View>

                <TouchableOpacity
                    style={styles.loginButton}
                    onPress={() => handleLogin(username, password)}
                >
                    <Text style={styles.loginButtonText}>Sign In</Text>
                </TouchableOpacity>

                <TouchableOpacity onPress={() => openForgot && openForgot(username)}>
                    <Text style={styles.forgotPassword}>Forgot Password?</Text>
                </TouchableOpacity>
            </View>
        </KeyboardAvoidingView>
    );
};


const ProductCard = ({ product, onEdit, onDelete }) => {
    // Uses the calculated 'quantity' and derived 'syncStatus' from loadProductsFromDb
    const isLowStock = product.quantity <= 5;
    const syncStatusStyle = product.syncStatus === 'SYNCED' ? styles.statusSynced : styles.statusPending;

    return (
        <TouchableOpacity
            style={[styles.productCard, isLowStock && styles.productCardLowStockBorder]}
            activeOpacity={0.9}
        >
            <View style={styles.cardContent}>
                <View style={styles.productHeader}>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.productName}>{product.name}</Text>
                        <Text style={styles.productSku}>{product.sku}</Text>
                    </View>

                    <Text style={styles.productPrice}>{formatPrice(product.price)}</Text>
                </View>

                <View style={styles.productDetailsRow}>
                    <View style={[styles.quantityPill, isLowStock && styles.quantityPillLow]}>
                        <Ionicons name="cube-outline" size={14} color={isLowStock ? ERROR_RED : PRIMARY_BLUE} />
                        <Text style={[styles.quantityText, isLowStock && { color: ERROR_RED }]}>{product.quantity} pcs</Text>
                    </View>


                    <View style={[styles.statusPill, syncStatusStyle, { paddingHorizontal: 10 }]}>
                        <Ionicons
                            name={product.syncStatus === 'SYNCED' ? 'cloud-done-outline' : 'sync-circle-outline'}
                            size={14}
                            color="#FFF"
                        />
                        <Text style={styles.statusTextSync}>
                            {product.syncStatus === 'SYNCED' ? 'SYNCED' : 'PENDING'}
                        </Text>
                    </View>
                </View>
                
                {/* Use the new 'lastTransaction' field */}
                {product.lastTransaction && (
                    <Text style={styles.productSku} numberOfLines={1}>
                        Last Note: {product.lastTransaction}
                    </Text>
                )}
            </View>

            <View style={styles.cardActions}>
                <TouchableOpacity
                    onPress={(e) => { e.stopPropagation(); onEdit(product); }}
                    style={styles.iconButton}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    accessibilityLabel={`Edit ${product.name}`}
                >
                    <Ionicons name="create-outline" size={18} color={PRIMARY_BLUE} />
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={(e) => { e.stopPropagation(); onDelete && onDelete(product.id, product.name); }}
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


// --- NEW SCREEN: Inventory Summary (The Dashboard Overview) ---
const InventorySummaryScreen = ({ products, setScreen, handleSync, isSyncing }) => {
    const totalProducts = products.length;
    const lowStockCount = products.filter(p => p.quantity <= 5).length;
    const pendingSyncCount = products.filter(p => p.syncStatus !== 'SYNCED').length;
    
    return (
        <SafeAreaView style={styles.fullScreen}>
            <View style={styles.dashboardHeader}>
                <View style={styles.headerTitleContainer}>
                    <Text style={styles.headerMainTitle}>Inventory Summary</Text>
                    <Text style={styles.headerSubTitle}>High-level overview of your stock</Text>

                </View>

             
                <View style={styles.statCardsContainer}>
                    <View style={styles.statCard}>
                        <Ionicons name="layers-outline" size={22} color={DARK_BLUE} />

                    
                        <Text style={styles.statCount}>{totalProducts}</Text>
                        <Text style={styles.statLabel}>Total Items</Text>
                    </View>
                    <View style={[styles.statCard, { backgroundColor: '#FFF1F1' }]}>

                        
                        <Ionicons name="warning-outline" size={22} color={ERROR_RED} />
                        <Text style={[styles.statCount, { color: ERROR_RED }]}>{lowStockCount}</Text>
                        <Text style={styles.statLabel}>Low Stock</Text>

                </View>

                     <View style={[styles.statCard, { backgroundColor: '#FFF9F1' }]}>
                        <Ionicons name="cloud-upload-outline" size={22} color={WARNING_ORANGE} />
                        <Text style={[styles.statCount, { color: WARNING_ORANGE }]}>{pendingSyncCount}</Text>

                        <Text style={styles.statLabel}>Pending</Text>
                    
                    </View>
                </View>
                
                {/* NEW SYNC BUTTON for Summary screen */}
                <TouchableOpacity
                    style={[
                        styles.summaryActionButton, 
                        { 
                            backgroundColor: pendingSyncCount > 0 ? WARNING_ORANGE : ACCENT_GREEN, 
                            marginTop: 20, 
                            opacity: isSyncing ? 0.6 : 1 
                        }
                    ]}
                    onPress={handleSync}
                    disabled={isSyncing}
                >
                    <Ionicons name="cloud-upload-outline" size={22} color="#FFF" style={{ marginRight: 8 }} />
                    <Text style={styles.summaryActionButtonText}>
                        {isSyncing ? 'Synchronizing...' : (pendingSyncCount > 0 ? `Sync ${pendingSyncCount} Pending Changes` : 'Data is Synced')}
                    </Text>
                </TouchableOpacity>


                <View style={[styles.listSectionHeader, { marginTop: 20, borderBottomWidth: 0 }]}>

                    <Text style={styles.listTitle}>Quick Actions</Text>
                </View>


                {/* Navigation to List/Add/StockOps */}
                <View style={styles.summaryActionsContainer}>
       
                    <TouchableOpacity
                        style={[styles.summaryActionButton, { backgroundColor: PRIMARY_BLUE }]}
                        onPress={() => setScreen('inventoryList')}
                    >
              
                        <Ionicons name="list-outline" size={22} color="#FFF" style={{ marginRight: 8 }} />
                        <Text style={styles.summaryActionButtonText}>View Full Inventory List</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
              
                        style={[styles.summaryActionButton, { backgroundColor: ACCENT_GREEN, marginBottom: 15 }]}
                        onPress={() => setScreen('add')}
                    >
                        <Ionicons name="add-circle-outline" size={22} color="#FFF" style={{ marginRight: 8 }} />
      
                        <Text style={styles.summaryActionButtonText}>Add New Product</Text>
                    </TouchableOpacity>

                    {/* Quick actions: stock adjustments are available inside Edit Product screen now */}
                </View>

            </View>
        </SafeAreaView>
    );
};


// --- NEW SCREEN: Inventory List (The Searchable/Filterable List) ---
const InventoryListScreen = ({ products, setScreen, onEdit, onDelete }) => {
    // ... (InventoryListScreen content remains the same)
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedFilter, setSelectedFilter] = useState('ALL'); // ALL | LOW | PENDING
    const [isSearchFocused, setIsSearchFocused] = useState(false);
    const [isScrolled, setIsScrolled] = useState(false);
    const searchInputRef = useRef(null);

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
        searchInputRef.current?.clear();
        searchInputRef.current?.focus();
    }, []);
    const filteredBySearch = useMemo(() => {
        if (!searchQuery.trim()) return products;
        const query = searchQuery.toLowerCase().trim();
        return products.filter(p => {
            const nameMatch = p.name.toLowerCase().includes(query);
            const skuMatch = p.sku.toLowerCase().includes(query);
            return nameMatch || skuMatch;
        });
    }, [products, searchQuery]);
    const filteredProducts = useMemo(() => {
        if (selectedFilter === 'LOW') return filteredBySearch.filter(p => p.quantity <= 5);
        if (selectedFilter === 'PENDING') return filteredBySearch.filter(p => p.syncStatus !== 'SYNCED');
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
        return filteredProducts.map(p => (
            <ProductCard key={p.id} product={p} onEdit={onEdit} onDelete={onDelete} />
        ));
    }, [products, filteredProducts, onEdit, onDelete, clearSearch]);


    return (
        <SafeAreaView style={styles.fullScreen}>
            <View style={[styles.dashboardHeader, isScrolled && styles.dashboardHeaderScrolled]}>
                <View style={styles.headerTitleContainer}>
                    <Text style={styles.headerMainTitle}>Inventory List</Text>
                    <Text style={styles.headerSubTitle}>Search and manage individual products</Text>

                </View>

                {/* Search Bar */}
                <View style={styles.searchBarContainer}>
                    <TouchableWithoutFeedback
                        onPress={() => searchInputRef.current?.focus()}
                    >
                        <View style={[styles.searchInputContainer, isSearchFocused && styles.searchInputContainerFocused]}>
                            <View style={styles.searchIconContainer}>

                                <Ionicons name="search-outline" size={20} color={isSearchFocused ? PRIMARY_BLUE : '#666'} />
                            </View>
                            <TextInput

                                ref={searchInputRef}
                                style={styles.searchInput}
                                placeholder="Search products by name or SKU..."

                                 placeholderTextColor="#999999"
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


                                    <Ionicons name="close-circle" size={20} color="#666666" />
                                </TouchableOpacity>
                            )}

                        </View>

                    </TouchableWithoutFeedback>

                    <TouchableOpacity
                        onPress={() => {

                            if (searchQuery.trim()) {

                                handleSearchSubmit();
                                Keyboard.dismiss();
                            }
                        }}
                        style={[
                            styles.searchButtonImproved,

                        
                            searchQuery.trim() ?
                            null : { opacity: 0.6 }
                        ]}
                        activeOpacity={0.8}
                        disabled={!searchQuery.trim()}

                    >

                
                        <Ionicons name="search" size={20} color="#FFF" style={{ marginRight: 4 }} />
                        <Text style={styles.searchButtonText}>Search</Text>
                    </TouchableOpacity>
                </View>


          {/* Filter Chips */}
            
                <View style={styles.filterChipsContainer}>
                    <TouchableOpacity
                        style={[styles.chip, selectedFilter === 'ALL' && styles.chipActive]}


                       onPress={() => setSelectedFilter('ALL')}
                    >
 
                        <Text style={[styles.chipText, selectedFilter === 'ALL' && styles.chipTextActive]}>All</Text>
                    </TouchableOpacity>

              <TouchableOpacity
                        style={[styles.chip, selectedFilter === 'LOW' && styles.chipActive]}
        
                        onPress={() => setSelectedFilter('LOW')}
                    >

                         <Text style={[styles.chipText, selectedFilter === 'LOW' && styles.chipTextActive]}>Low Stock</Text>
                    </TouchableOpacity>
          
                    <TouchableOpacity

            style={[styles.chip, selectedFilter === 'PENDING' && styles.chipActive]}


                        onPress={() => setSelectedFilter('PENDING')}
                    >

                <Text style={[styles.chipText, selectedFilter === 'PENDING' && styles.chipTextActive]}>Pending</Text>
     
                    </TouchableOpacity>
                </View>

    </View>

            {/* List Header & ScrollView */}
            <View style={styles.listSectionHeader}>

         <Text style={styles.listTitle}>Results ({filteredProducts.length})</Text>
            </View>

            
            <ScrollView

                    contentContainerStyle={styles.listContentContainer}
                style={styles.listScroll}

             keyboardShouldPersistTaps="handled"
                onScroll={(e) => setIsScrolled(e.nativeEvent.contentOffset.y > 6)}
                scrollEventThrottle={16}
            >

   
                {listContent}

     </ScrollView>

            {/* FAB */}
            <View style={styles.fabContainer} pointerEvents="box-none">
                <TouchableOpacity style={styles.fabPill} onPress={() => setScreen('add')}>
                    <Ionicons name="add" size={20} color="#FFF" />


         
                    <Text style={styles.fabLabel}>Add Product</Text>
                </TouchableOpacity>
            </View>
        </SafeAreaView>
    );
};


const AddEditForm = ({ product, handleSave, handleCancel, handleDelete, handleStockTransaction, handleUndoStock, getLastStockChange, handleUndoEdit, getLastEdit, onOpenReceipt }) => {
    // ... (AddEditForm content) - extended with inline stock ops and undo edit
    const isEdit = !!product;
    const [name, setName] = useState(product ? product.name : '');
    const [sku, setSku] = useState(product ? product.sku : '');
    const [price, setPrice] = useState(product ? product.price.toString() : '');
    const [quantity, setQuantity] = useState(product ? product.quantity.toString() : '');
    
    const handleFormSave = useCallback(() => {
        // Validation checks
        const trimmedName = name.trim();
        const trimmedPrice = price.trim();
        const trimmedQuantity = quantity.trim();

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
        const data = {
            name: trimmedName,
            sku: sku.trim(),
            price: priceNum,
            quantity: quantityNum,
        };
        if
        (isEdit) {
            data.id = product.id;
        }

        handleSave(data);
    }, [name, sku, price, quantity, isEdit, product, handleSave]);
    // --- Delete Confirmation Logic ---
    const confirmDelete = useCallback(() => {
        if (!product || !handleDelete) return;

        Alert.alert(
            "Confirm Deletion",
            `Are you sure you want to permanently delete product: ${product.name} (ID: ${product.id})? This will sync as a deletion once online.`,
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
    const StockOpsInline = ({ product, onExecute, onUndo, getLastChange, onOpenReceipt }) => {
        // Default to SALE for inline operations; Receipt is handled via Receipt Overview
        const [type, setType] = useState('SALE');
        const [qty, setQty] = useState('');
        const [notes, setNotes] = useState('');

        useEffect(() => {
            if (type === 'ADJUSTMENT_COUNT' && product) {
                setQty(product.quantity.toString());
            }
        }, [type, product]);

        // Remove Receipt and Loss/Damage from inline types per request; Receipt becomes an overview flow
        const titleMap = {
            SALE: 'Sale',
            ADJUSTMENT_MANUAL: 'Manual Adj',
            ADJUSTMENT_COUNT: 'Stock Count',
        };

        const quantityLabel = type === 'ADJUSTMENT_COUNT'
            ? 'New Total Quantity' : (type === 'ADJUSTMENT_MANUAL' ? 'Adjustment (+/-)' : 'Quantity to Remove');

        const handleExecute = () => {
            const n = parseInt(qty, 10);
            const isCount = type === 'ADJUSTMENT_COUNT';
            if (type === 'ADJUSTMENT_MANUAL') {
                if (isNaN(n) || qty.trim() === '' || qty.trim() === '-') {
                    Alert.alert('Invalid Quantity', 'Enter a valid whole number for manual adjustment.');
                    return;
                }
                if (n < 0 && product.quantity < Math.abs(n)) {
                    Alert.alert('Insufficient Stock', `Only ${product.quantity} units available.`);
                    return;
                }
            } else {
                if (isNaN(n) || n <= 0) {
                    Alert.alert('Invalid Quantity', 'Enter a positive whole number.');
                    return;
                }
                if (!isCount && type === 'SALE' && product.quantity < n) {
                    Alert.alert('Insufficient Stock', `Only ${product.quantity} units available.`);
                    return;
                }
            }

            onExecute(type, n, isCount, notes || '');
            // Clear inputs
            setQty(''); setNotes('');
        };

        const last = getLastChange && getLastChange();

        return (
            <View>
                {/* Receipt is handled via Receipt Overview modal */}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={styles.label}>Transaction Type</Text>
                    <TouchableOpacity style={[styles.summaryActionButton, { backgroundColor: SECONDARY_BLUE, paddingHorizontal: 10 }]} onPress={() => onOpenReceipt && onOpenReceipt(product.id)}>
                        <Ionicons name="document-text-outline" size={16} color="#FFF" style={{ marginRight: 6 }} />
                        <Text style={[styles.summaryActionButtonText, { fontSize: 13, color: '#FFF' }]}>Receipt Overview</Text>
                    </TouchableOpacity>
                </View>
                <View style={styles.transactionTypeContainer}>
                    {Object.keys(titleMap).map(k => (
                        <TouchableOpacity key={k} style={[styles.chipTransaction, type === k && styles.chipTransactionActive]} onPress={() => setType(k)}>
                            <Text style={[styles.chipTransactionText, type === k && styles.chipTransactionTextActive]}>{titleMap[k]}</Text>
                        </TouchableOpacity>
                    ))}
                </View>

                <Text style={styles.label}>{quantityLabel}</Text>
                <TextInput style={styles.inputForm} value={qty} onChangeText={(t) => setQty(t.replace(/[^0-9-]/g, ''))} keyboardType='numeric' placeholder='Quantity' />
                <Text style={styles.label}>Notes (optional)</Text>
                <TextInput style={[styles.inputForm, { height: 80, textAlignVertical: 'top' }]} value={notes} onChangeText={setNotes} multiline />

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 }}>
                    <TouchableOpacity style={[styles.saveButton, { flex: 1, marginRight: 8 }]} onPress={handleExecute}>
                        <Text style={styles.saveButtonText}>Execute</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.cancelButton, { flex: 1 }]} onPress={() => { setQty(''); setNotes(''); }}>
                        <Text style={styles.cancelButtonText}>Clear</Text>
                    </TouchableOpacity>
                </View>

                {last && (
                    <View style={{ marginTop: 12 }}>
                        <Text style={styles.helperText}>Last change: {last.note || ''}</Text>
                        <TouchableOpacity style={[styles.deleteButton, { marginTop: 8 }]} onPress={() => {
                            Alert.alert('Confirm Undo', 'Are you sure you want to undo the last stock change for this product?', [
                                { text: 'Cancel', style: 'cancel' },
                                { text: 'Undo', style: 'default', onPress: onUndo }
                            ]);
                        }}>
                            <Text style={styles.deleteButtonText}>Undo Last Change</Text>
                        </TouchableOpacity>
                    </View>
                )}
            </View>
        );
    };

    return (
        <KeyboardAvoidingView
            style={styles.fullScreen}
            behavior="height"
        >
            <ScrollView contentContainerStyle={styles.formContentContainer} keyboardShouldPersistTaps="handled">
                <Text style={styles.formTitle}>{isEdit ? 'Edit Product' : 'Add New Product'}</Text>
                <Text style={styles.formSubtitle}>{isEdit ? `ID: ${product.id}`


: 
'Fill in the details below.'}</Text>

                {/* Form Fields */}
                <Text style={styles.label}>Product Name</Text>
                <TextInput
                    style={styles.inputForm}

                      placeholder="e.g., Premium Coffee Beans"
                    value={name}
                    onChangeText={setName}
                    autoFocus={true}

   />


                    <Text style={styles.label}>SKU / Barcode (Optional, Auto-Generated if Empty)</Text>
        
                <TextInput
                    style={styles.inputForm}
                    placeholder="e.g., CFB-101-L"

              value={sku}

                      onChangeText={setSku}
               
                    autoCapitalize="characters"
                />

                <Text style={styles.label}>Unit Price ({CURRENCY_SYMBOL})</Text>

             <TextInput

                         style={styles.inputForm}
                    placeholder="0.00"
  
                    value={price}

             onChangeText={(text) => setPrice(text.replace(/[^0-9.]/g, ''))} // Allow only numbers and one decimal point
                    keyboardType="numeric"

             />
                <Text style={styles.helperText}>e.g.
199.50 — include cents if necessary</Text>

                <Text style={styles.label}>Current Stock Quantity</Text>
                <TextInput
                    style={styles.inputForm}
                    placeholder="0"


                    value={quantity}
                    
                    onChangeText={(text) => setQuantity(text.replace(/[^0-9]/g, ''))} // Allow only integers
                    keyboardType="numeric"
                />
                <Text style={styles.helperText}>Whole number only.
Use 0 for out of stock.</Text>

                {/* Delete Button for Edit Mode */}
                {isEdit && (
                    <TouchableOpacity style={styles.deleteButton} onPress={confirmDelete}>
                        <Ionicons name="trash-outline" size={20} color="#FFF" style={{ marginRight: 8 }} />

 
                        <Text style={styles.deleteButtonText}>Delete Product</Text>
                    </TouchableOpacity>
                )}

                {/* Undo Last Edit (visible only when there is an edit to undo) */}
                {isEdit && getLastEdit && (() => {
                    const lastEdit = getLastEdit(product.id);
                    if (!lastEdit) return null;
                    return (
                        <View style={{ marginTop: 12, padding: 12, borderRadius: 10, backgroundColor: WARNING_LIGHT, borderWidth: 1, borderColor: WARNING_ORANGE }}>
                            <Text style={[styles.helperText, { color: WARNING_ORANGE }]}>Last edit: {lastEdit.note || 'Manual Edit'}</Text>
                            <TouchableOpacity style={[styles.cancelButton, { marginTop: 8 }]} onPress={() => {
                                Alert.alert('Confirm Undo Edit', 'Revert the last edit made to this product?', [
                                    { text: 'Cancel', style: 'cancel' },
                                    { text: 'Undo Edit', style: 'default', onPress: () => handleUndoEdit && handleUndoEdit(product.id) }
                                ]);
                            }}>
                                <Text style={styles.cancelButtonText}>Undo Last Edit</Text>
                            </TouchableOpacity>
                        </View>
                    );
                })()}

                {/* Inline Stock Operations (UC06 - UC012) */}
                {isEdit && handleStockTransaction && (
                    <View style={{ marginTop: 16, padding: 12, borderRadius: 12, backgroundColor: GRAY_50, borderWidth: 1, borderColor: GRAY_200 }}>
                        {/* Inline stock actions (Receipt moved to Receipt Overview) */}
                        <StockOpsInline
                            product={product}
                            onExecute={(type, qty, isCount, notes) => {
                                handleStockTransaction(product.id, type, qty, isCount, notes);
                            }}
                            onUndo={() => handleUndoStock && handleUndoStock(product.id)}
                            getLastChange={() => getLastStockChange ? getLastStockChange(product.id) : null}
                            onOpenReceipt={onOpenReceipt}
                        />
                    </View>
                )}
            </ScrollView>

            <View style={styles.formActions}>

                {isEdit && getLastEdit && getLastEdit(product.id) ? (
                    <TouchableOpacity style={[styles.cancelButton, { marginRight: 8 }]} onPress={() => {
                        Alert.alert('Confirm Undo Changes', 'Revert the last changes to this product?', [
                            { text: 'Cancel', style: 'cancel' },
                            { text: 'Undo Changes', onPress: () => handleUndoEdit && handleUndoEdit(product.id) }
                        ]);
                    }}>
                        <Text style={styles.cancelButtonText}>Undo Changes</Text>
                    </TouchableOpacity>
                ) : null}

                <TouchableOpacity style={styles.cancelButton} onPress={handleCancel}>
                    <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.saveButton} onPress={handleFormSave}>
                    <Ionicons name="save-outline" size={20} color="#FFF" style={{ marginRight: 5 }} />
                    <Text style={styles.saveButtonText}>{isEdit ? 'Update Product' : 'Add Product'}</Text>
                </TouchableOpacity>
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
        const query = searchQuery.toLowerCase().trim();
        return products.filter(p => {
            const nameMatch = p.name.toLowerCase().includes(query);
            const skuMatch = p.sku.toLowerCase().includes(query);
            return nameMatch || skuMatch;
        });
    }, [products, searchQuery]);
    
    return (
        <View style={{ marginBottom: 20 }}>
            <Text style={styles.label}>Select Product</Text>
            <TextInput
                style={styles.inputForm}
                placeholder="Search by Name or SKU..."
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
                        <Text style={styles.productSelectSku}>{p.sku} |
                            Current Qty: {p.quantity}
                        </Text>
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
        isDbReady: false, // NEW: Check for DB initialization
        isSyncing: false, // NEW: Prevent multiple syncs
    screen: 'login', // 'login', 'inventorySummary', 'inventoryList', 'add', 'edit'
        products: [],
        currentUser: null,
        selectedProduct: null,
    });

    // Receipt modal state (for UC07 - Receive Stock overview)
    const [receiptModal, setReceiptModal] = useState({ visible: false, product: null, transactions: [] });
    const [receiptQty, setReceiptQty] = useState('');
    const [receiptNotes, setReceiptNotes] = useState('');
    // Forgot password modal state
    const [forgotModal, setForgotModal] = useState({ visible: false, username: '', question: '', inputAnswer: '', newPassword: '' });
  
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const slideAnim = useRef(new Animated.Value(0)).current;
    
    // --- Data Loading and Initialization ---
    const loadData = useCallback(async () => {
        const db = dbRef.current; // Access the DB connection via ref
        if (state.isDbReady && db) {
            const products = await loadProductsFromDb(db);
            setState(prev => ({ 
                ...prev, 
                products,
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

            // 3. Set up network listener for automatic sync
            const unsubscribe = NetInfo.addEventListener(netState => {
                // Check if internet is connected/reachable AND not already syncing
                if (netState.isConnected && netState.isInternetReachable && !state.isSyncing) {
                    console.log("Internet restored, attempting automatic sync.");
                    // Directly call the sync handler
                    handleSync(); 
                }
            });

            return () => unsubscribe(); // Cleanup the listener
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [state.isDbReady, loadData]); 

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

    // Debug helper: export DB file to documentDirectory and show path
    const handleExportDb = async () => {
        try {
            // Make sure DB is persisted to disk first
            if (dbRef.current) {
                await ensureDbPersisted(dbRef.current);
            }
            
            const uri = await exportDatabase();
            console.log('Database exported to:', uri);
            Alert.alert('DB Exported', `Check console for adb commands.\n\nMake sure you've added data first!`);
        } catch (error) {
            console.error('Export DB failed:', error);
            Alert.alert('Export Failed', error.message || String(error));
        }
    };

    // Share DB using native share dialog (uses expo-sharing)
    const handleShareDb = async () => {
        try {
            const uri = await exportDatabase();
            console.log('Database exported to (sharing):', uri);

            // expo-sharing expects a file:// or absolute path
            // If the URI begins with documentDirectory (no file://) it's still accepted.
            const shareUri = uri.startsWith('file://') ? uri : uri;

            // Use React Native Share API
            await Share.share({
                url: shareUri,
                title: 'Exported Database',
            });
        } catch (error) {
            console.error('Share DB failed:', error);
            Alert.alert('Share Failed', error.message || String(error));
        }
    };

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

    const setScreen = (newScreen, product = null) => { 
        setState(prev => ({ ...prev, screen: newScreen, selectedProduct: product })); 
        // Only close menu if we are authenticated and it's currently open 
        if (state.isLoggedIn && isMenuOpen) { 
            toggleMenu(true); 
        } 
    };

    // --- Sync Handler (NEW) ---
    const handleSync = useCallback(async () => {
        const db = dbRef.current;
        if (!db) return;

        setState(prev => {
            if (!prev.isDbReady || prev.isSyncing) return prev;
            return { ...prev, isSyncing: true };
        });

        if (!state.isDbReady || state.isSyncing) return;
        
        // Pass the DB connection object to the sync function
        await syncData(db, (success) => {
            if (success) {
                // Reload UI data after sync completes
                loadData();
                Alert.alert('Sync Complete', 'Local and remote data are now synchronized.');
            }
            // Use functional update to ensure isSyncing is set to false correctly
            setState(prev => ({ ...prev, isSyncing: false }));
        });
    }, [state.isDbReady, state.isSyncing, loadData]);
    
    // --- Auth Logic (from DRAFT 1) ---
    const handleLogin = async (username, password) => {
        const db = dbRef.current;
        try {
            if (db) {
                const row = await db.getFirstAsync(`SELECT username, password, role FROM users WHERE username = ?;`, [username]);
                if (row) {
                    if (row.password === password) {
                        const user = { username: row.username, role: row.role };
                        setState(prev => ({ ...prev, isLoggedIn: true, currentUser: user, screen: 'inventorySummary' }));
                        if (state.isDbReady) handleSync();
                        return;
                    } else {
                        Alert.alert('Login Failed', 'Invalid Credentials.');
                        return;
                    }
                }
            }

            // Fallback to mock users if DB not available or user not found
            const user = MOCK_USERS.find(u => u.username === username && u.password === password);
            if (user) {
                setState(prev => ({ ...prev, isLoggedIn: true, currentUser: user, screen: 'inventorySummary' }));
                if (state.isDbReady) handleSync();
            } else {
                Alert.alert('Login Failed', 'Invalid Credentials. (Try admin/password123 or staff/staffpass)');
            }
        } catch (e) {
            console.error('Login error:', e);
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
                    screen: 'login' 
                })) } 
            ] 
        ); 
    };

    // --- CRUD Operations (NOW ASYNCHRONOUS DB OPERATIONS) ---

    const handleAddProduct = useCallback(async (data) => {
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
                last_transaction_note: 'New Product Added',
                updated_at: timestamp,
                is_synced: 0, // Mark as unsynced
                is_deleted: 0,
            };

            await db.runAsync(
                `INSERT INTO products (id, name, price, quantity, last_transaction_note, updated_at, is_synced, is_deleted) 
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
                [
                    productToInsert.id, productToInsert.name, productToInsert.price, 
                    productToInsert.quantity, productToInsert.last_transaction_note, 
                    productToInsert.updated_at, productToInsert.is_synced, productToInsert.is_deleted
                ]
            );

            // Reload UI data to show the new product
            await loadData();

            Alert.alert(
                "Success", 
                `Product '${data.name}' added locally. It is pending sync.`, 
                [{ text: "OK", onPress: () => setScreen('inventoryList') }]
            );
        } catch (error) {
            console.error('Failed to add product to DB:', error);
            Alert.alert("Error", "Failed to add product. Please try again.");
        }
    }, [loadData]);


    const handleEditProduct = useCallback(async (editedData) => {
        const db = dbRef.current;
        if (!db) return;
        try {
            const timestamp = new Date().toISOString();
            const note = `Manual Edit (${new Date().toLocaleTimeString()})`;

            // Record previous data to allow undo of the edit (in-memory)
            try {
                const prevProduct = state.products.find(p => p.id === editedData.id);
                if (prevProduct) {
                    lastEditRef.current[editedData.id] = {
                        prevData: { name: prevProduct.name, price: prevProduct.price, quantity: prevProduct.quantity },
                        newData: { name: editedData.name, price: editedData.price, quantity: editedData.quantity },
                        note,
                        timestamp
                    };
                }
            } catch (e) {
                console.warn('Failed to record last edit for undo:', e);
            }

            await db.runAsync(
                `UPDATE products 
                 SET name = ?, price = ?, quantity = ?, last_transaction_note = ?, updated_at = ?, is_synced = 0 
                 WHERE id = ?;`,
                [
                    editedData.name, editedData.price, editedData.quantity, note, 
                    timestamp, editedData.id
                ]
            );

            // Reload UI data
            await loadData();
            
            Alert.alert("Success", `Product '${editedData.name}' updated locally. It is pending sync.`);
            setScreen('inventoryList');
        } catch (error) {
            console.error('Failed to update product in DB:', error);
            Alert.alert("Error", "Failed to update product. Please try again.");
        }
    }, [loadData]);


    const handleDeleteProduct = useCallback(async (productId, productName) => {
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

            // Reload UI data (will filter out is_deleted=1 records)
            await loadData();
            
            Alert.alert("Deleted", `Product '${productName}' has been marked for deletion. It will be removed from the server during sync.`);
            setScreen('inventoryList');
        } catch (error) {
            console.error('Failed to delete product in DB:', error);
            Alert.alert("Error", "Failed to delete product. Please try again.");
        }
    }, [loadData]);


    const handleStockTransaction = useCallback(async (productId, type, quantityNum, isCount, notes) => {
        const db = dbRef.current;
        if (!db) return;
        try {
            const product = state.products.find(p => p.id === productId);
            if (!product) throw new Error('Product not found for transaction.');
            
            let newQuantity;
            let quantityChange; 

            // --- Stock change logic (from DRAFT 1) --- 
            if (type === 'ADJUSTMENT_MANUAL') { 
                quantityChange = quantityNum; 
            } else if (type === 'SALE') { 
                quantityChange = -quantityNum; 
            } else { // RECEIPT or other
                quantityChange = quantityNum; 
            } 
            
            if (isCount) { // Stock Count SETS the quantity
                newQuantity = quantityNum;
                quantityChange = newQuantity - product.quantity; // Calculate change for log
            } else {
                newQuantity = product.quantity + quantityChange;
            }

            const typeMap = { 
                RECEIPT: 'Receipt', 
                SALE: 'Sale', 
                ADJUSTMENT_MANUAL: 'Manual Adj', 
                ADJUSTMENT_COUNT: 'Stock Count', 
            }; 

            const transactionNote = notes.trim() || 'No reason provided';
            const action = isCount 
                ? `Set to ${quantityNum}` 
                : (quantityChange >= 0 ? `+${quantityChange}` : `${quantityChange}`);
            
            const newLog = `${typeMap[type]} (${action}). Note: ${transactionNote}`; 
            // --- End Stock change logic ---

            const timestamp = new Date().toISOString();

            // Update DB record
            await db.runAsync(
                `UPDATE products 
                 SET quantity = ?, last_transaction_note = ?, updated_at = ?, is_synced = 0 
                 WHERE id = ?;`,
                [newQuantity, newLog, timestamp, productId]
            );

            // Record last stock change for undo capability (in-memory)
            try {
                lastStockChangeRef.current[productId] = {
                    prevQuantity: product.quantity,
                    newQuantity,
                    quantityChange,
                    note: newLog,
                    timestamp
                };
            } catch (e) {
                console.warn('Failed to record last stock change for undo:', e);
            }

            // Persist transaction to stock_transactions table for audit/undo
            try {
                const txId = uuid.v4();
                await db.runAsync(
                    `INSERT INTO stock_transactions (id, product_id, type, quantity_change, prev_quantity, new_quantity, note, timestamp, undone)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0);`,
                    [txId, productId, type, quantityChange, product.quantity, newQuantity, newLog, timestamp]
                );
            } catch (e) {
                console.warn('Failed to persist stock transaction:', e);
            }

            // Reload UI data
            await loadData();

            Alert.alert("Success", `Stock for product ID ${productId} updated locally via ${type}. It is pending sync.`);
            setScreen('inventoryList');
        } catch (error) {
            console.error('Failed to handle stock transaction in DB:', error);
            Alert.alert("Error", "Failed to execute stock transaction. Please try again.");
        }
    }, [state.products, loadData]);

    // Undo last stock change for a product (if available)
    const handleUndoStock = useCallback(async (productId) => {
        const db = dbRef.current;
        if (!db) return;
        const last = lastStockChangeRef.current[productId];
        if (!last) {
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

            // Mark the corresponding transaction as undone in the persistent audit table (if exists)
            try {
                await db.runAsync(
                    `UPDATE stock_transactions SET undone = 1 WHERE product_id = ? AND timestamp = ? AND undone = 0;`,
                    [productId, last.timestamp]
                );
            } catch (e) {
                // Non-fatal: table may not exist on older DBs
                console.warn('Failed to mark stock transaction as undone (table may be missing):', e?.message || e);
            }

            // Clear the last change record for this product
            delete lastStockChangeRef.current[productId];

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
        const lastEdit = lastEditRef.current[productId];
        if (!lastEdit) {
            Alert.alert('Nothing to undo', 'No recent edit found for this product.');
            return;
        }

        try {
            const { prevData } = lastEdit;
            const timestamp = new Date().toISOString();
            const undoNote = `Undo Edit: Restored previous values. Original note: ${lastEdit.note}`;

            await db.runAsync(
                `UPDATE products SET name = ?, price = ?, quantity = ?, last_transaction_note = ?, updated_at = ?, is_synced = 0 WHERE id = ?;`,
                [prevData.name, prevData.price, prevData.quantity, undoNote, timestamp, productId]
            );

            // Clear the record for this product
            delete lastEditRef.current[productId];

            await loadData();
            Alert.alert('Undo Successful', `Reverted last edit for product ID ${productId}.`);
        } catch (e) {
            console.error('Failed to undo product edit:', e);
            Alert.alert('Error', 'Failed to undo product edit.');
        }
    }, [loadData]);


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

        if (!state.isLoggedIn) { 
            return <LoginScreen handleLogin={handleLogin} openForgot={openForgotModal} />; 
        } 
        
        switch (state.screen) { 
            case 'inventorySummary': 
                return ( 
                    <InventorySummaryScreen products={state.products} setScreen={setScreen} handleSync={handleSync} isSyncing={state.isSyncing} /> 
                ); 
            case 'inventoryList': 
                return ( 
                    <InventoryListScreen 
                        products={state.products} 
                        setScreen={setScreen} 
                        onEdit={(product) => setScreen('edit', product)} 
                        onDelete={handleDeleteProduct} 
                    /> 
                ); 
            case 'add': 
                return ( 
                    <AddEditForm 
                        handleSave={handleAddProduct} 
                        handleCancel={() => setScreen('inventoryList')} 
                        product={null} 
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
                    /> 
                ); 
            
            default: 
                return <Text>Loading...</Text>; 
        } 
    };

    const headerTitle = useMemo(() => { 
        if (state.screen === 'inventorySummary') return 'Inventory Summary'; 
        if (state.screen === 'inventoryList') return 'Inventory List'; 
        if (state.screen === 'add') return 'Add Product'; 
        if (state.screen === 'edit') return 'Edit Product';
        return 'CIMS'; 
    }, [state.screen]);

    const headerIconName = useMemo(() => { 
        if (state.screen === 'inventorySummary') return 'stats-chart-outline'; 
        if (state.screen === 'inventoryList') return 'list-outline'; 
        if (state.screen === 'add') return 'add-circle-outline'; 
        if (state.screen === 'edit') return 'create-outline'; 
        return 'home-outline'; 
    }, [state.screen]);


    // --- Main Render Structure (from DRAFT 1) ---
    return (
        <View style={styles.fullScreen}>
            <RNStatusBar style="light" backgroundColor={DARK_BLUE} />

            {/* Main Header */}
            {state.isLoggedIn && (
                <View style={styles.header}>
                    <TouchableOpacity onPress={() => toggleMenu()} style={styles.menuButton}>
                        <Ionicons name="menu" size={30} color="#FFF" />
                    </TouchableOpacity>
                    <View style={styles.headerTitleGroup}>
                         <Ionicons name={headerIconName} size={20} color="#FFF" style={{ marginRight: 8 }} />
                        <Text style={styles.headerTitle}>{headerTitle}</Text>
                    </View>
                    <View style={styles.statusIndicator}>
                        <Ionicons 
                            name={state.isSyncing ? 'sync' : 'cloud-offline-outline'} 
                            size={20} 
                            color={state.isSyncing ? WARNING_ORANGE : '#FFF'} 
                            style={{ marginRight: 5 }}
                        />
                        <Text style={[styles.statusText, state.isSyncing && { color: WARNING_ORANGE }]}>
                            {state.isSyncing ? 'SYNCING...' : 'OFFLINE'}
                        </Text>
                    </View>
                    {/* Debug: Export DB button (visible when logged in) */}
                    <TouchableOpacity onPress={handleExportDb} style={[styles.menuButton, { marginLeft: 8 }]}> 
                        <Ionicons name="cloud-download-outline" size={22} color="#FFF" />
                    </TouchableOpacity>
                    {/* Debug: Share DB button */}
                    <TouchableOpacity onPress={handleShareDb} style={[styles.menuButton, { marginLeft: 8 }]}> 
                        <Ionicons name="share-social-outline" size={22} color="#FFF" />
                    </TouchableOpacity>
                </View>
            )}

            {/* Main Screen Content */}
            <View style={styles.contentContainer}>
                {renderScreen()}
            </View>
            {/* Receipt Overview Modal (used for UC07 Receive Stock) */}
            <Modal visible={receiptModal.visible} transparent animationType="slide" onRequestClose={closeReceiptOverview}>
                <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 20 }}>
                    <View style={{ backgroundColor: PURE_WHITE, borderRadius: 12, padding: 16, maxHeight: '85%' }}>
                        <Text style={[styles.formTitle, { marginBottom: 6 }]}>{receiptModal.product ? receiptModal.product.name : 'Receipt Overview'}</Text>
                        <Text style={styles.formSubtitle}>{receiptModal.product ? `SKU: ${receiptModal.product.sku} • Current Qty: ${receiptModal.product.quantity}` : ''}</Text>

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
                            <TouchableOpacity style={[styles.cancelButton, { marginRight: 8 }]} onPress={closeReceiptOverview}><Text style={styles.cancelButtonText}>Close</Text></TouchableOpacity>
                            <TouchableOpacity style={styles.saveButton} onPress={() => {
                                const q = parseInt(receiptQty || '0', 10);
                                if (isNaN(q) || q <= 0) { Alert.alert('Invalid Quantity', 'Enter a positive whole number.'); return; }
                                handleReceiveFromOverview(receiptModal.product.id, q, receiptNotes);
                                setReceiptQty(''); setReceiptNotes('');
                            }}>
                                <Text style={styles.saveButtonText}>Confirm Receive</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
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
                            <TouchableOpacity style={[styles.cancelButton, { marginRight: 8 }]} onPress={closeForgotModal}><Text style={styles.cancelButtonText}>Cancel</Text></TouchableOpacity>
                            <TouchableOpacity style={styles.saveButton} onPress={handleForgotReset}><Text style={styles.saveButtonText}>Reset Password</Text></TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Side Menu Backdrop */}
            {state.isLoggedIn && isMenuOpen && (
                <TouchableWithoutFeedback onPress={() => toggleMenu(true)}>
                    <Animated.View style={styles.menuBackdrop} />
                </TouchableWithoutFeedback>
            )}

            {/* Side Menu */}
            {state.isLoggedIn && (
                <Animated.View style={[styles.menuContainer, { transform: [{ translateX: menuTranslate }] }]}>
                    <ScrollView contentContainerStyle={styles.menuScrollContent}>
                        <View>
                            <View style={styles.menuHeader}>
                                <View style={styles.userIconContainer}>
                                    <Ionicons name="person-circle" size={50} color={PRIMARY_BLUE} />
                                </View>
                                <Text style={styles.menuUsername}>{state.currentUser?.username}</Text>
                                <Text style={styles.menuRole}>Role: {state.currentUser?.role}</Text>
                            </View>

                            <View style={styles.menuNav}>
                                {/* INVENTORY SUMMARY - New Menu Item */}
                                <TouchableOpacity 
                                    style={[styles.menuItem, state.screen === 'inventorySummary' && styles.menuItemActive]} 
                                    onPress={() => setScreen('inventorySummary')}
                                > 
                                    <Ionicons name="stats-chart-outline" size={24} color={state.screen === 'inventorySummary' ? 
                                        PRIMARY_BLUE : GRAY_500} /> 
                                    <Text style={[ 
                                        styles.menuItemText, 
                                        state.screen === 'inventorySummary' && styles.menuItemTextActive 
                                    ]} 
                                    > 
                                        Inventory Summary 
                                    </Text> 
                                </TouchableOpacity>
                                
                                {/* INVENTORY LIST - Existing menu item */}
                                <TouchableOpacity 
                                    style={[styles.menuItem, state.screen === 'inventoryList' && styles.menuItemActive]} 
                                    onPress={() => setScreen('inventoryList')} 
                                > 
                                    <Ionicons name="list-outline" size={24} color={state.screen === 'inventoryList' ? 
                                        PRIMARY_BLUE : GRAY_500} /> 
                                    <Text style={[ 
                                        styles.menuItemText, 
                                        state.screen === 'inventoryList' && styles.menuItemTextActive 
                                    ]} 
                                    > 
                                        Inventory List 
                                    </Text> 
                                </TouchableOpacity>

                                {/* ADD PRODUCT - Existing menu item */}
                                <TouchableOpacity 
                                    style={[styles.menuItem, state.screen === 'add' && styles.menuItemActive]} 
                                    onPress={() => setScreen('add')} 
                                > 
                                    <Ionicons name="add-circle-outline" size={24} color={state.screen === 'add' ? 
                                        PRIMARY_BLUE : GRAY_500} /> 
                                    <Text style={[ 
                                        styles.menuItemText, 
                                        state.screen === 'add' && styles.menuItemTextActive 
                                    ]} 
                                    > 
                                        Add Product 
                                    </Text> 
                                </TouchableOpacity>

                                {/* Stock operations are available inline on the Edit Product screen (no separate menu entry) */}

                                {/* SYNC DATA - Now functional */}
                                <TouchableOpacity 
                                    style={[styles.menuItem, { opacity: state.isSyncing ? 0.6 : 1 }]} 
                                    onPress={handleSync}
                                    disabled={state.isSyncing}
                                > 
                                    <Ionicons name="cloud-upload-outline" size={24} color={state.isSyncing ? WARNING_ORANGE : PRIMARY_BLUE} /> 
                                    <Text style={[styles.menuItemText, state.isSyncing && { color: WARNING_ORANGE, fontWeight: '800' }]}>
                                        {state.isSyncing ? 'Synchronizing...' : 'Sync Data'}
                                    </Text> 
                                </TouchableOpacity>
                            </View>
                        </View>
                        
                        {/* Logout Button: High-contrast red for clarity */}
                        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
                            <Ionicons name="log-out-outline" size={24} color="#FFF" style={{ marginRight: 10 }} />
                            <Text style={styles.logoutButtonText}>Log Out</Text>
                        </TouchableOpacity>
                    </ScrollView>
                </Animated.View>
            )}

            <StatusBar style="light" />
        </View>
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
        // Ensures content doesn't go under the header on iOS
        paddingTop: Platform.OS === 'android' ? 0 : 0, 
    },
    // --- Header ---
    header: {
        paddingTop: RNStatusBar.currentHeight + 12 || 40,
        paddingBottom: 14,
        paddingHorizontal: 15,
        backgroundColor: PRIMARY_BLUE,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        ...Platform.select({
            ios: {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.2,
                shadowRadius: 8,
            },
            android: {
                elevation: 8,
            },
        }),
    },
    menuButton: {
        padding: 8,
        borderRadius: 8,
        marginLeft: 4,
    },
    headerTitleGroup: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
        marginLeft: 12,
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: PURE_WHITE,
        letterSpacing: 0.3,
    },
    statusIndicator: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255, 255, 255, 0.2)',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 20,
        marginHorizontal: 8,
    },
    statusText: {
        fontSize: 11,
        fontWeight: '600',
        color: PURE_WHITE,
        letterSpacing: 0.5,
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
        backgroundColor: '#FFFFFF',
        zIndex: 20,
        shadowColor: PRIMARY_BLUE,
        shadowOffset: { width: 4, height: 0 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 8,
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
    menuItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 14,
        paddingHorizontal: 14,
        borderRadius: 12,
        marginBottom: 8,
        backgroundColor: PURE_WHITE,
        borderWidth: 1.5,
        borderColor: GRAY_200,
    },
    menuItemActive: {
        backgroundColor: '#EBF4FF',
        borderColor: PRIMARY_BLUE,
        borderLeftWidth: 5,
        paddingLeft: 9, 
    },
    menuItemText: {
        fontSize: 15,
        marginLeft: 12,
        color: GRAY_500,
        fontWeight: '700',
    },
    menuItemTextActive: {
        color: PRIMARY_BLUE,
        fontWeight: '800',
    },
    logoutButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: ERROR_RED,
        borderWidth: 0,
        padding: 16,
        margin: 16,
        borderRadius: 12,
        ...Platform.select({
            ios: {
                shadowColor: ERROR_RED,
                shadowOffset: { width: 0, height: 6 },
                shadowOpacity: 0.32,
                shadowRadius: 10,
            },
            android: {
                elevation: 8,
            },
        }),
    },
    logoutButtonText: {
        color: PURE_WHITE,
        fontSize: 15,
        fontWeight: '700',
    },
    // --- Login Screen ---
    loginContainer: {
        width: '88%',
        padding: 32,
        backgroundColor: PURE_WHITE,
        borderRadius: 24,
        ...Platform.select({
            ios: {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 10 },
                shadowOpacity: 0.15,
                shadowRadius: 20,
            },
            android: {
                elevation: 16,
            },
        }),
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
        backgroundColor: LIGHT_BLUE,
        borderRadius: 14,
        marginBottom: 16,
        paddingHorizontal: 16,
        borderWidth: 2,
        borderColor: '#BFDBFE',
    },
    inputIcon: {
        marginRight: 14,
    },
    input: {
        flex: 1,
        height: 54,
        fontSize: 16,
        color: DARK_BLUE,
        fontWeight: '600',
    },
    togglePassword: {
        padding: 8,
    },
    loginButton: {
        backgroundColor: PRIMARY_BLUE,
        padding: 16,
        borderRadius: 14,
        alignItems: 'center',
        marginBottom: 14,
        ...Platform.select({
            ios: {
                shadowColor: PRIMARY_BLUE,
                shadowOffset: { width: 0, height: 6 },
                shadowOpacity: 0.38,
                shadowRadius: 12,
            },
            android: {
                elevation: 8,
            },
        }),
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
        paddingHorizontal: 20,
        paddingVertical: 16,
        backgroundColor: '#FFF',
        borderBottomWidth: 1,
        borderBottomColor: GRAY_200,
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
        paddingHorizontal: 20,
        paddingVertical: 18,
        backgroundColor: PURE_WHITE,
        borderBottomWidth: 1,
        borderBottomColor: GRAY_100,
    },
    listTitle: {
        fontSize: 22,
        fontWeight: '800',
        color: DARK_BLUE,
        letterSpacing: -0.3,
    },
    // --- Inventory Summary Screen Specific Styles ---
    statCardsContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: 8,
        gap: 10,
    },
    statCard: {
        width: '32%',
        backgroundColor: '#F5F9FF',
        padding: 14,
        borderRadius: 14,
        alignItems: 'center',
        shadowColor: PRIMARY_BLUE,
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 4, 
        borderWidth: 1.5,
        borderColor: 'rgba(2,62,138,0.12)',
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
    summaryActionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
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
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 16,
        gap: 8,
    },
    searchInputContainer: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: LIGHT_OFF_WHITE,
        borderRadius: 12,
        borderWidth: 1.5,
        borderColor: GRAY_300,
        height: 50,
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
        paddingVertical: 12,
        paddingHorizontal: 18,
        borderRadius: 12,
        height: 50,
        minWidth: 52,
        alignSelf: 'center',
        shadowColor: PRIMARY_BLUE,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.28,
        shadowRadius: 10,
        elevation: 5,
    },
    searchButtonText: {
        color: PURE_WHITE,
        fontSize: 14,
        fontWeight: '700',
        letterSpacing: 0.3,
    },
    searchInput: {
        flex: 1,
        fontSize: 16,
        fontWeight: '500',
        color: '#000000',
        height: '100%',
        paddingHorizontal: 12,
        backgroundColor: 'transparent',
    },
    clearButton: {
        padding: 12,
        marginLeft: 6,
        justifyContent: 'center',
        alignItems: 'center',
    },
    filterChipsContainer: {
        flexDirection: 'row',
        marginBottom: 12,
        gap: 8,
    },
    chip: {
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 10,
        backgroundColor: GRAY_200,
        borderWidth: 1.5,
        borderColor: GRAY_300,
    },
    chipActive: {
        backgroundColor: PRIMARY_BLUE,
        borderColor: DARK_BLUE,
    },
    chipText: {
        color: GRAY_500,
        fontWeight: '700',
        fontSize: 13,
    },
    chipTextActive: { 
        color: PURE_WHITE,
    },
    listContentContainer: {
        padding: 16,
        paddingBottom: 100,
    },
    noResultsContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingVertical: 60,
        marginTop: 50,
        backgroundColor: LIGHT_OFF_WHITE,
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
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingVertical: 50,
        marginTop: 50,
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
        borderRadius: 16,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: GRAY_200,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.12,
        shadowRadius: 10,
        elevation: 5,
        overflow: 'hidden',
    },
    productCardLowStockBorder: {
        borderColor: ERROR_RED,
        borderWidth: 2,
    },
    cardContent: {
        padding: 14,
    },
    productHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 12,
    },
    productName: {
        fontSize: 17,
        fontWeight: '700',
        color: DARK_BLUE,
        marginBottom: 4,
        flex: 1,
    },
    productSku: {
        fontSize: 11,
        color: GRAY_500,
        fontWeight: '500',
    },
    productPrice: {
        fontSize: 24,
        fontWeight: '800',
        color: ACCENT_GREEN,
    },
    productDetailsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-start',
        marginTop: 10,
        marginBottom: 12,
        gap: 8,
    },
    quantityPill: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#F0F4FF',
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 8,
        borderWidth: 1.5,
        borderColor: PRIMARY_BLUE,
    },
    quantityPillLow: {
        backgroundColor: '#FEF2F2',
        borderColor: ERROR_RED,
    },
    quantityText: {
        fontSize: 13,
        fontWeight: '700',
        color: PRIMARY_BLUE,
        marginLeft: 6,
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
        marginLeft: 5,
    },
    cardActions: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        alignItems: 'center',
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderTopWidth: 1,
        borderTopColor: GRAY_100,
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
        paddingVertical: 14,
        paddingHorizontal: 22,
        borderRadius: 32,
        shadowColor: PRIMARY_BLUE,
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.35,
        shadowRadius: 14,
        elevation: 12,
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
    formTitle: {
        fontSize: 26,
        fontWeight: '800',
        color: DARK_BLUE,
        marginBottom: 6,
    },
    formSubtitle: {
        fontSize: 15,
        color: GRAY_500,
        marginBottom: 24,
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
        borderWidth: 1.5,
        borderColor: GRAY_300,
        backgroundColor: LIGHT_OFF_WHITE,
        padding: 14,
        borderRadius: 12,
        fontSize: 16,
        color: '#000',
        height: 50,
        fontWeight: '500',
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
        padding: 14,
        borderRadius: 12,
        marginTop: 32,
        marginBottom: 20,
        shadowColor: ERROR_RED,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 8,
        elevation: 4,
    },
    deleteButtonText: {
        color: PURE_WHITE,
        fontSize: 16,
        fontWeight: '700',
    },
    formActions: {
        flexDirection: 'row',
        borderTopWidth: 1,
        borderTopColor: GRAY_100,
        padding: 16,
        backgroundColor: PURE_WHITE,
        gap: 12,
    },
    cancelButton: {
        flex: 1,
        padding: 16,
        borderRadius: 12,
        alignItems: 'center',
        backgroundColor: GRAY_200,
        borderWidth: 1.5,
        borderColor: GRAY_300,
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
        backgroundColor: ACCENT_GREEN,
        padding: 16,
        borderRadius: 12,
        shadowColor: ACCENT_GREEN,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.28,
        shadowRadius: 8,
        elevation: 5,
    },
    saveButtonText: {
        color: PURE_WHITE,
        fontSize: 15,
        fontWeight: '700',
    },
    // --- Stock Operation Specific Styles (from DRAFT 1) ---
    productSelectRow: {
        padding: 14,
        borderBottomWidth: 1,
        borderBottomColor: GRAY_100,
        backgroundColor: PURE_WHITE,
    },
    productSelectRowActive: {
        backgroundColor: '#F5F9FF',
        borderLeftWidth: 4,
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