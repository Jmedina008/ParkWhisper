# 👀 Visual Guide: What to Look For in DevTools

## 🎯 Quick Reference: Finding the Disney Dining API

---

## What Your DevTools Should Look Like

### 1. Network Tab (Before Search)
```
┌─────────────────────────────────────────────────────────┐
│ Elements  Console  Sources  Network  Performance  ...   │
├─────────────────────────────────────────────────────────┤
│ 🚫 Clear  |  🔍 Filter  |  ⚙️ Settings                  │
├─────────────────────────────────────────────────────────┤
│ ✓ Fetch/XHR    All    Doc    CSS    JS    Font    ...  │
├─────────────────────────────────────────────────────────┤
│                                                           │
│              (Empty - no requests yet)                   │
│                                                           │
└─────────────────────────────────────────────────────────┘
```

### 2. After Clicking "Find a Table"
```
┌─────────────────────────────────────────────────────────┐
│ Name                    Status   Type        Size        │
├─────────────────────────────────────────────────────────┤
│ search                  200      xhr         2.3 KB      │ ← LOOK FOR THIS!
│ availability            200      fetch       1.8 KB      │ ← OR THIS!
│ dining-api              200      xhr         3.1 KB      │ ← OR THIS!
│ restaurants             200      json        12.4 KB     │ ← OR THIS!
│ analytics              200      xhr         0.5 KB      │ ← Ignore this
│ tracking               200      fetch       0.3 KB      │ ← Ignore this
└─────────────────────────────────────────────────────────┘
```

---

## 🔍 What to Look For

### ✅ GOOD Signs (Click on these!)
```
Name contains:
✓ dining
✓ availability  
✓ search
✓ restaurant
✓ reservation
✓ finder
✓ api

Type:
✓ xhr
✓ fetch
✓ json

Size:
✓ 1-10 KB (data, not images)

Status:
✓ 200 (success)
✓ 304 (cached but successful)
```

### ❌ BAD Signs (Ignore these)
```
Name contains:
✗ analytics
✗ tracking
✗ pixel
✗ facebook
✗ google
✗ ads

Type:
✗ png, jpg, gif (images)
✗ css (stylesheets)
✗ woff, ttf (fonts)

Size:
✗ < 100 bytes (too small)
✗ > 100 KB (too large)
```

---

## 📊 What the Request Should Look Like

### Headers Tab
```
┌─────────────────────────────────────────────────────────┐
│ Headers   Payload   Preview   Response   Timing         │
├─────────────────────────────────────────────────────────┤
│ General                                                   │
│   Request URL: https://disneyworld.disney.go.com/        │
│                dining-availability/api/search             │ ← COPY THIS!
│                ?restaurantId=90002605                     │
│                &date=2025-12-15                           │
│                &partySize=4                               │
│                                                           │
│   Request Method: GET                                     │ ← Note this
│   Status Code: 200 OK                                     │ ← Should be 200
│                                                           │
│ Request Headers                                          │
│   Accept: application/json                               │ ← Good!
│   Referer: https://disneyworld.disney.go.com/dining/     │
│   User-Agent: Mozilla/5.0 ...                            │
└─────────────────────────────────────────────────────────┘
```

### Response Tab (Should look like this)
```json
{
  "availabilities": [
    {
      "time": "17:00:00",
      "partySize": 4,
      "available": false
    },
    {
      "time": "17:30:00",
      "partySize": 4,
      "available": false
    },
    {
      "time": "18:00:00",
      "partySize": 4,
      "available": true        ← This is what we want!
    },
    {
      "time": "18:30:00",
      "partySize": 4,
      "available": true
    }
  ],
  "restaurant": {
    "id": "90002605",
    "name": "'Ohana"
  }
}
```

---

## 🎯 Common Endpoint Patterns

Disney typically uses these URL structures:

### Pattern 1: Query Parameters (Most Common)
```
https://disneyworld.disney.go.com/dining-availability/api/search
  ?restaurantId=90002605
  &date=2025-12-15
  &partySize=4
```

