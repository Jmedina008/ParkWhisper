# Disney API Research & Endpoints

## ⚠️ Important Disclaimers

1. **No Official API**: Disney does not provide a public API for developers
2. **Reverse-Engineered**: These endpoints are discovered by monitoring Disney's own website/app traffic
3. **Subject to Change**: Disney can modify these endpoints at any time without notice
4. **Terms of Service**: Using these endpoints may violate Disney's TOS - use at your own risk
5. **Rate Limiting**: Be respectful - limit requests to avoid impacting Disney's services

---

## 🍽️ Dining Availability API

### Endpoint Structure
Disney's dining availability is checked through their reservation system. The exact endpoints vary but typically follow patterns like:

```
Base: https://disneyworld.disney.go.com/

Potential endpoints (need verification):
- /dining-availability/api/
- /finder/api/v1/explorer-service/dining-availability/
- /dining-reservation/
```

### Parameters Needed
- `date` - Target date (YYYY-MM-DD)
- `partySize` - Number of guests (1-20)
- `restaurantId` - Disney's internal restaurant ID
- `mealPeriod` - breakfast, lunch, dinner (optional)

### Response Format (Typical)
```json
{
  "availabilities": [
    {
      "time": "18:00:00",
      "partySize": 4,
      "available": true
    }
  ]
}
```

### Restaurant IDs (Examples - Need to Map All)
- 'Ohana: TBD (need to capture from actual requests)
- Be Our Guest: TBD
- Space 220: TBD
- Cinderella's Royal Table: TBD

**TODO**: Capture actual IDs by monitoring network traffic when searching for restaurants

---

## 🎢 Wait Times API

### Endpoint Options

#### Option 1: Official My Disney Experience App
The mobile app makes API calls to:
```
Base: https://api.wdpro.disney.go.com/

Endpoints:
- /facility-service/attractions/{parkId}
- /explorer-service/public/wait-times/{parkId}
```

#### Option 2: Third-Party Aggregators
Several services aggregate Disney wait times:
- **Thrill Data**: Has documented APIs (https://queue-times.com/parks/7/queue_times.json)
- **Touring Plans**: Provides wait time data (requires API key)
- **Mouse Wait**: Historical data available

#### Option 3: Disney Website Scraping
Parse the public park pages:
```
https://disneyworld.disney.go.com/attractions/magic-kingdom/
```

### Data Points Available
- Attraction name
- Current wait time (minutes)
- Status (Operating, Closed, Down)
- FastPass/Lightning Lane availability
- Park location
- Last updated timestamp

---

## 🔧 Implementation Strategy

### Phase 1: Use Third-Party APIs First (Lower Risk)
**Rationale**: Some services provide cleaned wait time data with permission

1. **Queue-Times.com** (Thrill Data)
   - Free tier available
   - JSON API: `https://queue-times.com/parks/{parkId}/queue_times.json`
   - Disney World parks: 7, 8, 9, 10 (Magic Kingdom, EPCOT, Hollywood Studios, Animal Kingdom)
   - **Pros**: Legal, stable, no rate limit concerns
   - **Cons**: May have slight delay vs Disney's official data

2. **Touring Plans API**
   - Paid tier ($10/month)
   - More comprehensive data
   - **Pros**: Historical data, crowd predictions
   - **Cons**: Cost, requires API key

### Phase 2: Reverse-Engineer Disney APIs (Higher Value)
**For dining availability specifically** (no good third-party alternatives):

1. **Manual Discovery Process**:
   ```powershell
   # Open browser DevTools
   # Navigate to https://disneyworld.disney.go.com/dining/
   # Search for a restaurant
   # Monitor Network tab for XHR requests
   # Copy as cURL, convert to fetch()
   ```

2. **Key Headers to Include**:
   ```typescript
   headers: {
     'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
     'Accept': 'application/json',
     'Referer': 'https://disneyworld.disney.go.com/',
     'Origin': 'https://disneyworld.disney.go.com',
     'Accept-Language': 'en-US,en;q=0.9'
   }
   ```

3. **Rate Limiting**:
   - Max 1 request per restaurant per 5 minutes
   - Max 10 concurrent requests
   - Exponential backoff on errors

---

## 📊 Data Storage Strategy

### Database Tables Needed

```sql
-- Wait times snapshot
CREATE TABLE wait_times (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attraction_name TEXT NOT NULL,
  park TEXT NOT NULL,
  wait_minutes INTEGER,
  status TEXT, -- 'Operating', 'Closed', 'Down'
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  source TEXT DEFAULT 'queue-times' -- Track data source
);

-- Dining availability snapshot
CREATE TABLE dining_availability (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_name TEXT NOT NULL,
  date DATE NOT NULL,
  time TIME NOT NULL,
  party_size INTEGER NOT NULL,
  available BOOLEAN NOT NULL,
  checked_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for fast queries
CREATE INDEX idx_wait_times_attraction ON wait_times(attraction_name, timestamp DESC);
CREATE INDEX idx_dining_avail ON dining_availability(restaurant_name, date, checked_at DESC);
```

---

## 🚨 Error Handling & Resilience

### Common Issues & Solutions

1. **Rate Limiting by Disney**
   - Solution: Exponential backoff, rotate user agents
   - Fallback: Use cached data from last successful fetch

2. **Endpoint Changes**
   - Solution: Multiple endpoint strategies, try each in sequence
   - Fallback: Pattern-based predictions (current system)

3. **Authentication Required**
   - Solution: Don't store user credentials, use public endpoints only
   - Fallback: Community sighting reports

4. **Legal Cease & Desist**
   - Solution: Immediate switch to third-party APIs only
   - Fallback: Pattern-based predictions with community verification

---

## 📝 Next Steps

1. ✅ Set up Thrill Data API for wait times (low-hanging fruit)
2. ⏳ Manually capture Disney dining API endpoints
3. ⏳ Build scraper with proper rate limiting
4. ⏳ Test with small dataset before scaling
5. ⏳ Monitor for errors and endpoint changes

---

## 🔗 Useful Resources

- **Queue-Times Documentation**: https://queue-times.com/pages/api
- **Mouse Dining Architecture**: (Reverse-engineer by watching their network calls)
- **Disney API Community**: Reddit r/WaltDisneyWorld has developers who share findings
- **Legal Precedent**: hiQ Labs v. LinkedIn (web scraping public data is generally legal)

---

**Last Updated**: 2025-10-23
**Status**: Research phase - ready to implement
