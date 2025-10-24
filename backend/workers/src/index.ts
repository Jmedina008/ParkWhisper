/**
 * Park Whisper Cloudflare Worker
 * Production-ready MVP for Disney families
 */

import { Router, error, json } from 'itty-router';
import { fetchAllWaitTimes, getWaitTimeForAttraction, findLowWaitAttractions } from './scrapers/wait-times';
import { checkDiningAvailability, hasAvailability, checkMultipleRestaurants } from './scrapers/dining';

// Types
type Confidence = 'Low' | 'Medium' | 'High';
type Mode = 'verified' | 'balanced' | 'aggressive';
type Label = 'Verified' | 'Heads-up';

interface Target {
  id: string;
  type: 'dining' | 'ride';
  name: string;
  window_start?: string;
  window_end?: string;
  priority: number;
  meta?: any;
}

interface PredictorResult {
  label: Label;
  confidence: Confidence;
  message: string;
  deep_link: string;
  fallback?: string;
}

// In-memory storage for dev (throttling & cooldown)
const throttleStore = new Map<string, { count: number; date: string }>(); // user_id -> {count, date}
const cooldownStore = new Map<string, number>(); // "user_id:kind" -> timestamp

// Helper: CORS headers
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

// Helper: JSON response with CORS
const jsonResponse = (data: any, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  });

// Helper: Check throttle (max 4 nudges/day/user)
const canSendNudge = (userId: string): boolean => {
  const today = new Date().toDateString();
  const entry = throttleStore.get(userId);
  
  // Reset if it's a new day
  if (!entry || entry.date !== today) {
    return true;
  }
  
  return entry.count < 4;
};

// Helper: Increment throttle
const incrementThrottle = (userId: string) => {
  const today = new Date().toDateString();
  const entry = throttleStore.get(userId);
  
  if (!entry || entry.date !== today) {
    throttleStore.set(userId, { count: 1, date: today });
  } else {
    throttleStore.set(userId, { count: entry.count + 1, date: today });
  }
};

// Helper: Check miss cooldown (45 minutes)
const isInCooldown = (userId: string, kind: string): boolean => {
  const key = `${userId}:${kind}`;
  const cooldownUntil = cooldownStore.get(key);
  if (!cooldownUntil) return false;
  return Date.now() < cooldownUntil;
};

// Helper: Set miss cooldown
const setMissCooldown = (userId: string, kind: string) => {
  const key = `${userId}:${kind}`;
  cooldownStore.set(key, Date.now() + 45 * 60 * 1000); // 45 minutes
};

// Helper: Check if date is in DST (second Sunday of March to first Sunday of November)
const isDST = (date: Date): boolean => {
  const year = date.getFullYear();
  const month = date.getMonth();
  
  // DST is roughly March-November
  if (month < 2 || month > 10) return false;
  if (month > 2 && month < 10) return true;
  
  // For March and November, need to check specific Sundays
  const day = date.getDate();
  const dayOfWeek = date.getDay();
  
  if (month === 2) {
    // Second Sunday of March
    const secondSunday = 14 - ((new Date(year, 2, 1).getDay() + 6) % 7);
    return day >= secondSunday;
  }
  
  // First Sunday of November
  const firstSunday = 7 - ((new Date(year, 10, 1).getDay() + 6) % 7);
  return day < firstSunday;
};

// Helper: Get current ET time (handles DST)
const getETTime = (): { hour: number; minute: number } => {
  const now = new Date();
  const etOffset = isDST(now) ? -4 : -5; // EDT (-4) or EST (-5)
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const etTime = new Date(utc + 3600000 * etOffset);
  return { hour: etTime.getHours(), minute: etTime.getMinutes() };
};

/**
 * ADR Predictor
 * Heuristics for dining reservation drops
 */
