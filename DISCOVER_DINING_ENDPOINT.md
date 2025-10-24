# 🔍 Discovering Disney's Dining API Endpoint

## Step-by-Step Guide (15 Minutes)

Follow these instructions **exactly** to find Disney's real dining availability API.

---

## 🛠️ Prerequisites

- Google Chrome or Microsoft Edge
- Access to https://disneyworld.disney.go.com/dining/

---

## 📋 Step 1: Open DevTools

1. Open **Chrome** or **Edge**
2. Go to: https://disneyworld.disney.go.com/dining/
3. Press **F12** to open DevTools (or right-click → Inspect)
4. Click the **Network** tab at the top
5. **Important**: Click the 🚫 icon to clear all previous requests

---

## 📋 Step 2: Filter for API Calls

In the Network tab:
1. Look for the filter box (says "Filter")
2. Type: `fetch/xhr` or click the **Fetch/XHR** button
3. This will show only API calls, not images/CSS

**Your screen should look like this:**
```
Network Tab
┌─────────────────────────────────────┐
│ [x] Clear  [Filter: Fetch/XHR]     │
├─────────────────────────────────────┤
│ (empty - waiting for requests)      │
└─────────────────────────────────────┘
```

---

## 📋 Step 3: Search for a Restaurant

Now trigger the API call:

1. In the Disney website (not DevTools), find the search box
2. Type: **'Ohana** (or "Be Our Guest" or "Space 220")
3. Select a date: **60 days from today** (ADRs open 60 days out)
4. Set party size: **4**
5. Click **"Find a Table"** or **"Check Availability"**

**⏳ Wait 2-5 seconds for the page to load...**

---

## 📋 Step 4: Find the API Call

In the Network tab, you should now see several requests. Look for one that:

### Option A: Look for these keywords in the "Name" column:
- `dining`
- `availability`
- `search`
- `restaurant`
- `finder`
- `api`

### Option B: Look for URLs containing:
- `disneyworld.disney.go.com/...`
- Any URL with `dining` or `availability`

**Common patterns:**
```
✅ https://disneyworld.disney.go.com/dining/api/...
✅ https://disneyworld.disney.go.com/finder/...
✅ https://api.wdpro.disney.go.com/...
```

---

## 📋 Step 5: Inspect the Request

1. **Click on** the request that looks like an API call
2. A panel will open on the right
3. Look at the **Headers** tab (should be selected by default)

You should see:
```
General
  Request URL: [THIS IS WHAT WE NEED!]
  Request Method: GET or POST
  Status Code: 200 OK

Request Headers:
  Accept: application/json
  ...
```

---

## 📋 Step 6: Examine the Request Details

### Check Request URL
**Example of what you're looking for:**
```
https://disneyworld.disney.go.com/dining-availability/api/search
?restaurantId=90002605
&date=2025-12-15
&partySize=4
```

### Check Request Method
- **GET**: Parameters in URL (easier)
- **POST**: Parameters in body (need to check "Payload" tab)

### If POST, check the Payload tab
Click **Payload** tab to see the body:
```json
{
  "restaurantId": "90002605",
  "date": "2025-12-15",
  "partySize": 4
}
```

---

## 📋 Step 7: Check the Response

1. Click the **Response** tab (next to Headers)
2. You should see JSON data

**Good response example:**
```json
{
  "availabilities": [
    {
      "time": "18:00:00",
      "partySize": 4,
      "available": true
    },
    {
      "time": "18:30:00",
      "partySize": 4,
      "available": false
    }
  ]
}
```

**Or maybe:**
```json
{
  "offers": [...],
  "availability": [...],
  "times": [...]
}
```

---

## 📋 Step 8: Copy the Request as cURL

1. **Right-click** on the request in the Network tab
2. Select **Copy** → **Copy as cURL (bash)**
3. Paste into a text editor

**You'll get something like:**
```bash
curl 'https://disneyworld.disney.go.com/dining-availability/api/search?restaurantId=90002605&date=2025-12-15&partySize=4' \
  -H 'accept: application/json' \
  -H 'accept-language: en-US,en;q=0.9' \
  -H 'cookie: ...' \
  -H 'referer: https://disneyworld.disney.go.com/dining/' \
  -H 'user-agent: Mozilla/5.0 ...'
```

**Extract the important parts:**
- **URL**: `https://disneyworld.disney.go.com/dining-availability/api/search`
- **Parameters**: `restaurantId`, `date`, `partySize`
- **Headers**: `accept`, `referer`, `user-agent`

---

## 📋 Step 9: Find the Restaurant ID

You need to map restaurant names to their IDs.

### Method 1: Look in the URL
If the URL shows `restaurantId=90002605`, that's 'Ohana's ID.

