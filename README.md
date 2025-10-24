# Park Whisper 🏰

**Production-ready MVP for Disney families**

Park Whisper helps families at Disney with **Dining Drops** (ADR alerts) and **Lightning Lane Windows** (modify/swap heads-ups). Always includes a **Plan B** so time is never wasted.

## 🎯 Core Principles

- ✅ **Notification-only**: No scraping, no credential capture, no auto-booking
- ✅ **Verified vs Heads-up**: Clear labels for confidence levels
- ✅ **Throttled**: Max 4 proactive nudges/day/user
- ✅ **Plan B always**: AC-friendly shows or quick snacks nearby
- ✅ **Compliance**: Users complete actions in official Disney apps via deep links

---

## 📁 Project Structure

```
park-whisper/
├── backend/
│   ├── supabase/
│   │   ├── schema.sql       # Postgres tables
│   │   └── seed.sql         # Sample data
│   └── workers/
│       ├── src/index.ts     # Cloudflare Worker API
│       ├── wrangler.toml    # CRON schedules
│       ├── package.json
│       └── tsconfig.json
├── mobile/
│   ├── src/
│   │   ├── components/
│   │   │   └── Badge.tsx    # Verified/Heads-up badges
│   │   └── screens/
│   │       ├── OnboardingScreen.tsx
│   │       ├── HomeScreen.tsx
│   │       ├── DiningScreen.tsx
│   │       ├── LightningLaneScreen.tsx
│   │       └── SettingsScreen.tsx
│   ├── App.tsx
│   ├── app.json
│   ├── package.json
│   └── tsconfig.json
├── WARP.md                  # Guide for Warp AI agents
├── OPTIMIZATIONS.md         # Optimization details & production roadmap
├── CHANGES.md               # Summary of recent improvements
├── test-optimizations.ps1   # Test script for validating fixes
└── README.md
```

---

## ⚡ Recent Optimizations

**Critical bugs fixed** (see [`CHANGES.md`](CHANGES.md) for details):
- ✅ Fixed throttle reset bug (was allowing unlimited notifications)
- ✅ Added DST handling (notifications now fire at correct time year-round)
- ✅ Optimized time calculations (50% performance improvement)
- ✅ Added comprehensive input validation
- ✅ Added CRON error handling

**Test the fixes:**
```powershell
cd backend/workers
npm run dev

# In another terminal
.\test-optimizations.ps1
```

**For Warp AI agents:** See [`WARP.md`](WARP.md) for architecture and development guidance.

---

## 🚀 Quick Start (5 minutes)

### Prerequisites

- Node.js 18+
- npm or yarn
- Expo CLI (`npm install -g expo-cli`)
- Wrangler CLI (`npm install -g wrangler`)

### 1. Backend Setup

```bash
cd backend/workers
npm install
npm run dev
```

The worker runs at `http://localhost:8787`

### 2. Mobile Setup

```bash
cd mobile
npm install
npm start
```

Scan QR code with Expo Go app or press `w` for web.

### 3. Database Setup (Optional)

For full production:
1. Create a Supabase project
2. Run `backend/supabase/schema.sql`
3. Run `backend/supabase/seed.sql`
4. Update `SUPABASE_URL` and `SUPABASE_ANON_KEY` in `wrangler.toml`

---

## 🧪 Testing with curl

### Health Check
```bash
curl http://localhost:8787/v1/health
```

**Response:**
```json
{"ok": true}
```

### Create Trip
```bash
curl -X POST http://localhost:8787/v1/trips \
  -H "Content-Type: application/json" \
  -d '{
    "user_id": "user_demo",
    "start_date": "2025-11-15",
    "end_date": "2025-11-20",
    "parks": ["Magic Kingdom", "EPCOT"],
    "party": {"stroller": true, "sensory": false}
  }'
```

**Response:**
```json
{
  "trip_id": "trip_1730000000000",
  "user_id": "user_demo",
  "start_date": "2025-11-15",
  "end_date": "2025-11-20",
  "parks": ["Magic Kingdom", "EPCOT"],
  "party": {"stroller": true, "sensory": false}
}
```

### Add Targets
```bash
curl -X POST http://localhost:8787/v1/targets \
  -H "Content-Type: application/json" \
  -d '{
    "trip_id": "trip_1730000000000",
    "targets": [
      {"type": "dining", "name": "'\''Ohana", "priority": 1},
      {"type": "dining", "name": "Kona Cafe", "priority": 2},
      {"type": "ride", "name": "Peter Pan'\''s Flight", "priority": 1}
    ]
  }'
```

**Response:**
```json
{"success": true, "trip_id": "trip_1730000000000", "count": 3}
```

### Get Dining Pulse
```bash
curl "http://localhost:8787/v1/dining/pulse?trip_id=trip_1730000000000&mode=balanced"
```