const adrPredictor = (targets: Target[], mode: Mode, etTime?: { hour: number; minute: number }): PredictorResult | null => {
  const { hour, minute } = etTime || getETTime();

  // Morning pulse (5:55-6:15 AM ET) - High confidence
  if (hour === 5 && minute >= 55) {
    const restaurant = targets.find((t) => t.type === 'dining')?.name || "'Ohana";
    return {
      label: 'Heads-up',
      confidence: 'High',
      message: `${restaurant} often drops now (morning pulse). Check in next 10–15m. If miss, Kona Cafe may follow +10m.`,
      deep_link: 'https://disneyworld.disney.go.com/dining/',
    };
  }
  if (hour === 6 && minute <= 15) {
    const restaurant = targets.find((t) => t.type === 'dining')?.name || "'Ohana";
    return {
      label: 'Heads-up',
      confidence: 'High',
      message: `${restaurant} morning pulse active. Check now. If miss, try Steakhouse 71 (+5–10m).`,
      deep_link: 'https://disneyworld.disney.go.com/dining/',
    };
  }

  // T-48 hour cancellations (Medium confidence) - balanced/aggressive only
  if (mode !== 'verified' && hour >= 8 && hour <= 20) {
    const restaurant = targets.find((t) => t.type === 'dining')?.name || "'Ohana";
    const confidence = mode === 'aggressive' ? 'Medium' : 'Low';
    return {
      label: 'Heads-up',
      confidence,
      message: `${restaurant} may pulse in next 20–30m (T-48 cancellation window). If miss, check Space 220.`,
      deep_link: 'https://disneyworld.disney.go.com/dining/',
    };
  }

  return null;
};

/**
 * Lightning Lane Predictor
 * Heuristics for LL modify/swap windows
 */
const llPredictor = (targets: Target[], mode: Mode, etTime?: { hour: number; minute: number }): PredictorResult | null => {
  const { hour, minute } = etTime || getETTime();

  // Top-of-hour and half-hour windows (Medium confidence)
  if (minute >= 55 || minute <= 5 || (minute >= 25 && minute <= 35)) {
    const ride = targets.find((t) => t.type === 'ride')?.name || "Peter Pan's Flight";
    return {
      label: 'Heads-up',
      confidence: 'Medium',
      message: `Good chance to improve ${ride} in next 10–15m. Why: top-of-hour pattern. If miss: Mickey's PhilharMagic (AC, ~12m wait).`,
      deep_link: 'https://disneyworld.disney.go.com/my-disney-experience/',
      fallback: "Mickey's PhilharMagic (AC show, ~12m)",
    };
  }

  // Post-parade/show step-off (Medium confidence) - balanced/aggressive
  if (mode !== 'verified' && (hour === 15 || hour === 21) && minute >= 30) {
    const ride = targets.find((t) => t.type === 'ride')?.name || 'Slinky Dog Dash';
    return {
      label: 'Heads-up',
      confidence: 'Medium',
      message: `${ride} may open slots post-parade. Check now. If miss: MuppetVision 3D (AC, 17m).`,
      deep_link: 'https://disneyworld.disney.go.com/my-disney-experience/',
      fallback: 'MuppetVision 3D (AC show, 17m)',
    };
  }

  return null;
};

/**
 * Plan B Generator
 * Returns AC-friendly show or quick snack nearby
 */
const planBFor = (tripId: string): { title: string; detail: string } => {
  // For MVP, return static Plan B (would query catalogs in production)
  const options = [
    { title: "Mickey's PhilharMagic", detail: 'AC show in Magic Kingdom (~12m)' },
    { title: 'MuppetVision 3D', detail: 'AC show in Hollywood Studios (~17m)' },
    { title: 'Dole Whip break', detail: 'Cool down at Aloha Isle (Magic Kingdom)' },
    { title: 'Carousel of Progress', detail: 'AC show in Magic Kingdom (~21m)' },
  ];
  return options[Math.floor(Math.random() * options.length)];
};

/**
 * Verified Sighting Promotion
 * Aggregates community sightings and promotes to Verified
 */
const checkSightingPromotion = async (
  restaurant: string,
  forDate: string,
  env: any
): Promise<boolean> => {
  // In production, query sightings table for last 60 seconds
  // Promote if >= 2 distinct reporters OR 1 concierge reporter
  // For MVP, return false (manual promotion or implement with Supabase SDK)
  return false;
};

// Router
const router = Router();

// OPTIONS handler for CORS preflight
router.options('*', () => new Response(null, { status: 204, headers: corsHeaders }));

// GET /v1/health
router.get('/v1/health', () => jsonResponse({ ok: true }));

// POST /v1/register-push
router.post('/v1/register-push', async (req) => {
  const { user_id, push_token } = await req.json();
  // In production: upsert users.push_token via Supabase
  // For MVP, just acknowledge
  return jsonResponse({ success: true, user_id, push_token });
});

