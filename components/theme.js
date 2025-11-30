// Centralized design tokens for CIMS Professional Inventory App
export const COLORS = {
  // Primary brand palette - inventory-optimized
  primary: '#1F2937',           // Deep slate (professional, neutral)
  primaryLight: '#4B5563',       // Medium slate
  accent: '#10B981',             // Emerald (success, inventory in-stock)
  background: '#F9FAFB',         // Off-white (clean, scannable)
  surface: '#FFFFFF',            // Pure white (content areas)
  subtle: '#F3F4F6',             // Very light gray (subtle surfaces)
  text: '#111827',               // Almost black (maximum legibility)
  muted: '#6B7280',              // Medium gray (secondary text)
  danger: '#EF4444',             // Bright red (critical: expired, low stock)
  warning: '#F59E0B',            // Amber (attention: expiring soon)
};

export const PURE_WHITE = '#FFFFFF';
export const LIGHT_OFF_WHITE = '#F9FAFB';
export const PRIMARY_BLUE = '#1F2937';        // Updated to match primary (deep slate)
export const DARK_BLUE = '#111827';            // Darker for high contrast
export const LIGHT_BLUE = '#F0F4F8';           // Lighter neutral blue background
export const ACCENT_GREEN = '#10B981';         // Emerald for inventory success states
export const WARNING_ORANGE = '#F59E0B';       // Amber for expiry warnings
export const WARNING_LIGHT = '#FEF3C7';        // Light amber background
export const ERROR_RED = '#EF4444';            // Bright red for critical issues
export const ERROR_LIGHT = '#FEE2E2';          // Very light red background
export const GRAY_50 = '#F9FAFB';
export const GRAY_100 = '#F3F4F6';
export const GRAY_200 = '#E5E7EB';
export const GRAY_300 = '#D1D5DB';
export const GRAY_400 = '#9CA3AF';
export const GRAY_500 = '#6B7280';
export const GRAY_600 = '#4B5563';
export const SECONDARY_BLUE = '#3B82F6';

export const SPACING = {
  xs: 4,     // Micro gaps
  sm: 8,     // Small gaps
  md: 12,    // Medium gaps (most common)
  lg: 16,    // Large padding (screens)
  xl: 20,    // Extra large
  xxl: 28,   // Display spacing
};

export const RADIUS = {
  sm: 8,     // Small buttons, tags
  md: 12,    // Standard controls, cards
  lg: 16,    // Large modals, primary cards
};

export const TYPE = {
  h1: 28,    // Screen title
  h2: 22,    // Section title
  h3: 16,    // Subsection
  body: 14,  // Body text
  small: 12, // Captions, helpers
};

export default { COLORS, SPACING, RADIUS, TYPE };
