# WARP.md

This file provides guidance to WARP (warp.dev) when working with code in this repository.

## Project Overview

Park Whisper is a production MVP helping Disney families with Dining Drops (ADR alerts) and Lightning Lane Windows (modify/swap opportunities). The system uses **notification-only** architecture—no scraping, no credential capture, no auto-booking. All actions complete in official Disney apps via deep links.

**Core Principles:**
- Notification-only system with clear Verified vs Heads-up labels
- Max 4 proactive nudges/day/user with 45-minute miss cooldown
- Every Lightning Lane response includes a "Plan B" (AC-friendly alternative)
- Time-based heuristics only (no Disney API scraping)

**Tech Stack:**
- Backend: Cloudflare Workers (TypeScript) + itty-router
- Database: Supabase (Postgres)
- Mobile: Expo + React Native + TypeScript
- Notifications: Expo Push Notifications

## Common Development Commands

### Backend (Cloudflare Workers)

```bash
# Navigate to workers directory
cd backend/workers

# Install dependencies
npm install

# Run local dev server (http://localhost:8787)
npm run dev

# Deploy to Cloudflare (production)
npm run deploy

# View live logs
npm run tail
```

### Mobile (Expo/React Native)

```bash
# Navigate to mobile directory
cd mobile

# Install dependencies
npm install

# Start Expo dev server
npm start

# Run on specific platform
npm run android
npm run ios
npm run web
```

### Database (Supabase)

Run SQL files directly in Supabase dashboard SQL editor:
1. Create project at supabase.com
2. Execute `backend/supabase/schema.sql`
3. Execute `backend/supabase/seed.sql` (optional sample data)
4. Update `SUPABASE_URL` and `SUPABASE_ANON_KEY` in `backend/workers/wrangler.toml`

## Architecture Deep Dive

### Backend Flow (Cloudflare Workers)

The backend is a **single Worker** (`backend/workers/src/index.ts`) with two execution modes:
1. **HTTP requests**: REST API handling (itty-router)
2. **CRON triggers**: Scheduled proactive nudges

**Key architectural patterns:**

- **Time-based heuristics**: All predictions use `getETHour()` and `getETMinutes()` helpers to determine patterns (e.g., morning ADR pulse at 5:55-6:15 AM ET, top-of-hour LL windows)
- **In-memory throttling**: `throttleStore` (4 nudges/day/user) and `cooldownStore` (45-minute suppression after miss) use Maps for MVP. In production, migrate to Durable Objects or database.
- **Predictor functions**: `adrPredictor()` and `llPredictor()` return `PredictorResult` with label, confidence, message, deep_link, and optional fallback
- **Mode-based filtering**: 
  - `verified`: Returns ONLY `label='Verified'` responses
  - `balanced`: Returns Heads-up with Medium+ confidence
  - `aggressive`: Returns all predictions including Low confidence

**CRON Schedules** (wrangler.toml):
- ADR pulses: `55 10 * * *` (5:55 AM ET) and `0 11 * * *` (6:00 AM ET)
- LL windows: `*/15 13-23 * * *` and `*/15 0-3 * * *` (every 15 min, 8 AM-10 PM ET)

**API Endpoints:**
- `POST /v1/trips`: Create trip with dates, parks, party info
- `POST /v1/targets`: Add dining/ride targets (max 3 each)
- `GET /v1/dining/pulse`: Get dining drop prediction
- `GET /v1/ll/window`: Get Lightning Lane modify window prediction
- `POST /v1/sightings`: Report community/concierge sighting
- `POST /v1/nudges/ack`: Acknowledge nudge outcome (win/loss triggers cooldown)

### Mobile App Flow (Expo/React Native)

**Navigation Structure** (App.tsx):
- Stack Navigator with 5 screens (no header shown)
- Push notification registration on boot via `expo-notifications`

**Screen Responsibilities:**
- `OnboardingScreen.tsx`: 4-step flow (≤60 seconds) collecting dates, parks, party, targets, mode
- `HomeScreen.tsx`: Displays "Next 3 Steps" + two main cards (Dining Drops, Lightning Lane Windows)
- `DiningScreen.tsx`: Shows ADR prediction with Badge component (Verified/Heads-up) + confidence + deep link CTA
- `LightningLaneScreen.tsx`: Shows LL prediction + **Plan B tile** (always present) + deep link CTA
- `SettingsScreen.tsx`: Mode switch (Conservative/Balanced/Aggressive), Verified-only toggle, throttle info

**Component Design:**
- `Badge.tsx`: Reusable component showing Verified (green) or Heads-up (blue) badge with optional confidence chip (Low/Medium/High)

**API Communication:**
- All screens use `http://localhost:8787` (change to production URL before deploy)
- Trip ID and mode passed via navigation route params
- React hooks (`useEffect`, `useState`) for async data fetching

### Database Schema (Supabase)