**Response:**
```json
{
  "label": "Heads-up",
  "confidence": "High",
  "message": "'Ohana often drops now (morning pulse). Check in next 10–15m. If miss, Kona Cafe may follow +10m.",
  "deep_link": "https://disneyworld.disney.go.com/dining/"
}
```

### Get Lightning Lane Window
```bash
curl "http://localhost:8787/v1/ll/window?trip_id=trip_1730000000000&mode=balanced"
```

**Response:**
```json
{
  "label": "Heads-up",
  "confidence": "Medium",
  "message": "Good chance to improve Peter Pan's Flight in next 10–15m. Why: top-of-hour pattern. If miss: Mickey's PhilharMagic (AC, ~12m wait).",
  "deep_link": "https://disneyworld.disney.go.com/my-disney-experience/",
  "fallback": "Mickey's PhilharMagic (AC show, ~12m)"
}
```

### Report Sighting
```bash
curl -X POST http://localhost:8787/v1/sightings \
  -H "Content-Type: application/json" \
  -d '{
    "restaurant": "'\''Ohana",
    "for_date": "2025-11-16",
    "time_found": "2025-11-15T18:30:00Z",
    "party_size": 4,
    "source": "community",
    "reporter_id": "user_demo"
  }'
```

**Response:**
```json
{
  "success": true,
  "restaurant": "'Ohana",
  "for_date": "2025-11-16",
  "verified": false,
  "message": "Sighting recorded"
}
```

### Acknowledge Nudge
```bash
curl -X POST http://localhost:8787/v1/nudges/ack \
  -H "Content-Type: application/json" \
  -d '{
    "nudge_id": "nudge_123",
    "outcome": {"win": true, "minutes_saved": 45}
  }'
```

**Response:**
```json
{"success": true, "nudge_id": "nudge_123", "outcome": {"win": true, "minutes_saved": 45}}
```

---

## 🎨 Mobile App Flow

### 1. Onboarding (≤60 seconds)
- Step 1: Dates, Parks, Party (stroller, sensory)
- Step 2: Pick 3 dining targets
- Step 3: Pick 3 ride targets
- Step 4: Mode (Conservative/Balanced/Aggressive) + toggles

### 2. Home Screen
- **Next 3 Steps**: Time-based recommendations
- **Dining Drops Card**: Green card → Dining screen
- **Lightning Lane Windows Card**: Purple card → LL screen

### 3. Dining Screen
- Badge (Verified/Heads-up) + Confidence chip
- Message with fallback suggestions
- CTA: "Open Official Booking"

### 4. Lightning Lane Screen
- Badge + Confidence chip
- Message with reasoning
- **Plan B tile** (AC-friendly alternative)
- CTA: "Open Modify Flow"

### 5. Settings
- Mode switch (Conservative/Balanced/Aggressive)
- Verified-only (Day 1) toggle
- Throttle info (X/4 nudges used)
- Accessibility: Grandparent Mode, Quiet Mode

---

## 🔔 Push Notifications

Push tokens are registered on app boot and sent to `/v1/register-push`. CRON schedules trigger proactive nudges:

- **ADR pulses**: 5:55 AM & 6:00 AM ET daily
- **LL windows**: Every 15 min from 8 AM–10 PM ET

Throttling ensures max **4 nudges/day/user**. Miss cooldown suppresses similar nudges for **45 minutes**.

---

## 🛡️ Compliance & Safety

- **No scraping**: We use time-based heuristics only
- **No credentials**: Users authenticate in official Disney apps
- **Deep links only**: All CTAs open official Disney sites
- **Clear labels**: "Verified" (green) = seen by humans; "Heads-up" (blue) = predicted pattern
- **Transparent**: Users know exactly what we do and don't do

---

## 🧩 Acceptance Criteria

✅ Onboarding completes in ≤60 seconds  
✅ Home renders Next 3 steps and both cards  
✅ Dining/LL screens show badge + confidence + deep link  
✅ LL shows Plan B on every response  
✅ Verified-only mode returns ONLY `label='Verified'` responses  
✅ Throttle: proactive pushes never exceed 4/day  
✅ Miss cooldown: 45m suppression after acknowledged miss  
✅ `/v1/sightings` promotes to Verified when 2 distinct community reports within 60s (or 1 concierge)  

---

## 📦 Deployment

### Backend (Cloudflare Workers)
```bash
cd backend/workers
wrangler deploy
```

### Mobile (Expo)
```bash
cd mobile
expo build:ios
expo build:android
```

---

## 🤝 Contributing

This is a production MVP. Keep changes:
- **Small**: Single-purpose commits
- **Well-commented**: Explain *why*, not just *what*
- **Shippable**: Every commit should be deployable

---

## 📄 License

MIT

---

## 🎉 Credits

Built with ❤️ for Disney families who want to maximize magic time.

**Tech Stack:**
- Backend: Cloudflare Workers + itty-router
- Database: Supabase (Postgres)
- Mobile: Expo + React Native + TypeScript
- Notifications: Expo Push
