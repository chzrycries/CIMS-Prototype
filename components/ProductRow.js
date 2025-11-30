import React from 'react';
import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import ReusableButton from './ReusableButton';
import theme from './theme';

const ProductRow = ({ product, onEdit, onDelete, onView, openTransactionHistory, getLastEdit, onUndoEdit }) => {
  const isLow = product.quantity <= 5;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderColor: theme.COLORS.subtle }}>
      <View style={{ flex: 1.2 }}>
        <Text style={{ fontWeight: '700', color: theme.COLORS.text }}>{product.sku}</Text>
      </View>
      <View style={{ flex: 3 }}>
        <Text style={{ fontWeight: '700', color: theme.COLORS.text }}>{product.name}</Text>
        {product.lastTransaction ? <Text style={{ color: theme.COLORS.muted, fontSize: theme.TYPE.small }}>{product.lastTransaction}</Text> : null}
      </View>
      <View style={{ flex: 1, alignItems: 'flex-end' }}>
        <Text style={{ fontWeight: '700', color: theme.COLORS.text }}>{product.price?.toFixed ? `₱${product.price.toFixed(2)}` : product.price}</Text>
      </View>
      <View style={{ width: 90, alignItems: 'center' }}>
        <Text style={{ color: isLow ? theme.COLORS.danger : theme.COLORS.muted, fontWeight: '700' }}>{product.quantity} pcs</Text>
      </View>
      <View style={{ width: 140, flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
        <ReusableButton type="small" onPress={(e) => { e.stopPropagation(); onEdit && onEdit(product); }} accessibilityLabel={`Edit ${product.name}`}>
          <Ionicons name="create-outline" size={18} color={theme.COLORS.primary} />
        </ReusableButton>
        <ReusableButton type="small" onPress={(e) => { e.stopPropagation(); onDelete && onDelete(product.id, product.name); }} accessibilityLabel={`Delete ${product.name}`}>
          <Ionicons name="trash-outline" size={18} color={theme.COLORS.danger} />
        </ReusableButton>
        <ReusableButton type="small" onPress={(e) => { e.stopPropagation(); openTransactionHistory && openTransactionHistory(product.id); }} accessibilityLabel={`History ${product.name}`}>
          <Ionicons name="time-outline" size={18} color={theme.COLORS.primaryLight} />
        </ReusableButton>
      </View>
    </View>
  );
};

export default ProductRow;
