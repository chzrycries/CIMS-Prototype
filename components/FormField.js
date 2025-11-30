import React from 'react';
import { View, Text, TextInput } from 'react-native';
import theme from './theme';

const FormField = ({ label, helper, value, onChangeText, placeholder, secureTextEntry, keyboardType, multiline, style, inputRef, onFocus, onBlur, error, ...props }) => (
  <View style={{ marginBottom: 16 }}>
    {label ? <Text style={{ marginBottom: 8, fontWeight: '700', color: theme.COLORS.text, fontSize: theme.TYPE.body }}>{label}</Text> : null}
    <TextInput
      ref={inputRef}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={theme.COLORS.muted}
      secureTextEntry={secureTextEntry}
      keyboardType={keyboardType}
      multiline={multiline}
      style={[
        { 
          backgroundColor: theme.COLORS.surface, 
          padding: 12, 
          borderRadius: theme.RADIUS.md, 
          borderWidth: 1.5, 
          borderColor: error ? theme.COLORS.danger : theme.COLORS.subtle, 
          color: theme.COLORS.text,
          fontSize: theme.TYPE.body,
          fontWeight: '500'
        }, 
        style
      ]}
      onFocus={onFocus}
      onBlur={onBlur}
      {...props}
    />
    {error ? <Text style={{ marginTop: 6, color: theme.COLORS.danger, fontSize: theme.TYPE.small, fontWeight: '700' }}>{error}</Text> : null}
    {helper ? <Text style={{ marginTop: 6, color: theme.COLORS.muted, fontSize: theme.TYPE.small }}>{helper}</Text> : null}
  </View>
);

export default FormField;