### Pattern 2: REST-style Path
```
https://disneyworld.disney.go.com/api/v1/dining/90002605/availability
  ?date=2025-12-15
  &partySize=4
```

### Pattern 3: Disney Enterprise API
```
https://api.wdpro.disney.go.com/explorer-service/dining/availability
  ?facilityId=90002605
  &date=2025-12-15
  &partySize=4
```

### Pattern 4: POST with JSON Body
```
POST https://disneyworld.disney.go.com/dining/api/availability

Body:
{
  "restaurantId": "90002605",
  "date": "2025-12-15",
  "partySize": 4
}
```

---

## 🔢 Finding Restaurant IDs

### Method 1: In the URL
```
https://...?restaurantId=90002605
                          ^^^^^^^^
                          This is 'Ohana's ID!
```

### Method 2: In the Response
```json
{
  "restaurant": {
    "id": "90002605",      ← Here!
    "name": "'Ohana"
  }
}
```

### Method 3: Search Multiple Times
```
Search for 'Ohana:       restaurantId=90002605
Search for Be Our Guest: restaurantId=16660079
Search for Space 220:    restaurantId=18509020
```

---

## 🚨 Troubleshooting

### Problem: "I don't see any XHR requests!"

**Solution:**
1. Clear Network tab (🚫 button)
2. Refresh the Disney page (F5)
3. Do the search again
4. Try clicking "All" instead of "Fetch/XHR"

---

### Problem: "All requests are CORS errors"

**You'll see:**
```
search     (failed)   CORS   0 B
```

**This means:**
- The request is blocked by browser security
- BUT the endpoint URL is still visible!
- Copy the URL anyway - it will work from Worker

---

### Problem: "Response says 'Access Denied' or 401"

**Check:**
```
Status Code: 401 Unauthorized
or
Status Code: 403 Forbidden
```

**This means:**
- You might need to be logged into Disney account
- Or there's an API key/token required
- Look for `Authorization` header in successful requests

---

### Problem: "Response is HTML, not JSON"

**Bad Response:**
```html
<!DOCTYPE html>
<html>
  <head>...</head>
  <body>...</body>
</html>
```

**This means:**
- You clicked on the wrong request
- Try another request that shows "Type: xhr" or "json"

---

### Problem: "I see the request but it's too fast!"

**Solution:**
1. Click the ⚙️ icon in Network tab
2. Enable "Preserve log" checkbox
3. This keeps requests even after page reload

---

## ✅ Success! What You Should Have

After following the guide, you should have:

```
✓ Endpoint URL: https://disneyworld.disney.go.com/[something]
✓ Request method: GET or POST
✓ Parameters: restaurantId, date, partySize
✓ Response format: JSON with availability data
✓ At least 3 restaurant IDs mapped
✓ cURL command that works
```

---

## 📝 Example: Complete Finding

Here's what a complete discovery looks like:

```
# My Discovery

## Endpoint
https://disneyworld.disney.go.com/dining-availability/api/search

## Method
GET

## Parameters
- restaurantId: string
- date: YYYY-MM-DD
- partySize: 1-20

## Response
{
  "availabilities": [
    {"time": "18:00:00", "available": true}
  ]
}

## Restaurant IDs
- 'Ohana: 90002605
- Be Our Guest: 16660079
- Space 220: 18509020
- Cinderella's Royal Table: 90002464

## Test cURL
curl "https://disneyworld.disney.go.com/dining-availability/api/search?restaurantId=90002605&date=2025-12-15&partySize=4" \
  -H "Accept: application/json" \
  -H "Referer: https://disneyworld.disney.go.com/dining/"

## Status
✅ Works! Returns JSON with availability
```

---

## 🎉 Next Steps

Once you have all this:

1. Update `backend/workers/src/scrapers/dining.ts`
2. Replace PLACEHOLDER_ENDPOINT with real URL
3. Replace PLACEHOLDER_ID with real restaurant IDs
4. Update DisneyDiningResponse interface
5. Test with `.\test-realtime-data.ps1`

---

**You got this!** 💪

The hardest part is just finding the first request. Once you see it, everything else falls into place.
