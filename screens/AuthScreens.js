import React, { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Text, TextInput, TouchableOpacity, View, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import styles from '../styles/appStyles';

const LoginScreen = ({ handleLogin, openForgot, isLoggingIn }) => {
    const [username, setUsername] = useState('admin');
    const [password, setPassword] = useState('password123');
    const [showPassword, setShowPassword] = useState(false);

    return (
        <KeyboardAvoidingView
            style={styles.fullScreenCenter}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
            <View style={styles.loginContainer}>
                <Ionicons name="lock-closed" size={48} color="#1A73E8" style={{ marginBottom: 20 }} />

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
                        editable={!isLoggingIn}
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
                        editable={!isLoggingIn}
                    />

                    <TouchableOpacity
                        style={styles.togglePassword}
                        onPress={() => setShowPassword(!showPassword)}
                    >
                        <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={24} color="#666" />
                    </TouchableOpacity>
                </View>

                <TouchableOpacity
                    style={[styles.loginButton, isLoggingIn ? styles.loginButtonDisabled : null]}
                    onPress={() => !isLoggingIn && handleLogin(username, password)}
                    disabled={isLoggingIn}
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

                <TouchableOpacity onPress={() => openForgot && openForgot(username)} disabled={isLoggingIn}>
                    <Text style={styles.forgotPassword}>Forgot Password?</Text>
                </TouchableOpacity>
            </View>
        </KeyboardAvoidingView>
    );
};

export { LoginScreen };
