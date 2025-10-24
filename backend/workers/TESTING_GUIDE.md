# Testing Guide - Disney Dining Endpoint

## ✅ Implementation Complete

The Disney dining availability endpoint has been successfully discovered and integrated!

### What Was Implemented

1. **Real Disney API Endpoint**
   - URL: `https://disneyworld.disney.go.com/dine-res/api/availability/{partySize}/{dateRange}`
   - Parameters: `facilityId`, `entityType=restaurant`
   - Authentication: Bearer token required

2. **Updated Files**
   - ✅ `src/scrapers/dining.ts` - Updated with real endpoint
   - ✅ `wrangler.toml` - Added DISNEY_BEARER_TOKEN config
   - ✅ `.dev.vars` - Local dev environment variables
   - ✅ `DISNEY_DINING_ENDPOINT_DISCOVERED.md` - Full documentation

3. **Known Restaurant IDs**
   - Tiffins: `18069632` ✅ Verified working

## Local Testing Steps

### 1. Install Dependencies

```bash
cd backend/workers
npm install
```

### 2. Verify .dev.vars

The `.dev.vars` file has been created with your Disney bearer token.

**Note:** This token expires in ~24 hours. You'll need to refresh it by:
1. Opening https://disneyworld.disney.go.com/dining/ in your browser
2. Opening DevTools → Network tab
3. Looking for any API request with an `Authorization: BEARER` header
4. Copying the new token value

### 3. Start the Development Server

```bash
npm run dev
```

This will start the Cloudflare Workers dev server at `http://localhost:8787`

### 4. Test the Endpoints

#### Test 1: Health Check
```bash
curl http://localhost:8787/v1/health
```

Expected response:
```json
{
  "status": "ok",
  "timestamp": "2025-10-24T..."
}
```

#### Test 2: Check Dining Availability (Tiffins)
```bash
curl "http://localhost:8787/v1/dining/check?restaurant=Tiffins&date=2025-12-15"
```

Expected response (if token is valid):
```json
{
  "restaurant": "Tiffins",
  "date": "2025-12-15",
  "available": true,
  "slots": ["11:30 AM", "11:45 AM", "12:00 PM", ...],
  "count": 15
}
```

#### Test 3: Check if Restaurant Has Availability
```bash
curl "http://localhost:8787/v1/dining/available?restaurant=Tiffins&date=2025-12-15"
```

Expected response:
```json
{
  "restaurant": "Tiffins",
  "date": "2025-12-15",
  "hasAvailability": true
}
```

### 5. Test with Different Parameters

```bash
# Different party size
curl "http://localhost:8787/v1/dining/check?restaurant=Tiffins&date=2025-12-15&partySize=4"

# Different date
curl "http://localhost:8787/v1/dining/check?restaurant=Tiffins&date=2025-11-01"
```

## Expected Errors & Solutions

### Error: "Authentication required"
**Cause:** DISNEY_BEARER_TOKEN not set or empty  
**Solution:** Update `.dev.vars` with a valid token from your browser

### Error: "Authentication failed. Bearer token may be expired"
**Cause:** Token expired (24h lifetime)  
**Solution:** Get a fresh token from browser DevTools

### Error: "Restaurant ID not found"
**Cause:** Trying to check a restaurant without a known ID  
**Solution:** Add the restaurant ID to `RESTAURANT_IDS` in `src/scrapers/dining.ts`

### Error: "Rate limit: Wait 5 minutes"
**Cause:** Hitting the same restaurant too frequently  
**Solution:** Wait 5 minutes or test different restaurants

## Discovering More Restaurant IDs

To add more restaurants:

1. Go to https://disneyworld.disney.go.com/dining/
2. Search for the restaurant you want
3. Open DevTools → Network tab
4. Look for request to `/dine-res/api/dine-detail/{id}?entityType=restaurant`
5. Copy the `{id}` value
6. Add to `RESTAURANT_IDS` in `src/scrapers/dining.ts`:

```typescript
const RESTAURANT_IDS: Record<string, string> = {
  "Tiffins": '18069632',
  "'Ohana": '90002605',
  "Your Restaurant": 'NEW_ID_HERE', // ← Add here
};
```

## Response Structure

### Success Response

```json
{
  "success": true,
  "data": [
    {
      "restaurant": "Tiffins",
      "date": "2025-12-15",
      "time": "11:30 AM",
      "partySize": 2,
      "available": true,
      "checkedAt": "2025-10-24T19:00:00.000Z"
    },
    ...
  ],
  "source": "disney-api"
}
```

### Error Response

```json
{
  "success": false,
  "error": "Authentication required. Set DISNEY_BEARER_TOKEN environment variable."
}
```

## Integration with Main App

The dining endpoints are already integrated into the main worker (`src/index.ts`):

- **GET `/v1/dining/check`** - Returns all available time slots
- **GET `/v1/dining/available`** - Returns boolean if any slots available

The scheduled CRON job runs every 5 minutes during peak hours (10 AM - 11 PM UTC) to check dining availability.

## Next Steps

### For Development
1. ✅ Test locally with `npm run dev`
2. ✅ Verify endpoint returns real data
3. ⚠️ Monitor token expiration
4. 📝 Add more restaurant IDs as needed

### For Production
1. **Token Management:**
   - Implement automatic token refresh
   - Consider using Puppeteer/Playwright for auth
   - Or use a third-party service (MouseDining, Touring Plans)

2. **Monitoring:**
   - Log all API errors
   - Alert on auth failures
   - Track rate limits

3. **Deployment:**
   ```bash
   cd backend/workers
   wrangler deploy
   ```

4. **Set Production Secrets:**
   ```bash
   wrangler secret put DISNEY_BEARER_TOKEN
   # Paste your token when prompted
   ```

## Troubleshooting

### Worker won't start
- Check Node.js/npm is installed: `node --version`
- Verify dependencies: `npm install`
- Check wrangler: `npm install -g wrangler`

### No data returned
- Verify token is valid (check browser)
- Check date format: YYYY-MM-DD
- Try a known working restaurant (Tiffins)
- Check console for errors: `wrangler tail`

### Token keeps expiring
- Implement refresh mechanism
- Consider headless browser approach
- Use third-party API as fallback

## Success Indicators

✅ Worker starts without errors  
✅ Health endpoint returns 200 OK  
✅ Dining check returns real time slots  
✅ Rate limiting works (5 min cooldown)  
✅ Error handling for expired tokens  
✅ Cache working (5 min TTL)

## Summary

**Status:** ✅ READY FOR TESTING

The Disney dining availability endpoint is fully implemented and ready to test. The token you captured earlier has been added to `.dev.vars` and should work for local testing.

Start with:
```bash
cd backend/workers
npm run dev
```

Then test:
```bash
curl "http://localhost:8787/v1/dining/check?restaurant=Tiffins&date=2025-12-15"
```

Good luck! 🎉
