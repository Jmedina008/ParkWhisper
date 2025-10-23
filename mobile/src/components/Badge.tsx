import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

type BadgeType = 'Verified' | 'Heads-up';

interface BadgeProps {
  type: BadgeType;
  confidence?: 'Low' | 'Medium' | 'High';
}

/**
 * Badge Component
 * Displays Verified (green) or Heads-up (blue) badge with optional confidence chip
 */
export const Badge: React.FC<BadgeProps> = ({ type, confidence }) => {
  const isVerified = type === 'Verified';
  
  return (
    <View style={styles.container}>
      <View style={[styles.badge, isVerified ? styles.verified : styles.headsup]}>
        <Text style={styles.badgeText}>{type}</Text>
      </View>
      {confidence && (
        <View style={[styles.confidence, styles[`confidence${confidence}`]]}>
          <Text style={styles.confidenceText}>{confidence}</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  verified: {
    backgroundColor: '#10b981',
  },
  headsup: {
    backgroundColor: '#3b82f6',
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  confidence: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  confidenceLow: {
    backgroundColor: '#f3f4f6',
  },
  confidenceMedium: {
    backgroundColor: '#fef3c7',
  },
  confidenceHigh: {
    backgroundColor: '#fecaca',
  },
  confidenceText: {
    fontSize: 11,
    fontWeight: '500',
    color: '#1f2937',
  },
});
