import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Switch,
} from 'react-native';

const MODES = ['Conservative', 'Balanced', 'Aggressive'];

/**
 * Settings Screen
 * Mode selection, toggles, throttle info, accessibility options
 */
export const SettingsScreen: React.FC<{ route: any; navigation: any }> = ({ route, navigation }) => {
  const [mode, setMode] = useState(route.params?.mode || 'Balanced');
  const [verifiedOnly, setVerifiedOnly] = useState(true);
  const [grandparentMode, setGrandparentMode] = useState(false);
  const [quietMode, setQuietMode] = useState(false);
  
  // Mock throttle count (would come from backend in production)
  const throttleCount = 2;
  const maxNudges = 4;

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Settings</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Mode</Text>
        <Text style={styles.sectionHint}>
          Conservative: High confidence only • Balanced: Med+High • Aggressive: All levels
        </Text>
        {MODES.map(m => (
          <TouchableOpacity
            key={m}
            style={[styles.option, mode === m && styles.selected]}
            onPress={() => setMode(m)}
          >
            <Text style={[styles.optionText, mode === m && styles.selectedText]}>{m}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Notifications</Text>
        
        <View style={styles.row}>
          <View style={styles.rowLabel}>
            <Text style={styles.rowText}>Verified-only (Day 1)</Text>
            <Text style={styles.rowHint}>Only show Verified sightings on first day</Text>
          </View>
          <Switch value={verifiedOnly} onValueChange={setVerifiedOnly} />
        </View>

        <View style={styles.infoBox}>
          <Text style={styles.infoText}>
            📊 Nudges used today: {throttleCount}/{maxNudges}
          </Text>
          <Text style={styles.infoSubtext}>
            Resets daily. We cap proactive nudges to keep signal high.
          </Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Accessibility</Text>
        
        <View style={styles.row}>
          <View style={styles.rowLabel}>
            <Text style={styles.rowText}>Grandparent Mode</Text>
            <Text style={styles.rowHint}>Larger text throughout app</Text>
          </View>
          <Switch value={grandparentMode} onValueChange={setGrandparentMode} />
        </View>

        <View style={styles.row}>
          <View style={styles.rowLabel}>
            <Text style={styles.rowText}>Quiet Mode</Text>
            <Text style={styles.rowHint}>Avoid pyrotechnic/loud show windows</Text>
          </View>
          <Switch value={quietMode} onValueChange={setQuietMode} />
        </View>
      </View>

      <TouchableOpacity
        style={styles.saveButton}
        onPress={() => navigation.goBack()}
      >
        <Text style={styles.saveButtonText}>Save & Return</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  header: {
    backgroundColor: '#3b82f6',
    padding: 24,
    paddingTop: 60,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
  },
  section: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
    color: '#1f2937',
  },
  sectionHint: {
    fontSize: 13,
    color: '#6b7280',
    marginBottom: 12,
    lineHeight: 18,
  },
  option: {
    padding: 16,
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    marginBottom: 8,
  },
  selected: {
    backgroundColor: '#dbeafe',
    borderColor: '#3b82f6',
  },
  optionText: {
    fontSize: 16,
    color: '#374151',
  },
  selectedText: {
    fontWeight: '600',
    color: '#1e40af',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  rowLabel: {
    flex: 1,
    marginRight: 12,
  },
  rowText: {
    fontSize: 16,
    color: '#374151',
    marginBottom: 4,
  },
  rowHint: {
    fontSize: 13,
    color: '#6b7280',
  },
  infoBox: {
    backgroundColor: '#eff6ff',
    padding: 16,
    borderRadius: 8,
    marginTop: 8,
  },
  infoText: {
    fontSize: 15,
    color: '#1e40af',
    fontWeight: '600',
    marginBottom: 4,
  },
  infoSubtext: {
    fontSize: 13,
    color: '#3b82f6',
  },
  saveButton: {
    backgroundColor: '#3b82f6',
    margin: 20,
    padding: 18,
    borderRadius: 12,
    alignItems: 'center',
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
});
