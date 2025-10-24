-- Park Whisper Database Schema
-- Production-ready MVP for Disney families

-- Users table
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE,
  push_token TEXT,
  sms_opt_in BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Trips table
CREATE TABLE IF NOT EXISTS trips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  parks TEXT[] DEFAULT '{}',
  party JSONB DEFAULT '{}', -- {roles: string[], stroller: boolean, sensory: boolean}
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Targets table (dining and ride targets)
CREATE TYPE target_type AS ENUM ('dining', 'ride');

CREATE TABLE IF NOT EXISTS targets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  type target_type NOT NULL,
  name TEXT NOT NULL,
  window_start TIME,
  window_end TIME,
  priority INTEGER DEFAULT 1, -- 1=high, 2=medium, 3=low
  meta JSONB DEFAULT '{}', -- {willing_to_swap: boolean}
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Nudges table (notifications sent to users)
CREATE TYPE nudge_kind AS ENUM ('dining_predictive', 'dining_verified', 'll_window');
CREATE TYPE confidence_level AS ENUM ('Low', 'Medium', 'High');

CREATE TABLE IF NOT EXISTS nudges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  kind nudge_kind NOT NULL,
  confidence confidence_level NOT NULL,
  message TEXT NOT NULL,
  sent_at TIMESTAMPTZ DEFAULT NOW(),
  acted_at TIMESTAMPTZ,
  outcome JSONB DEFAULT '{}', -- {win: boolean, minutes_saved?: number}
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Sightings table (community and concierge reports)
CREATE TYPE sighting_source AS ENUM ('community', 'concierge');

CREATE TABLE IF NOT EXISTS sightings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant TEXT NOT NULL,
  party_size INTEGER NOT NULL,
  for_date DATE NOT NULL,
  time_found TIMESTAMPTZ NOT NULL,
  source sighting_source NOT NULL,
  reporter_id UUID REFERENCES users(id) ON DELETE SET NULL,
  verified BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Catalogs table (parks, rides, restaurants, shows, snacks)
CREATE TYPE catalog_type AS ENUM ('park', 'ride', 'restaurant', 'show', 'snack');

CREATE TABLE IF NOT EXISTS catalogs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type catalog_type NOT NULL,
  name TEXT NOT NULL UNIQUE,
  meta JSONB DEFAULT '{}', -- {ac: boolean, location: string, etc.}
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Reporters table (trust scoring for community sightings)
CREATE TABLE IF NOT EXISTS reporters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE UNIQUE,
  trust_score FLOAT DEFAULT 0.5 CHECK (trust_score >= 0.2 AND trust_score <= 0.95),
  last_10_hits INTEGER DEFAULT 0,
  last_10_misses INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Wait times table (scraped real-time data from parks)
CREATE TYPE attraction_status AS ENUM ('Operating', 'Closed', 'Down', 'Unknown');

CREATE TABLE IF NOT EXISTS wait_times (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attraction_name TEXT NOT NULL,
  park TEXT NOT NULL,
  wait_minutes INTEGER,
  status attraction_status DEFAULT 'Unknown',
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  source TEXT DEFAULT 'queue-times', -- 'queue-times', 'disney-api', 'touring-plans'
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Dining availability snapshots (scraped reservation data)
CREATE TABLE IF NOT EXISTS dining_availability (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_name TEXT NOT NULL,
  date DATE NOT NULL,
  time TIME NOT NULL,
  party_size INTEGER NOT NULL,
  available BOOLEAN NOT NULL,
  checked_at TIMESTAMPTZ DEFAULT NOW(),
  source TEXT DEFAULT 'disney-api' -- 'disney-api', 'mouse-dining', etc.
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_trips_user_id ON trips(user_id);
CREATE INDEX IF NOT EXISTS idx_targets_trip_id ON targets(trip_id);
CREATE INDEX IF NOT EXISTS idx_nudges_trip_id ON nudges(trip_id);
CREATE INDEX IF NOT EXISTS idx_sightings_restaurant_date ON sightings(restaurant, for_date, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reporters_user_id ON reporters(user_id);
CREATE INDEX IF NOT EXISTS idx_catalogs_type ON catalogs(type);
CREATE INDEX IF NOT EXISTS idx_wait_times_attraction ON wait_times(attraction_name, park, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_dining_avail ON dining_availability(restaurant_name, date, checked_at DESC);