// POST /v1/trips
router.post('/v1/trips', async (req) => {
  try {
    const { user_id, start_date, end_date, parks, party } = await req.json();
    
    // Input validation
    if (!user_id || !start_date || !end_date) {
      return jsonResponse({ error: 'Missing required fields: user_id, start_date, end_date' }, 400);
    }
    
    const startDate = new Date(start_date);
    const endDate = new Date(end_date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return jsonResponse({ error: 'Invalid date format' }, 400);
    }
    
    if (startDate < today) {
      return jsonResponse({ error: 'Start date cannot be in the past' }, 400);
    }
    
    if (endDate < startDate) {
      return jsonResponse({ error: 'End date must be after start date' }, 400);
    }
    
    if (!Array.isArray(parks) || parks.length === 0) {
      return jsonResponse({ error: 'Must specify at least one park' }, 400);
    }
    
    // In production: INSERT into trips table via Supabase
    // For MVP, return mock trip_id
    const trip_id = `trip_${Date.now()}`;
    return jsonResponse({ trip_id, user_id, start_date, end_date, parks, party });
  } catch (err) {
    return jsonResponse({ error: 'Invalid request body' }, 400);
  }
});

// POST /v1/targets
router.post('/v1/targets', async (req) => {
  try {
    const { trip_id, targets } = await req.json();
    
    // Input validation
    if (!trip_id || !Array.isArray(targets)) {
      return jsonResponse({ error: 'Missing required fields: trip_id, targets (array)' }, 400);
    }
    
    const diningTargets = targets.filter(t => t.type === 'dining');
    const rideTargets = targets.filter(t => t.type === 'ride');
    
    if (diningTargets.length > 3) {
      return jsonResponse({ error: 'Maximum 3 dining targets allowed' }, 400);
    }
    
    if (rideTargets.length > 3) {
      return jsonResponse({ error: 'Maximum 3 ride targets allowed' }, 400);
    }
    
    // Validate each target has required fields
    for (const target of targets) {
      if (!target.name || !target.type || !target.priority) {
        return jsonResponse({ error: 'Each target must have name, type, and priority' }, 400);
      }
      if (!['dining', 'ride'].includes(target.type)) {
        return jsonResponse({ error: 'Target type must be "dining" or "ride"' }, 400);
      }
    }
    
    // In production: upsert targets table (max 3 dining + 3 rides)
    // For MVP, acknowledge
    return jsonResponse({ success: true, trip_id, count: targets.length });
  } catch (err) {
    return jsonResponse({ error: 'Invalid request body' }, 400);
  }
});

// GET /v1/next3
router.get('/v1/next3', async (req) => {
  const url = new URL(req.url);
  const tripId = url.searchParams.get('trip_id');
  
  // Generate next 3 recommended actions
  const { hour, minute } = getETTime();
  const next3 = [
    `${hour}:${String(minute + 5).padStart(2, '0')} — Check dining pulse`,
    `${hour}:${String(minute + 20).padStart(2, '0')} — Review LL windows`,
    `${hour + 1}:00 — Top-of-hour LL check`,
  ];

  return jsonResponse({ trip_id: tripId, next3 });
});

// GET /v1/dining/pulse
router.get('/v1/dining/pulse', async (req) => {
  const url = new URL(req.url);
  const tripId = url.searchParams.get('trip_id');
  const mode = (url.searchParams.get('mode') || 'balanced') as Mode;

  // In production: fetch targets from DB
  const mockTargets: Target[] = [
    { id: '1', type: 'dining', name: "'Ohana", priority: 1 },
  ];

  const result = adrPredictor(mockTargets, mode);
  
  if (!result) {
    return jsonResponse({
      label: 'Heads-up',
      confidence: 'Low',
      message: 'No strong patterns right now. Check back at 6 AM ET or T-48 hours before your reservation.',
      deep_link: 'https://disneyworld.disney.go.com/dining/',
    });
  }

  return jsonResponse(result);
});

// GET /v1/ll/window
router.get('/v1/ll/window', async (req) => {
  const url = new URL(req.url);
  const tripId = url.searchParams.get('trip_id');
  const mode = (url.searchParams.get('mode') || 'balanced') as Mode;

  // In production: fetch targets from DB
  const mockTargets: Target[] = [
    { id: '1', type: 'ride', name: "Peter Pan's Flight", priority: 1 },
  ];

  const result = llPredictor(mockTargets, mode);
  
  if (!result) {
    const planB = planBFor(tripId || '');
    return jsonResponse({
      label: 'Heads-up',
      confidence: 'Low',
      message: 'No strong LL patterns right now. Try top-of-hour or post-show.',
      deep_link: 'https://disneyworld.disney.go.com/my-disney-experience/',
      fallback: `${planB.title} (${planB.detail})`,
    });
  }

  return jsonResponse(result);
});

