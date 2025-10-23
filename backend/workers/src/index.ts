/**
 * Park Whisper Cloudflare Worker
 * Production-ready MVP for Disney families
 */

import { Router, error, json } from 'itty-router';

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
const throttleStore = new Map<string, number>(); // user_id -> count today
const cooldownStore = new Map<string, number>(); // "user_id:kind" -> timestamp
const lastResetDate = new Date().toDateString();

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

// Helper: Reset throttle daily
const resetThrottleIfNeeded = () => {
  const today = new Date().toDateString();
  if (today !== lastResetDate) {
    throttleStore.clear();
  }
};

// Helper: Check throttle (max 4 nudges/day/user)
const canSendNudge = (userId: string): boolean => {
  resetThrottleIfNeeded();
  const count = throttleStore.get(userId) || 0;
  return count < 4;
};

// Helper: Increment throttle
const incrementThrottle = (userId: string) => {
  resetThrottleIfNeeded();
  const count = throttleStore.get(userId) || 0;
  throttleStore.set(userId, count + 1);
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

// Helper: Get current ET hour
const getETHour = (): number => {
  const now = new Date();
  const etOffset = -5; // EST (adjust for DST if needed)
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const etTime = new Date(utc + 3600000 * etOffset);
  return etTime.getHours();
};

// Helper: Get current ET minutes
const getETMinutes = (): number => {
  const now = new Date();
  const etOffset = -5;
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const etTime = new Date(utc + 3600000 * etOffset);
  return etTime.getMinutes();
};

/**
 * ADR Predictor
 * Heuristics for dining reservation drops
 */
const adrPredictor = (targets: Target[], mode: Mode): PredictorResult | null => {
  const hour = getETHour();
  const minute = getETMinutes();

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
const llPredictor = (targets: Target[], mode: Mode): PredictorResult | null => {
  const hour = getETHour();
  const minute = getETMinutes();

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
  const { user_id, start_date, end_date, parks, party } = await req.json();
  // In production: INSERT into trips table via Supabase
  // For MVP, return mock trip_id
  const trip_id = `trip_${Date.now()}`;
  return jsonResponse({ trip_id, user_id, start_date, end_date, parks, party });
});

// POST /v1/targets
router.post('/v1/targets', async (req) => {
  const { trip_id, targets } = await req.json();
  // In production: upsert targets table (max 3 dining + 3 rides)
  // For MVP, acknowledge
  return jsonResponse({ success: true, trip_id, count: targets.length });
});

// GET /v1/next3
router.get('/v1/next3', async (req) => {
  const url = new URL(req.url);
  const tripId = url.searchParams.get('trip_id');
  
  // Generate next 3 recommended actions
  const now = new Date();
  const etHour = getETHour();
  const next3 = [
    `${etHour}:${String(getETMinutes() + 5).padStart(2, '0')} — Check dining pulse`,
    `${etHour}:${String(getETMinutes() + 20).padStart(2, '0')} — Review LL windows`,
    `${etHour + 1}:00 — Top-of-hour LL check`,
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

// Scheduled CRON handler
const handleScheduled = async (event: ScheduledEvent, env: any, ctx: ExecutionContext) => {
  const cronTime = new Date(event.scheduledTime);
  const hour = cronTime.getUTCHours();
  const minute = cronTime.getUTCMinutes();

  console.log(`CRON triggered at ${hour}:${minute} UTC`);

  // ADR morning pulses (10:55 and 11:00 UTC = 5:55 and 6:00 AM ET)
  if ((hour === 10 && minute === 55) || (hour === 11 && minute === 0)) {
    console.log('ADR morning pulse - processing eligible trips');
    // In production: query active trips, check throttle, send Expo pushes
    return;
  }

  // LL window checks (every 15m from 13:00-03:00 UTC)
  if (minute % 15 === 0) {
    console.log('LL window check - processing eligible trips');
    // In production: query active trips, check throttle, send Expo pushes
    return;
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
