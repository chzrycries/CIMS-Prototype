import React from 'react';
import { View } from 'react-native';
import theme from './theme';

const Page = ({ children, style }) => (
  <View style={[{ padding: theme.SPACING.lg, flex: 1 }, style]}>{children}</View>
);

export default Page;
