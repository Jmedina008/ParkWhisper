import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';

const API_URL = 'http://localhost:8787';

/**
 * Home Screen
 * Displays Next 3 steps and two main action cards
 */
export const HomeScreen: React.FC<{ navigation: any; route: any }> = ({ navigation, route }) => {
  const { trip_id, mode } = route.params || {};
  const [next3, setNext3] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchNext3();
  }, []);

  const fetchNext3 = async () => {
    try {
      const res = await fetch(`${API_URL}/v1/next3?trip_id=${trip_id}`);
      const data = await res.json();
      setNext3(data.next3 || []);
    } catch (err) {
      console.error('Failed to fetch next3:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#3b82f6" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Park Whisper</Text>
        <Text style={styles.subtitle}>Your Disney family assistant</Text>
      </View>

      {/* Next 3 Steps */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Next 3 Steps</Text>
        {next3.map((step, idx) => (
          <View key={idx} style={styles.stepCard}>
            <Text style={styles.stepText}>{step}</Text>
          </View>
        ))}
      </View>

      {/* Main Action Cards */}
      <View style={styles.section}>
        <TouchableOpacity
          style={[styles.card, styles.diningCard]}
          onPress={() => navigation.navigate('Dining', { trip_id, mode })}
        >
          <Text style={styles.cardTitle}>🍽️ Dining Drops</Text>
          <Text style={styles.cardSubtitle}>Check ADR pulse & verified sightings</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.card, styles.llCard]}
          onPress={() => navigation.navigate('LightningLane', { trip_id, mode })}
        >
          <Text style={styles.cardTitle}>⚡ Lightning Lane Windows</Text>
          <Text style={styles.cardSubtitle}>Modify/swap opportunities + Plan B</Text>
        </TouchableOpacity>
      </View>

      {/* Settings Link */}
      <TouchableOpacity
        style={styles.settingsLink}
        onPress={() => navigation.navigate('Settings', { trip_id, mode })}
      >
        <Text style={styles.settingsText}>Settings</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
  subtitle: {
    fontSize: 16,
    color: '#dbeafe',
    marginTop: 4,
  },
  section: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
    color: '#1f2937',
  },
  stepCard: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 8,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  stepText: {
    fontSize: 15,
    color: '#374151',
  },
  card: {
    padding: 24,
    borderRadius: 12,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  diningCard: {
    backgroundColor: '#10b981',
  },
  llCard: {
    backgroundColor: '#8b5cf6',
  },
  cardTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
  },
  cardSubtitle: {
    fontSize: 15,
    color: '#f3f4f6',
  },
  settingsLink: {
    alignItems: 'center',
    padding: 20,
  },
  settingsText: {
    fontSize: 16,
    color: '#6b7280',
    textDecorationLine: 'underline',
  },
});
