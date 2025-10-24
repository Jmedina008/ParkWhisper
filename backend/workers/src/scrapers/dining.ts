/**
 * Dining Availability Scraper
 * 
 * ✅ REAL ENDPOINT IMPLEMENTED
 * Endpoint: https://disneyworld.disney.go.com/dine-res/api/availability/{partySize}/{dateRange}
 * 
 * ⚠️ AUTHENTICATION REQUIRED:
 * - Bearer token (expires ~24 hours)
 * - Set DISNEY_BEARER_TOKEN environment variable
 * 
 * Discovered: October 24, 2025
 * See: DISNEY_DINING_ENDPOINT_DISCOVERED.md
 */

import {
  ScraperResult,
  canMakeRequest,
  recordRequest,
  retryWithBackoff,
  fetchWithHeaders,
  generateCacheKey,
  formatDateForDisney,
} from './utils';

export interface DiningAvailability {
  restaurant: string;
  date: string;
  time: string;
  partySize: number;
  available: boolean;
  checkedAt: Date;
}

// Restaurant IDs discovered from Disney API
// To find more: inspect /dine-res/api/dine-detail/{id}?entityType=restaurant
const RESTAURANT_IDS: Record<string, string> = {
  "Tiffins": '18069632', // ✅ Verified working
  "'Ohana": '90002605', // TODO: Verify
  "Be Our Guest": 'PLACEHOLDER_ID', // TODO: Discover
  "Space 220": 'PLACEHOLDER_ID', // TODO: Discover
  "Cinderella's Royal Table": 'PLACEHOLDER_ID', // TODO: Discover
  "Chef Mickey's": 'PLACEHOLDER_ID', // TODO: Discover
  "Le Cellier": 'PLACEHOLDER_ID', // TODO: Discover
};

// Real Disney API response structure (discovered Oct 24, 2025)
interface DisneyOffer {
  offerId: string;
  time: string; // "15:30:00"
  label: string; // "03:30 PM"
}

interface DisneyMealPeriod {
  enterpriseMealPeriodId: string;
  mealPeriodType: string; // "Lunch" | "Dinner"
  mealPeriodName: string;
  startTime: string;
  endTime: string;
  offersByAccessibility: Array<{
    accessibilityLevel: string;
    offers: DisneyOffer[];
  }>;
}

interface DisneyDiningResponse {
  restaurants: {
    [date: string]: DisneyMealPeriod[];
  };
  statusCode: number;
}

/**
 * Check dining availability for a specific restaurant
 * 
 * ⚠️ THIS IS A TEMPLATE - NEEDS REAL ENDPOINT
 */
