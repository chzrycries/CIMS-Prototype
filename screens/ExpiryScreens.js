import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView as SafeAreaContextView } from 'react-native-safe-area-context';
import styles from '../styles/appStyles';
import ExpiryItemCard from '../components/ExpiryItemCard';
import { computeDaysLeft, severityFor } from '../utils/expiry';
import {
    ACCENT_GREEN,
    DARK_BLUE,
    GRAY_200,
    GRAY_300,
    GRAY_400,
    GRAY_500,
    GRAY_600,
    LIGHT_BLUE,
    LIGHT_OFF_WHITE,
    PRIMARY_BLUE,
    PURE_WHITE,
    WARNING_LIGHT,
    WARNING_ORANGE,
    ERROR_LIGHT,
    ERROR_RED
} from '../components/theme';

const AboutToExpireScreen = ({ db, onUpdatedExpiration, setScreen }) => {
    const [rows, setRows] = useState([]);
    const [lookaheadDays, setLookaheadDays] = useState(30);
    const [refreshToken, setRefreshToken] = useState(0);

    useEffect(() => {
        let mounted = true;
        (async () => {
            if (!db) return;
            try {
                const now = new Date();
                const cutoffDate = new Date(now.setDate(now.getDate() + Number(lookaheadDays)));
                const cutoffIso = cutoffDate.toISOString();

                const items = await db.getAllAsync(
                    `SELECT id, name, quantity, sku, expiration_date, price FROM products WHERE expiration_date IS NOT NULL AND expiration_date <> '' AND expiration_date <= ? ORDER BY expiration_date ASC;`,
                    [cutoffIso]
                );

                const enriched = (items || []).map(it => {
                    const daysLeft = computeDaysLeft(it.expiration_date);
                    const sev = severityFor(daysLeft);
                    return { ...it, daysLeft, severity: sev };
                });

                if (mounted) setRows(enriched);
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

    return (
        <SafeAreaContextView style={[styles.fullScreen, { backgroundColor: LIGHT_OFF_WHITE }]}>
            <View style={[styles.dashboardHeader, { backgroundColor: PURE_WHITE, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: GRAY_200 }]}> 
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                    <View style={{ width: 52, height: 52, borderRadius: 14, backgroundColor: WARNING_LIGHT, alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name="hourglass-outline" size={28} color={WARNING_ORANGE} />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text style={[styles.headerMainTitle, { color: DARK_BLUE }]}>About to Expire</Text>
                        <Text style={[styles.headerSubTitle, { color: GRAY_500 }]}>Next {lookaheadDays} days • {rows.length} items</Text>
                    </View>
                </View>
            </View>

            <ScrollView contentContainerStyle={{ paddingTop: 16, paddingHorizontal: 16, paddingBottom: 20 }} style={{ flex: 1 }}>
                <View style={{ marginBottom: 16 }}>
                    <Text style={[styles.label, { marginBottom: 10 }]}>Time frame</Text>
                    <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                        {quickOptions.map(opt => (
                            <TouchableOpacity
                                key={opt}
                                onPress={() => setLookaheadDays(opt)}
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
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            >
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
                            <ExpiryItemCard
                                key={r.id}
                                item={r}
                                onPress={() => setScreen && setScreen('edit', r)}
                                actions={[
                                    {
                                        key: 'edit',
                                        label: 'Edit',
                                        icon: 'create-outline',
                                        iconColor: PRIMARY_BLUE,
                                        textColor: PRIMARY_BLUE,
                                        onPress: () => setScreen && setScreen('edit', r),
                                        style: { backgroundColor: LIGHT_BLUE, borderWidth: 1.5, borderColor: PRIMARY_BLUE }
                                    },
                                    {
                                        key: 'extend',
                                        label: 'Extend',
                                        icon: 'add-circle-outline',
                                        iconColor: WARNING_ORANGE,
                                        textColor: WARNING_ORANGE,
                                        onPress: () => {
                                            const d = new Date();
                                            d.setDate(d.getDate() + 30);
                                            updateExpiration(r.id, d.toISOString());
                                        },
                                        style: { backgroundColor: WARNING_LIGHT, borderWidth: 1.5, borderColor: WARNING_ORANGE }
                                    }
                                ]}
                            />
                        ))}
                    </View>
                )}
            </ScrollView>
        </SafeAreaContextView>
    );
};

const ExpiringItemsScreen = ({ db, onUpdatedExpiration, setScreen }) => {
    const [rows, setRows] = useState([]);
    const [lookaheadDays, setLookaheadDays] = useState(120);
    const [refreshToken, setRefreshToken] = useState(0);

    useEffect(() => {
        let mounted = true;
        (async () => {
            if (!db) return;
            try {
                const now = new Date();
                const cutoffDate = new Date(now.setDate(now.getDate() + Number(lookaheadDays)));
                const cutoffIso = cutoffDate.toISOString();

                const items = await db.getAllAsync(
                    `SELECT id, name, quantity, sku, expiration_date, price FROM products WHERE expiration_date IS NOT NULL AND expiration_date <> '' AND expiration_date <= ? ORDER BY expiration_date ASC;`,
                    [cutoffIso]
                );

                const enriched = (items || []).map(it => {
                    const daysLeft = computeDaysLeft(it.expiration_date);
                    const sev = severityFor(daysLeft);
                    return { ...it, daysLeft, severity: sev };
                });

                if (mounted) setRows(enriched);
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
                <View style={{ marginBottom: 16 }}>
                    <Text style={[styles.label, { marginBottom: 10 }]}>Time frame</Text>
                    <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                        {quickOptions.map(opt => (
                            <TouchableOpacity
                                key={opt}
                                onPress={() => setLookaheadDays(opt)}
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
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            >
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
                            <ExpiryItemCard
                                key={r.id}
                                item={r}
                                onPress={() => setScreen && setScreen('edit', r)}
                                actions={[
                                    {
                                        key: 'expire',
                                        label: 'Expire',
                                        icon: 'alert-circle',
                                        iconColor: ERROR_RED,
                                        textColor: ERROR_RED,
                                        onPress: () => {
                                            const d = new Date();
                                            d.setDate(d.getDate() - 1);
                                            updateExpiration(r.id, d.toISOString());
                                        },
                                        style: { backgroundColor: ERROR_LIGHT, borderWidth: 1.5, borderColor: ERROR_RED }
                                    },
                                    {
                                        key: 'plus7',
                                        label: '+7d',
                                        icon: 'time-outline',
                                        iconColor: WARNING_ORANGE,
                                        textColor: WARNING_ORANGE,
                                        onPress: () => {
                                            const d = new Date();
                                            d.setDate(d.getDate() + 7);
                                            updateExpiration(r.id, d.toISOString());
                                        },
                                        style: { backgroundColor: WARNING_LIGHT, borderWidth: 1.5, borderColor: WARNING_ORANGE }
                                    },
                                    {
                                        key: 'clear',
                                        label: 'Clear',
                                        icon: 'close-circle-outline',
                                        iconColor: GRAY_500,
                                        textColor: GRAY_500,
                                        onPress: () => updateExpiration(r.id, null),
                                        style: { backgroundColor: GRAY_100, borderWidth: 1.5, borderColor: GRAY_300 }
                                    }
                                ]}
                            />
                        ))}
                    </View>
                )}
            </ScrollView>
        </SafeAreaContextView>
    );
};

export { AboutToExpireScreen, ExpiringItemsScreen };
