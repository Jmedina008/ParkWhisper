import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { Badge } from '../components/Badge';

const API_URL = 'http://localhost:8787';

/**
 * Dining Screen
 * Shows ADR pulse status with Verified/Heads-up badge
 */
export const DiningScreen: React.FC<{ route: any }> = ({ route }) => {
  const { trip_id, mode } = route.params || {};
  const [pulse, setPulse] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPulse();
  }, []);

  const fetchPulse = async () => {
    try {
      const modeParam = mode?.toLowerCase() || 'balanced';
      const res = await fetch(`${API_URL}/v1/dining/pulse?trip_id=${trip_id}&mode=${modeParam}`);
      const data = await res.json();
      setPulse(data);
    } catch (err) {
      console.error('Failed to fetch dining pulse:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenBooking = () => {
    if (pulse?.deep_link) {
      Linking.openURL(pulse.deep_link);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#10b981" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>🍽️ Dining Drops</Text>
      </View>

      {pulse && (
        <View style={styles.content}>
          {/* Badge */}
          <Badge type={pulse.label} confidence={pulse.confidence} />

          {/* Message */}
          <View style={styles.messageCard}>
            <Text style={styles.messageText}>{pulse.message}</Text>
          </View>

          {/* CTA */}
          <TouchableOpacity style={styles.button} onPress={handleOpenBooking}>
            <Text style={styles.buttonText}>Open Official Booking</Text>
          </TouchableOpacity>

          {/* Info */}
          <View style={styles.info}>
            <Text style={styles.infoText}>
              ✨ No scraping. We notify you of patterns and verified sightings. You complete actions in official Disney apps.
            </Text>
          </View>
        </View>
      )}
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
    backgroundColor: '#10b981',
    padding: 24,
    paddingTop: 60,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
  },
  content: {
    padding: 20,
  },
  messageCard: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 12,
    marginTop: 16,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  messageText: {
    fontSize: 16,
    color: '#374151',
    lineHeight: 24,
  },
  button: {
    backgroundColor: '#10b981',
    padding: 18,
    borderRadius: 12,
    alignItems: 'center',
  },
  buttonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  info: {
    marginTop: 20,
    padding: 16,
    backgroundColor: '#eff6ff',
    borderRadius: 8,
  },
  infoText: {
    fontSize: 14,
    color: '#1e40af',
    lineHeight: 20,
  },
});
