import React from 'react';
import { View, Text } from 'react-native';
import ReusableButton from './ReusableButton';
import theme from './theme';
import { Ionicons } from '@expo/vector-icons';

const Header = ({ title = 'CIMS', subtitle, iconName = 'home-outline', onBack, onToggleMenu, rightActions = [], isSyncing }) => {
  return (
    <View style={{ 
      backgroundColor: theme.COLORS.surface, 
      paddingHorizontal: theme.SPACING.lg, 
      paddingVertical: theme.SPACING.md, 
      flexDirection: 'row', 
      alignItems: 'center', 
      justifyContent: 'space-between',
      borderBottomWidth: 1,
      borderBottomColor: theme.COLORS.subtle,
    }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
        {onBack ? (
          <ReusableButton type="small" style={{ marginRight: theme.SPACING.md }} onPress={onBack} accessibilityLabel="Back" accessibilityHint="Go back to previous screen">
            <Ionicons name="chevron-back" size={24} color={theme.COLORS.primary} />
          </ReusableButton>
        ) : (
          <ReusableButton type="small" style={{ marginRight: theme.SPACING.md }} onPress={onToggleMenu} accessibilityLabel="Open menu" accessibilityHint="Open navigation menu">
            <Ionicons name="menu" size={24} color={theme.COLORS.primary} />
          </ReusableButton>
        )}

        <Ionicons name={iconName} size={22} color={theme.COLORS.primary} style={{ marginRight: theme.SPACING.md }} />
        <View>
          <Text style={{ color: theme.COLORS.text, fontSize: theme.TYPE.h3, fontWeight: '800' }}>{title}</Text>
          {subtitle ? <Text style={{ color: theme.COLORS.muted, fontSize: theme.TYPE.small, marginTop: 2 }}>{subtitle}</Text> : null}
        </View>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {isSyncing ? (
          <View style={{ marginRight: theme.SPACING.md, paddingHorizontal: theme.SPACING.md, paddingVertical: theme.SPACING.sm, backgroundColor: theme.COLORS.warning, borderRadius: theme.RADIUS.sm }}>
            <Text style={{ color: '#FFF', fontWeight: '700', fontSize: theme.TYPE.small }}>SYNCING</Text>
          </View>
        ) : null}

        {rightActions && rightActions.map((a, idx) => (
          <ReusableButton key={idx} type="small" style={{ marginLeft: theme.SPACING.md }} onPress={a?.onPress} accessibilityLabel={a?.label} accessibilityHint={a?.hint}>
            {a?.icon}
          </ReusableButton>
        ))}
      </View>
    </View>
  );
};

export default Header;
