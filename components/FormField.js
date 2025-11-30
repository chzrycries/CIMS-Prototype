import React from 'react';
import { View, Text, TextInput } from 'react-native';
import theme from './theme';

const FormField = ({ label, helper, value, onChangeText, placeholder, secureTextEntry, keyboardType, multiline, style, inputRef, onFocus, onBlur, ...props }) => (
  <View style={{ marginBottom: 12 }}>
    {label ? <Text style={{ marginBottom: 6, fontWeight: '700', color: theme.COLORS.muted }}>{label}</Text> : null}
    <TextInput
      ref={inputRef}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      secureTextEntry={secureTextEntry}
      keyboardType={keyboardType}
      multiline={multiline}
      style={[{ backgroundColor: theme.COLORS.surface, padding: 12, borderRadius: theme.RADIUS.md, borderWidth: 1, borderColor: theme.COLORS.subtle, color: theme.COLORS.text }, style]}
      onFocus={onFocus}
      onBlur={onBlur}
      {...props}
    />
    {helper ? <Text style={{ marginTop: 6, color: theme.COLORS.muted }}>{helper}</Text> : null}
  </View>
);

export default FormField;
