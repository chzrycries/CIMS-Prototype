import React, { useRef } from 'react';
import { Animated, TouchableOpacity, View, Text } from 'react-native';
import theme from './theme';

const ReusableButton = ({ type = 'primary', onPress, children, style, icon, accessibilityLabel, accessibilityHint, disabled, ...rest }) => {
  const scale = useRef(new Animated.Value(1)).current;
  const handlePressIn = () => Animated.spring(scale, { toValue: 0.96, useNativeDriver: true, speed: 50 }).start();
  const handlePressOut = () => Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 50 }).start();

  const styleMap = {
    primary: { 
      backgroundColor: theme.COLORS.primary, 
      paddingVertical: 12, 
      paddingHorizontal: 16, 
      borderRadius: theme.RADIUS.md, 
      flexDirection: 'row', 
      alignItems: 'center', 
      justifyContent: 'center',
      borderWidth: 0,
    },
    secondary: { 
      backgroundColor: theme.COLORS.surface, 
      paddingVertical: 12, 
      paddingHorizontal: 16, 
      borderRadius: theme.RADIUS.md, 
      borderWidth: 1.5, 
      borderColor: theme.COLORS.muted, 
      flexDirection: 'row', 
      alignItems: 'center', 
      justifyContent: 'center' 
    },
    danger: { 
      backgroundColor: theme.COLORS.danger, 
      paddingVertical: 12, 
      paddingHorizontal: 16, 
      borderRadius: theme.RADIUS.md, 
      flexDirection: 'row', 
      alignItems: 'center', 
      justifyContent: 'center' 
    },
    success: {
      backgroundColor: theme.COLORS.accent,
      paddingVertical: 12,
      paddingHorizontal: 16,
      borderRadius: theme.RADIUS.md,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center'
    },
    small: { 
      backgroundColor: 'transparent', 
      padding: 8, 
      borderRadius: theme.RADIUS.sm, 
      flexDirection: 'row', 
      alignItems: 'center', 
      justifyContent: 'center' 
    },
  };

  const textMap = {
    primary: { color: '#FFF', fontWeight: '700' },
    secondary: { color: theme.COLORS.text, fontWeight: '700' },
    danger: { color: '#FFF', fontWeight: '700' },
    success: { color: '#FFF', fontWeight: '700' },
    small: { color: theme.COLORS.muted },
  };

  return (
    <Animated.View style={{ transform: [{ scale }], opacity: disabled ? 0.5 : 1 }}>
      <TouchableOpacity
        accessible
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        activeOpacity={0.8}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        onPress={disabled ? undefined : (e) => onPress && onPress(e)}
        style={[styleMap[type] || styleMap.primary, style]}
        disabled={disabled}
        {...rest}
      >
        {icon ? <View style={{ marginRight: 8 }}>{icon}</View> : null}
        {typeof children === 'string' ? <Text style={textMap[type] || textMap.primary}>{children}</Text> : children}
      </TouchableOpacity>
    </Animated.View>
  );
};

export default ReusableButton;