// GET /v1/planb
router.get('/v1/planb', async (req) => {
  const url = new URL(req.url);
  const tripId = url.searchParams.get('trip_id');
  const planB = planBFor(tripId || '');
  return jsonResponse(planB);
});

// POST /v1/sightings
router.post('/v1/sightings', async (req, env) => {
  const { restaurant, for_date, time_found, party_size, source, reporter_id } = await req.json();
  
  // In production: INSERT into sightings table
  // Check for promotion to Verified
  const shouldPromote = await checkSightingPromotion(restaurant, for_date, env);
  
  return jsonResponse({
    success: true,
    restaurant,
    for_date,
    verified: shouldPromote,
    message: shouldPromote ? 'Promoted to Verified!' : 'Sighting recorded',
  });
});

// POST /v1/nudges/ack
router.post('/v1/nudges/ack', async (req) => {
  const { nudge_id, outcome } = await req.json();
  const { win, minutes_saved } = outcome;

  // In production: UPDATE nudges table with outcome
  // If win=false, set miss cooldown for this user/kind
  if (!win) {
    // Extract user_id and kind from nudge (mock for now)
    const userId = 'user_123';
    const kind = 'dining_predictive';
    setMissCooldown(userId, kind);
  }

  return jsonResponse({ success: true, nudge_id, outcome });
});

// ========== REAL-TIME DATA ENDPOINTS ==========

// GET /v1/wait-times/all - Fetch all wait times from all parks
router.get('/v1/wait-times/all', async (req) => {
  const result = await fetchAllWaitTimes();
  
  if (!result.success) {
    return jsonResponse({ error: result.error }, 500);
  }
  
  return jsonResponse({
    waitTimes: result.data,
    source: result.source,
    count: result.data?.length || 0,
    timestamp: new Date().toISOString(),
  });
});

// GET /v1/wait-times/park/:parkName - Fetch wait times for specific park
router.get('/v1/wait-times/park/:parkName', async (req) => {
  const { parkName } = req.params as { parkName: string };
  const result = await fetchAllWaitTimes();
  
  if (!result.success || !result.data) {
    return jsonResponse({ error: result.error || 'Failed to fetch wait times' }, 500);
  }
  
  const parkWaitTimes = result.data.filter(wt => wt.park === parkName);
  
  if (parkWaitTimes.length === 0) {
    return jsonResponse({ error: `No data found for park: ${parkName}` }, 404);
  }
  
  return jsonResponse({
    park: parkName,
    waitTimes: parkWaitTimes,
    count: parkWaitTimes.length,
    timestamp: new Date().toISOString(),
  });
});

// GET /v1/wait-times/attraction - Get wait time for specific attraction
router.get('/v1/wait-times/attraction', async (req) => {
  const url = new URL(req.url);
  const attractionName = url.searchParams.get('name');
  const parkName = url.searchParams.get('park');
  
  if (!attractionName || !parkName) {
    return jsonResponse({ error: 'Missing required parameters: name, park' }, 400);
  }
  
  const result = await getWaitTimeForAttraction(attractionName, parkName);
  
  if (!result.success) {
    return jsonResponse({ error: result.error }, 404);
  }
  
  return jsonResponse({
    attraction: result.data,
    source: result.source,
  });
});

// GET /v1/wait-times/low - Find low-wait attractions
router.get('/v1/wait-times/low', async (req) => {
  const url = new URL(req.url);
  const parkName = url.searchParams.get('park');
  const maxWait = parseInt(url.searchParams.get('maxWait') || '30');
  
  if (!parkName) {
    return jsonResponse({ error: 'Missing required parameter: park' }, 400);
  }
  
  const result = await findLowWaitAttractions(parkName, maxWait);
  
  if (!result.success) {
    return jsonResponse({ error: result.error }, 500);
  }
  
  return jsonResponse({
    park: parkName,
    maxWaitMinutes: maxWait,
    attractions: result.data,
    count: result.data?.length || 0,
  });
});

