# Disney Dining Availability Endpoint - DISCOVERED ✅

**Date:** October 24, 2025  
**Status:** Functional endpoint discovered and implemented

## Endpoint Details

### Base Endpoint
```
GET https://disneyworld.disney.go.com/dine-res/api/availability/{partySize}/{dateRange}
```

### Parameters
- `partySize`: Number (e.g., `2`, `4`)
- `dateRange`: Date range in format `YYYY-MM-DD,YYYY-MM-DD`
- `facilityId`: Restaurant ID (query parameter)
- `entityType`: Always `restaurant` (query parameter)

### Example
```
GET https://disneyworld.disney.go.com/dine-res/api/availability/2/2025-10-30,2025-10-30?facilityId=18069632&entityType=restaurant
```

## Authentication

**Required:** Bearer token

```http
Authorization: BEARER eyJraWQiOiJndWVzdGNvbnRyb2xsZXItLTE2MjAxOTM1NDQi...
```

### Token Characteristics
- Guest tokens (no login required)
- Expiration: ~24 hours
- Can be obtained from browser session

### Required Headers
```http
Authorization: BEARER {token}
User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36...
Accept: application/json
Referer: https://disneyworld.disney.go.com/dine-res/reservation
Origin: https://disneyworld.disney.go.com
```

## Response Structure

```json
{
  "restaurants": {
    "2025-10-30": [
      {
        "enterpriseMealPeriodId": "18394777",
        "mealPeriodType": "Lunch",
        "mealPeriodName": "Tiffins Restaurant Lunch",
        "startTime": "11:30:00",
        "endTime": "15:55:00",
        "cuisine": "American",
        "serviceStyle": "A la Carte",
        "experienceType": "Signature Dining",
        "offersByAccessibility": [
          {
            "accessibilityLevel": "GENERAL",
            "offers": [
              {
                "offerId": "4d0b76a5-a082-de91-61b5-6cfefff8bc94:82",
                "time": "11:35:00",
                "label": "11:35 AM"
              },
              {
                "offerId": "4d0b76a5-a082-de91-61b5-6cfefff8bc94:83",
                "time": "11:55:00",
                "label": "11:55 AM"
              }
            ]
          }
        ]
      }
    ]
  },
  "statusCode": 200
}
```

## Known Restaurant IDs

| Restaurant | ID | Status |
|------------|-----|--------|
| Tiffins Restaurant | 18069632 | ✅ Verified |
| 'Ohana | 90002605 | ⚠️ Needs verification |
| Be Our Guest | ? | 🔍 To be discovered |
| Space 220 | ? | 🔍 To be discovered |
| Cinderella's Royal Table | ? | 🔍 To be discovered |

### How to Find More IDs
1. Navigate to https://disneyworld.disney.go.com/dining/
2. Search for a restaurant
3. Open DevTools → Network tab
4. Look for requests to `/dine-res/api/dine-detail/{id}?entityType=restaurant`
5. The `{id}` is the restaurant ID

## Implementation Status

### ✅ Completed
- [x] Endpoint discovered and documented
- [x] Response structure mapped
- [x] Scraper implementation in `backend/workers/src/scrapers/dining.ts`
- [x] Rate limiting implemented (5 min per restaurant)
- [x] Error handling for auth failures
- [x] Cache mechanism (5 min TTL)

### ⚠️ Needs Production Setup
- [ ] Token refresh mechanism
- [ ] Environment variable for `DISNEY_BEARER_TOKEN`
- [ ] Headless browser auth (optional)
- [ ] Additional restaurant ID discovery
- [ ] Monitoring for API changes

## Usage Example

```typescript
import { checkDiningAvailability } from './scrapers/dining';

// Check availability for Tiffins on December 15
const result = await checkDiningAvailability(
  "Tiffins",
  new Date("2025-12-15"),
  2  // party size
);

if (result.success) {
  console.log(`Found ${result.data.length} available time slots:`);
  result.data.forEach(slot => {
    console.log(`  - ${slot.time}`);
  });
} else {
  console.error(`Error: ${result.error}`);
}
```

## API Endpoints

```http
GET /v1/dining/check?restaurant=Tiffins&date=2025-12-15
GET /v1/dining/available?restaurant=Tiffins&date=2025-12-15
```

## Rate Limiting & Best Practices

1. **Rate Limits:**
   - Max 1 request per restaurant per 5 minutes
   - Responses cached for 5 minutes
   
2. **Authentication:**
   - Store bearer token securely in environment variables
   - Implement refresh mechanism for production
   
3. **Error Handling:**
   - 401: Token expired → refresh token
   - 429: Rate limited → wait and retry with exponential backoff
   - 500: Disney API error → log and alert

## Notes & Caveats

- ⚠️ **Unofficial API**: Disney can change this endpoint at any time
- ⚠️ **Bot Protection**: Heavy bot protection on the frontend (Akamai)
- ⚠️ **Token Management**: Tokens expire, need refresh strategy
- ✅ **Guest Access**: No Disney account login required for basic queries
- ✅ **Real-time Data**: Returns actual availability from Disney's reservation system

## Next Steps for Production

1. **Set up token management:**
   ```bash
   # In wrangler.toml
   [vars]
   DISNEY_BEARER_TOKEN = "your-token"
   ```

2. **Test the implementation:**
   ```bash
   cd backend/workers
   npm run dev
   curl "http://localhost:8787/v1/dining/check?restaurant=Tiffins&date=2025-12-15"
   ```

3. **Monitor for changes:**
   - Set up alerting if API structure changes
   - Log all API errors for analysis
   - Consider fallback to third-party APIs (MouseDining, Touring Plans)

## Alternative Approaches

If direct API access becomes problematic:

1. **Headless Browser (Puppeteer)**
   - More reliable but slower
   - Bypasses bot protection
   - Auto-handles authentication

2. **Third-party APIs**
   - MouseDining API
   - Touring Plans API
   - More expensive but stable

3. **Community Reporting**
   - Focus on user-submitted sightings
   - Lower accuracy but no scraping concerns
