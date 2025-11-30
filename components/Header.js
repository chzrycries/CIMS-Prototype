import React from 'react';
import { View, Text } from 'react-native';
import ReusableButton from './ReusableButton';
import theme from './theme';
import { Ionicons } from '@expo/vector-icons';

const Header = ({ title = 'CIMS', subtitle, iconName = 'home-outline', onBack, onToggleMenu, rightActions = [], isSyncing }) => {
  return (
    <View style={{ backgroundColor: theme.COLORS.primary, paddingHorizontal: theme.SPACING.lg, paddingVertical: theme.SPACING.sm, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {onBack ? (
          <ReusableButton type="small" style={{ marginRight: 12 }} onPress={onBack} accessibilityLabel="Back" accessibilityHint="Go back">
            <Ionicons name="chevron-back" size={22} color="#FFF" />
          </ReusableButton>
        ) : (
          <ReusableButton type="small" style={{ marginRight: 12 }} onPress={onToggleMenu} accessibilityLabel="Open menu" accessibilityHint="Open side menu">
            <Ionicons name="menu" size={24} color="#FFF" />
          </ReusableButton>
        )}

        <Ionicons name={iconName} size={20} color="#FFF" style={{ marginRight: 8 }} />
        <View>
          <Text style={{ color: '#FFF', fontSize: theme.TYPE.h3, fontWeight: '700' }}>{title}</Text>
          {subtitle ? <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: theme.TYPE.small }}>{subtitle}</Text> : null}
        </View>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {isSyncing ? (
          <View style={{ marginRight: 12, paddingHorizontal: 8, paddingVertical: 6, backgroundColor: theme.COLORS.warning, borderRadius: theme.RADIUS.sm }}>
            <Text style={{ color: '#FFF', fontWeight: '700' }}>SYNCING</Text>
          </View>
        ) : null}

        {rightActions && rightActions.map((a, idx) => (
          <ReusableButton key={idx} type="small" style={{ marginLeft: 8 }} onPress={a.onPress} accessibilityLabel={a.label} accessibilityHint={a.hint}>
            {a.icon}
          </ReusableButton>
        ))}
      </View>
    </View>
  );
};

export default Header;