### Method 2: Check another request
Look for a request that lists all restaurants:
- Might be called `restaurants`, `entities`, or `search`
- Should return JSON with restaurant names and IDs

### Method 3: Try multiple restaurants
Repeat Steps 3-8 for different restaurants:
- 'Ohana
- Be Our Guest
- Space 220
- Cinderella's Royal Table

Each time, note the `restaurantId` parameter.

---

## 📋 Step 10: Document Your Findings

Create a file with your discoveries:

```
# Disney Dining API Discovery Results

## Endpoint
URL: https://disneyworld.disney.go.com/[FILL IN]
Method: GET or POST

## Parameters
- restaurantId: string (e.g., "90002605")
- date: string (YYYY-MM-DD)
- partySize: number (1-20)

## Response Structure
{
  "availabilities": [
    {
      "time": "18:00:00",
      "available": true
    }
  ]
}

## Restaurant IDs Found
- 'Ohana: [FILL IN]
- Be Our Guest: [FILL IN]
- Space 220: [FILL IN]
```

---

## 📋 Step 11: Test with cURL

Before updating the code, test if the endpoint works:

```bash
curl "https://disneyworld.disney.go.com/[YOUR_ENDPOINT]?restaurantId=[ID]&date=2025-12-15&partySize=4" \
  -H "Accept: application/json" \
  -H "Referer: https://disneyworld.disney.go.com/dining/" \
  -H "User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
```

**If you get JSON back, you're golden! 🎉**

---

## 📋 Step 12: Update the Code

Once you have the endpoint, update `backend/workers/src/scrapers/dining.ts`:

### Find these sections and replace:

#### 1. Update RESTAURANT_IDS (Line 35)
```typescript
const RESTAURANT_IDS: Record<string, string> = {
  "'Ohana": '90002605', // Replace with real ID
  "Be Our Guest": '16660079', // Replace with real ID
  "Space 220": '18509020', // Replace with real ID
  // Add more as you discover them
};
```

#### 2. Update DisneyDiningResponse interface (Line 44)
```typescript
interface DisneyDiningResponse {
  availabilities: Array<{
    time: string;
    available: boolean;
  }>;
  // Add other fields you see in the response
}
```

#### 3. Update the endpoint URL (Line 95)
```typescript
// Replace PLACEHOLDER_ENDPOINT with real URL
const url = `https://disneyworld.disney.go.com/dining-availability/api/search?` +
  `restaurantId=${restaurantId}&` +
  `date=${dateStr}&` +
  `partySize=${partySize}`;
```

---

## 🎯 What If...

### ❓ I can't find any API calls
**Try:**
- Clear cache (Ctrl+Shift+Delete) and reload page
- Try a different browser (Chrome vs Edge)
- Check the "All" tab in Network, not just "Fetch/XHR"
- Try searching for a very popular restaurant (Be Our Guest)

### ❓ The API requires authentication
**Check:**
- Do you need to be logged in to Disney's site?
- Look for `Authorization` header in the request
- If auth is required, scraping won't work easily

### ❓ I see multiple API calls
**Choose:**
- The one that returns JSON (not HTML)
- The one with `availability` or `dining` in the name
- The one that responds AFTER you click "Find a Table"

### ❓ The response is empty
**Possible reasons:**
- Try a date further out (60 days from today)
- Try a different restaurant
- Try different party size (2 or 4)

### ❓ I still can't figure it out
**Alternative approach:**
1. Use pattern-based predictions for now (already working!)
2. Add community sighting verification (users report openings)
3. Consider partnering with Mouse Dining for their data
4. Wait for Disney to release an official API (unlikely)

---

## ✅ Success Checklist

- [ ] Found API endpoint URL
- [ ] Confirmed it returns JSON
- [ ] Identified parameters (restaurantId, date, partySize)
- [ ] Found at least 3 restaurant IDs
- [ ] Tested with cURL and got valid response
- [ ] Updated `dining.ts` with real endpoint
- [ ] Updated RESTAURANT_IDS with real IDs
- [ ] Updated DisneyDiningResponse interface
- [ ] Tested with `test-realtime-data.ps1`

---

## 📞 Need Help?

If you're stuck after following this guide:

1. **Screenshot** the Network tab showing all requests
2. **Copy** the cURL of the most promising request
3. **Share** the JSON response you're seeing
4. I can help you identify the right endpoint!

---

## 🚀 After Discovery

Once you've updated the code:

```powershell
# Test the dining endpoint
cd backend\workers
npm run dev

# In another terminal
.\test-realtime-data.ps1
```

You should see:
```
Test 6: Check Dining Availability
✅ Dining availability checked!
   Restaurant: 'Ohana
   Available slots: 3
```

---

**Good luck! This is the last piece of the puzzle.** 🧩

Once you have this, you'll have **full real-time data** for both wait times AND dining! 🎉
