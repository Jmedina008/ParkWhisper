import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Switch,
} from 'react-native';

const API_URL = 'http://localhost:8787'; // Change for production

const PARKS = ['Magic Kingdom', 'EPCOT', 'Hollywood Studios', 'Animal Kingdom'];
const RESTAURANTS = ["'Ohana", 'Kona Cafe', 'Steakhouse 71', 'Space 220', 'Be Our Guest', 'Sanaa'];
const RIDES = ["Peter Pan's Flight", 'Seven Dwarfs Mine Train', 'Slinky Dog Dash', "Soarin'", 'Test Track', 'Flight of Passage'];
const MODES = ['Conservative', 'Balanced', 'Aggressive'];

/**
 * Onboarding Screen
 * 60-second setup for trip, targets, and preferences
 */
export const OnboardingScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const [step, setStep] = useState(1);
  
  // Trip data
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedParks, setSelectedParks] = useState<string[]>([]);
  const [party, setParty] = useState({ stroller: false, sensory: false });
  
  // Targets
  const [diningTargets, setDiningTargets] = useState<string[]>([]);
  const [rideTargets, setRideTargets] = useState<string[]>([]);
  
  // Preferences
  const [mode, setMode] = useState('Balanced');
  const [verifiedOnlyDay1, setVerifiedOnlyDay1] = useState(true);
  
  const togglePark = (park: string) => {
    setSelectedParks(prev =>
      prev.includes(park) ? prev.filter(p => p !== park) : [...prev, park]
    );
  };
  
  const toggleDining = (restaurant: string) => {
    if (diningTargets.includes(restaurant)) {
      setDiningTargets(prev => prev.filter(r => r !== restaurant));
    } else if (diningTargets.length < 3) {
      setDiningTargets(prev => [...prev, restaurant]);
    }
  };
  
  const toggleRide = (ride: string) => {
    if (rideTargets.includes(ride)) {
      setRideTargets(prev => prev.filter(r => r !== ride));
    } else if (rideTargets.length < 3) {
      setRideTargets(prev => [...prev, ride]);
    }
  };
  
  const handleSubmit = async () => {
    try {
      // Create trip
      const tripRes = await fetch(`${API_URL}/v1/trips`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: 'user_demo',
          start_date: startDate,
          end_date: endDate,
          parks: selectedParks,
          party,
        }),
      });
      const { trip_id } = await tripRes.json();
      
      // Create targets
      const targets = [
        ...diningTargets.map((name, i) => ({ type: 'dining', name, priority: i + 1 })),
        ...rideTargets.map((name, i) => ({ type: 'ride', name, priority: i + 1 })),
      ];
      await fetch(`${API_URL}/v1/targets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trip_id, targets }),
      });
      
      // Save preferences locally
      // (In production, save to AsyncStorage)
      
      navigation.replace('Home', { trip_id, mode, verifiedOnlyDay1 });
    } catch (err) {
      console.error('Onboarding error:', err);
    }
  };
  
  return (
    <ScrollView style={styles.container}>
      {/* Step 1: Dates & Parks */}
      {step === 1 && (
        <View style={styles.step}>
          <Text style={styles.title}>When's your Disney trip?</Text>
          <TextInput
            style={styles.input}
            placeholder="Start Date (YYYY-MM-DD)"
            value={startDate}
            onChangeText={setStartDate}
          />
          <TextInput
            style={styles.input}
            placeholder="End Date (YYYY-MM-DD)"
            value={endDate}
            onChangeText={setEndDate}
          />
          
          <Text style={styles.subtitle}>Which parks?</Text>
          {PARKS.map(park => (
            <TouchableOpacity
              key={park}
              style={[styles.option, selectedParks.includes(park) && styles.selected]}
              onPress={() => togglePark(park)}
            >
              <Text style={styles.optionText}>{park}</Text>
            </TouchableOpacity>
          ))}
          
          <Text style={styles.subtitle}>Party details</Text>
          <View style={styles.row}>
            <Text>Stroller?</Text>
            <Switch value={party.stroller} onValueChange={v => setParty({...party, stroller: v})} />
          </View>
          <View style={styles.row}>
            <Text>Sensory needs?</Text>
            <Switch value={party.sensory} onValueChange={v => setParty({...party, sensory: v})} />
          </View>
          
          <TouchableOpacity style={styles.button} onPress={() => setStep(2)}>
            <Text style={styles.buttonText}>Next</Text>
          </TouchableOpacity>
        </View>
      )}
      
      {/* Step 2: Dining Targets */}
      {step === 2 && (
        <View style={styles.step}>
          <Text style={styles.title}>Pick top 3 dining targets</Text>
          <Text style={styles.hint}>Selected: {diningTargets.length}/3</Text>
          {RESTAURANTS.map(restaurant => (
            <TouchableOpacity
              key={restaurant}
              style={[styles.option, diningTargets.includes(restaurant) && styles.selected]}
              onPress={() => toggleDining(restaurant)}
            >
              <Text style={styles.optionText}>{restaurant}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity style={styles.button} onPress={() => setStep(3)}>
            <Text style={styles.buttonText}>Next</Text>
          </TouchableOpacity>
        </View>
      )}
      
      {/* Step 3: Ride Targets */}
      {step === 3 && (
        <View style={styles.step}>
          <Text style={styles.title}>Pick top 3 ride targets</Text>
          <Text style={styles.hint}>Selected: {rideTargets.length}/3</Text>
          {RIDES.map(ride => (
            <TouchableOpacity
              key={ride}
              style={[styles.option, rideTargets.includes(ride) && styles.selected]}
              onPress={() => toggleRide(ride)}
            >
              <Text style={styles.optionText}>{ride}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity style={styles.button} onPress={() => setStep(4)}>
            <Text style={styles.buttonText}>Next</Text>
          </TouchableOpacity>
        </View>
      )}
      
      {/* Step 4: Preferences */}
      {step === 4 && (
        <View style={styles.step}>
          <Text style={styles.title}>Choose your mode</Text>
          {MODES.map(m => (
            <TouchableOpacity
              key={m}
              style={[styles.option, mode === m && styles.selected]}
              onPress={() => setMode(m)}
            >
              <Text style={styles.optionText}>{m}</Text>
            </TouchableOpacity>
          ))}
          
          <Text style={styles.subtitle}>Options</Text>
          <View style={styles.row}>
            <Text>Verified-only on Day 1?</Text>
            <Switch value={verifiedOnlyDay1} onValueChange={setVerifiedOnlyDay1} />
          </View>
          
          <TouchableOpacity style={styles.button} onPress={handleSubmit}>
            <Text style={styles.buttonText}>Start Park Whisper!</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 20,
  },
  step: {
    paddingVertical: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  subtitle: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 8,
  },
  hint: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 12,
  },
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    fontSize: 16,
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
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  button: {
    backgroundColor: '#3b82f6',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 16,
  },
  buttonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
});
