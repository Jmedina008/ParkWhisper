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
 * Lightning Lane Screen
 * Shows LL window status with Plan B option
 */
export const LightningLaneScreen: React.FC<{ route: any }> = ({ route }) => {
  const { trip_id, mode } = route.params || {};
  const [llData, setLlData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchLLWindow();
  }, []);

  const fetchLLWindow = async () => {
    try {
      const modeParam = mode?.toLowerCase() || 'balanced';
      const res = await fetch(`${API_URL}/v1/ll/window?trip_id=${trip_id}&mode=${modeParam}`);
      const data = await res.json();
      setLlData(data);
    } catch (err) {
      console.error('Failed to fetch LL window:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenModify = () => {
    if (llData?.deep_link) {
      Linking.openURL(llData.deep_link);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#8b5cf6" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>⚡ Lightning Lane Windows</Text>
      </View>

      {llData && (
        <View style={styles.content}>
          {/* Badge */}
          <Badge type={llData.label} confidence={llData.confidence} />

          {/* Message */}
          <View style={styles.messageCard}>
            <Text style={styles.messageText}>{llData.message}</Text>
          </View>

          {/* CTA */}
          <TouchableOpacity style={styles.button} onPress={handleOpenModify}>
            <Text style={styles.buttonText}>Open Modify Flow</Text>
          </TouchableOpacity>

          {/* Plan B */}
          {llData.fallback && (
            <View style={styles.planB}>
              <Text style={styles.planBTitle}>💡 Plan B</Text>
              <Text style={styles.planBText}>{llData.fallback}</Text>
              <Text style={styles.planBSubtext}>
                AC-friendly option nearby. Time is never wasted!
              </Text>
            </View>
          )}

          {/* Info */}
          <View style={styles.info}>
            <Text style={styles.infoText}>
              ✨ We show you when to check for better times. You modify in the official Disney app.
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
    backgroundColor: '#8b5cf6',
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
    backgroundColor: '#8b5cf6',
    padding: 18,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 16,
  },
  buttonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  planB: {
    backgroundColor: '#fef3c7',
    padding: 20,
    borderRadius: 12,
    marginBottom: 16,
  },
  planBTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#92400e',
    marginBottom: 8,
  },
  planBText: {
    fontSize: 16,
    color: '#78350f',
    marginBottom: 4,
  },
  planBSubtext: {
    fontSize: 14,
    color: '#92400e',
    fontStyle: 'italic',
  },
  info: {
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