export const checkDiningAvailability = async (
  restaurant: string,
  date: Date,
  partySize: number = 4
): Promise<ScraperResult<DiningAvailability[]>> => {
  const restaurantId = RESTAURANT_IDS[restaurant];
  
  if (!restaurantId || restaurantId === 'PLACEHOLDER_ID') {
    return {
      success: false,
      error: `Restaurant ID not found for: ${restaurant}. See DISNEY_API_RESEARCH.md to discover endpoint.`,
    };
  }
  
  const dateStr = formatDateForDisney(date);
  const cacheKey = generateCacheKey('dining', restaurant, dateStr, String(partySize));
  
  // Rate limit: Max 1 request per restaurant per 5 minutes
  if (!canMakeRequest(cacheKey, 5 * 60 * 1000)) {
    return {
      success: false,
      error: 'Rate limit: Wait 5 minutes between requests',
      cached: true,
    };
  }
  
  try {
    // Check if bearer token is available
    const bearerToken = process.env.DISNEY_BEARER_TOKEN;
    if (!bearerToken) {
      return {
        success: false,
        error: 'Authentication required. Set DISNEY_BEARER_TOKEN environment variable.',
      };
    }
    
    const result = await retryWithBackoff(async () => {
      // REAL DISNEY ENDPOINT (discovered Oct 24, 2025)
      const dateRange = `${dateStr},${dateStr}`;
      const url = `https://disneyworld.disney.go.com/dine-res/api/availability/${partySize}/${dateRange}?facilityId=${restaurantId}&entityType=restaurant`;
      
      const response = await fetchWithHeaders(url, {
        headers: {
          'Authorization': `BEARER ${bearerToken}`,
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'application/json',
          'Referer': 'https://disneyworld.disney.go.com/dine-res/reservation',
          'Origin': 'https://disneyworld.disney.go.com',
        },
      });
      
      if (!response.ok) {
        if (response.status === 401) {
          throw new Error('Authentication failed. Bearer token may be expired.');
        }
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      return await response.json() as DisneyDiningResponse;
    });
    
    recordRequest(cacheKey);
    
    // Transform Disney API response to our format
    const availabilities: DiningAvailability[] = [];
    const mealPeriods = result.restaurants[dateStr] || [];
    
    for (const period of mealPeriods) {
      for (const accessGroup of period.offersByAccessibility) {
        for (const offer of accessGroup.offers) {
          availabilities.push({
            restaurant,
            date: dateStr,
            time: offer.label, // e.g., "03:30 PM"
            partySize,
            available: true, // If it's in the offers array, it's available
            checkedAt: new Date(),
          });
        }
      }
    }
    
    return {
      success: true,
      data: availabilities,
      source: 'disney-api',
    };
  } catch (error) {
    console.error(`Failed to check dining for ${restaurant}:`, error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
};

/**
 * Check if a restaurant has ANY availability on a given date
 */
export const hasAvailability = async (
  restaurant: string,
  date: Date,
  partySize: number = 4
): Promise<ScraperResult<boolean>> => {
  const result = await checkDiningAvailability(restaurant, date, partySize);
  
  if (!result.success || !result.data) {
    return {
      success: false,
      error: result.error || 'Failed to check availability',
    };
  }
  
  const hasAny = result.data.some(slot => slot.available);
  
  return {
    success: true,
    data: hasAny,
    source: result.source,
  };
};

/**
 * Get all available time slots for a restaurant
 */
export const getAvailableSlots = async (
  restaurant: string,
  date: Date,
  partySize: number = 4
): Promise<ScraperResult<string[]>> => {
  const result = await checkDiningAvailability(restaurant, date, partySize);
  
  if (!result.success || !result.data) {
    return {
      success: false,
      error: result.error || 'Failed to check availability',
    };
  }
  
  const slots = result.data
    .filter(slot => slot.available)
    .map(slot => slot.time);
  
  return {
    success: true,
    data: slots,
    source: result.source,
  };
};

/**
 * Check multiple restaurants at once (for user's targets)
 */
export const checkMultipleRestaurants = async (
  restaurants: string[],
  date: Date,
  partySize: number = 4
): Promise<ScraperResult<Map<string, boolean>>> => {
  const availabilityMap = new Map<string, boolean>();
  const errors: string[] = [];
  
  for (const restaurant of restaurants) {
    const result = await hasAvailability(restaurant, date, partySize);
    
    if (result.success && result.data !== undefined) {
      availabilityMap.set(restaurant, result.data);
    } else if (result.error && !result.cached) {
      errors.push(`${restaurant}: ${result.error}`);
    }
  }
  
  if (availabilityMap.size === 0 && errors.length > 0) {
    return {
      success: false,
      error: `Failed to check any restaurants: ${errors.join(', ')}`,
    };
  }
  
  return {
    success: true,
    data: availabilityMap,
  };
};

/**
 * Setup instructions for developer
 */
export const SETUP_INSTRUCTIONS = `
# 🔧 Dining Scraper Setup Instructions

The dining scraper is a TEMPLATE that needs real Disney API endpoints.
Follow these steps to complete the setup:

## Step 1: Discover the Endpoint

1. Open https://disneyworld.disney.go.com/dining/ in Chrome
2. Open DevTools (F12) → Network tab
3. Search for a restaurant (e.g., 'Ohana)
4. Set date, party size, and click "Find a Table"
5. In Network tab, look for XHR requests
6. Find the request that returns availability data
7. Right-click → Copy → Copy as cURL

## Step 2: Update the Code

1. Open backend/workers/src/scrapers/dining.ts
2. Replace PLACEHOLDER_ENDPOINT with the real URL
3. Update DisneyDiningResponse interface with actual response structure
4. Map restaurant names to their Disney IDs in RESTAURANT_IDS

## Step 3: Test

\`\`\`bash
cd backend/workers
npm run dev

# Test the endpoint
curl "http://localhost:8787/v1/dining/check?restaurant='Ohana&date=2025-12-15"
\`\`\`

## Example of What You're Looking For

The network request might look like:
\`\`\`
POST https://disneyworld.disney.go.com/dining-availability/api/search
Content-Type: application/json

{
  "restaurantId": "90002605",
  "searchDate": "2025-12-15",
  "partySize": 4
}
\`\`\`

Copy this exact structure into the code!
`;