// GET /v1/dining/check - Check dining availability for a restaurant
router.get('/v1/dining/check', async (req) => {
  const url = new URL(req.url);
  const restaurant = url.searchParams.get('restaurant');
  const date = url.searchParams.get('date');
  const partySize = parseInt(url.searchParams.get('partySize') || '4');
  
  if (!restaurant || !date) {
    return jsonResponse({ error: 'Missing required parameters: restaurant, date' }, 400);
  }
  
  try {
    const targetDate = new Date(date);
    const result = await checkDiningAvailability(restaurant, targetDate, partySize);
    
    if (!result.success) {
      return jsonResponse({ error: result.error }, result.cached ? 429 : 500);
    }
    
    return jsonResponse({
      restaurant,
      date,
      partySize,
      availabilities: result.data,
      source: result.source,
    });
  } catch (err) {
    return jsonResponse({ error: 'Invalid date format' }, 400);
  }
});

// GET /v1/dining/available - Quick check if restaurant has any availability
router.get('/v1/dining/available', async (req) => {
  const url = new URL(req.url);
  const restaurant = url.searchParams.get('restaurant');
  const date = url.searchParams.get('date');
  const partySize = parseInt(url.searchParams.get('partySize') || '4');
  
  if (!restaurant || !date) {
    return jsonResponse({ error: 'Missing required parameters: restaurant, date' }, 400);
  }
  
  try {
    const targetDate = new Date(date);
    const result = await hasAvailability(restaurant, targetDate, partySize);
    
    if (!result.success) {
      return jsonResponse({ error: result.error }, result.cached ? 429 : 500);
    }
    
    return jsonResponse({
      restaurant,
      date,
      partySize,
      available: result.data,
      source: result.source,
    });
  } catch (err) {
    return jsonResponse({ error: 'Invalid date format' }, 400);
  }
});

// Scheduled CRON handler
const handleScheduled = async (event: ScheduledEvent, env: any, ctx: ExecutionContext) => {
  try {
    const cronTime = new Date(event.scheduledTime);
    const hour = cronTime.getUTCHours();
    const minute = cronTime.getUTCMinutes();

    console.log(`CRON triggered at ${hour}:${minute} UTC`);

    // Wait times refresh (every 10 minutes)
    if (minute % 10 === 0) {
      console.log('Fetching wait times for all parks');
      ctx.waitUntil(
        fetchAllWaitTimes().then(result => {
          if (result.success && result.data) {
            console.log(`Fetched ${result.data.length} wait times from ${result.source}`);
            // In production: Store in Supabase wait_times table
            // await supabase.from('wait_times').insert(result.data)
          } else {
            console.error('Failed to fetch wait times:', result.error);
          }
        })
      );
    }

    // ADR morning pulses (10:55 and 11:00 UTC = 5:55 and 6:00 AM EST, 9:55 and 10:00 AM EDT)
    // Note: UTC times stay the same, but ET changes with DST
    if ((hour === 10 && minute === 55) || (hour === 11 && minute === 0)) {
      console.log('ADR morning pulse - processing eligible trips');
      // In production:
      // 1. Query active trips from database
      // 2. For each trip, check user's dining targets
      // 3. Check dining availability for each target (if endpoint configured)
      // 4. Check throttle (max 4 nudges/day/user)
      // 5. Send Expo push notifications for verified openings
      // 6. Use staggering to avoid spike: batch by user_id hash
      return;
    }

    // LL window checks (every 15m from 13:00-03:00 UTC)
    if (minute % 15 === 0) {
      console.log('LL window check - processing eligible trips');
      // In production:
      // 1. Query active trips from database
      // 2. For each trip, check user's ride targets
      // 3. Fetch current wait times for target rides
      // 4. Compare to historical averages
      // 5. Send alerts if wait times are unusually low
      // 6. Use staggering to avoid spike: batch by user_id hash
      return;
    }

    // Dining availability checks (every 5 minutes during peak hours)
    if (minute % 5 === 0 && hour >= 10 && hour <= 23) {
      console.log('Checking dining availability for active targets');
      // In production:
      // 1. Query all active dining targets across all trips
      // 2. Check availability for each restaurant (if endpoint configured)
      // 3. Compare to previous check
      // 4. Send alerts if new availability detected
      // 5. Store results in dining_availability table
      return;
    }
  } catch (err) {
    console.error('CRON handler error:', err);
    // Don't throw - let other CRONs continue
  }
};

// Main export
export default {
  async fetch(request: Request, env: any, ctx: ExecutionContext): Promise<Response> {
    return router.handle(request, env, ctx).catch((err) => {
      console.error('Router error:', err);
      return jsonResponse({ error: 'Internal server error' }, 500);
    });
  },

  async scheduled(event: ScheduledEvent, env: any, ctx: ExecutionContext): Promise<void> {
    await handleScheduled(event, env, ctx);
  },
};