**Core Tables:**
- `users`: Stores push_token, email, SMS opt-in
- `trips`: Links to user, stores dates, parks, party (JSONB with stroller/sensory flags)
- `targets`: Dining/ride targets with priority (1=high), window times, meta (JSONB)
- `nudges`: Tracks sent notifications with kind (dining_predictive, dining_verified, ll_window), confidence, outcome (JSONB: win, minutes_saved)
- `sightings`: Community/concierge reports with verification status. **Promotion rule**: 2+ distinct community reports within 60s OR 1 concierge report → `verified=true`
- `catalogs`: Reference data for parks, rides, restaurants, shows, snacks (with AC flags)
- `reporters`: Trust scoring for community contributors (0.2-0.95 range, last_10_hits/misses)

**Enums:**
- `target_type`: dining | ride
- `nudge_kind`: dining_predictive | dining_verified | ll_window
- `confidence_level`: Low | Medium | High
- `sighting_source`: community | concierge
- `catalog_type`: park | ride | restaurant | show | snack

**Indexes:** Optimized for trip queries, target lookups, sighting aggregation by restaurant+date

## Acceptance Criteria (Critical Behaviors)

When modifying code, ensure these behaviors remain intact:
- Onboarding completes in ≤60 seconds (4 steps, minimal input)
- LL responses **always** include Plan B fallback (AC-friendly show or snack)
- Verified-only mode returns ONLY `label='Verified'` responses (no Heads-up predictions)
- Throttle never exceeds 4 proactive nudges/day/user
- Miss cooldown: 45-minute suppression after acknowledged miss (`outcome.win=false`)
- Sighting promotion: 2+ distinct community reports within 60s OR 1 concierge → Verified
- Deep links open official Disney sites (no in-app booking flows)

## Development Workflow

### Making Changes

1. **Backend changes**: Edit `backend/workers/src/index.ts`, test locally with `npm run dev`, verify endpoints with curl (see README examples)
2. **Mobile changes**: Edit screens/components, test with `npm start` + Expo Go
3. **Database changes**: Update `schema.sql`, re-run in Supabase dashboard, test migrations

### Testing

**Backend:**
Use curl to test endpoints locally (see README for examples). Example:
```bash
curl http://localhost:8787/v1/health
curl "http://localhost:8787/v1/dining/pulse?trip_id=trip_123&mode=balanced"
```

**Mobile:**
Run Expo dev server and test on physical device via Expo Go or web preview (`npm run web`)

**No formal test framework**: Manual testing via API calls and UI interaction

### Deployment

**Backend:**
```bash
cd backend/workers
wrangler deploy
```

**Mobile:**
```bash
cd mobile
expo build:ios
expo build:android
```

## Code Style and Patterns

- **TypeScript**: Strict mode enabled in both backend and mobile
- **Comments**: Explain *why*, not *what* (e.g., "// Promotes to Verified when 2+ reports within 60s")
- **Single-purpose commits**: Small, deployable changes
- **Error handling**: Return JSON errors with CORS headers (`jsonResponse()` helper)
- **CORS**: All backend responses include `Access-Control-Allow-Origin: *` for dev (restrict in production)
- **Time calculations**: Use ET (Eastern Time) helpers for all Disney-related logic
- **Route params**: Mobile screens receive `trip_id` and `mode` via navigation params

## Important Constraints

- **No scraping**: Never add Disney API scraping, park hours scraping, or reservation checking
- **No credential storage**: Never store Disney account credentials
- **No auto-booking**: All booking actions happen in official Disney apps via deep links
- **Throttle limits**: Hardcoded at 4 nudges/day (do not increase without user consent)
- **Cooldown duration**: 45 minutes after miss (do not shorten)
- **Verified promotion**: Requires 2+ distinct community reports within 60s OR 1 concierge (do not loosen)

## Windows-Specific Notes

This codebase is developed on Windows with PowerShell:
- Use `Get-ChildItem` instead of `ls` in PowerShell commands
- File paths use backslashes (`\`) but code uses forward slashes (`/`)
- Expo and Wrangler CLIs work identically on Windows
- For WSL users: Run backend in WSL, mobile in Windows (Expo requires Windows for Android Studio)

## Recent Optimizations

The backend has been optimized for production readiness. See `OPTIMIZATIONS.md` for full details:

**Critical fixes applied:**
- ✅ Fixed throttle reset bug (was broken due to module-level initialization)
- ✅ Added DST handling (EDT vs EST detection for accurate notification timing)
- ✅ Optimized time calculations (50% reduction in timezone conversions)
- ✅ Added comprehensive input validation to all API endpoints
- ✅ Added CRON error handling to prevent cascade failures

**Still needed for production:**
- Migrate in-memory throttle/cooldown to Durable Objects or Supabase
- Add rate limiting to API endpoints
- Implement CRON staggering (avoid 6 AM spike)
- Connect Supabase SDK for database queries
- Implement verified-only mode with real sighting queries
- Implement sighting promotion logic (2+ reports within 60s)

Refer to `OPTIMIZATIONS.md` for implementation guides and code examples.
