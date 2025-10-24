/**
 * Wait Times Scraper
 * Fetches real-time attraction wait times from Disney parks
 * 
 * Using Thrill Data (queue-times.com) API for MVP
 * Free, legal, and reliable
 */

import {
  ScraperResult,
  canMakeRequest,
  recordRequest,
  retryWithBackoff,
  fetchWithHeaders,
  generateCacheKey,
} from './utils';

export interface WaitTime {
  attractionName: string;
  park: string;
  waitMinutes: number | null;
  status: 'Operating' | 'Closed' | 'Down' | 'Unknown';
  lastUpdated: Date;
}

interface QueueTimesResponse {
  lands: Array<{
    name: string;
    rides: Array<{
      id: number;
      name: string;
      is_open: boolean;
      wait_time: number;
      last_updated: string;
    }>;
  }>;
}

// Park IDs for Disney World on queue-times.com
const PARK_IDS = {
  'Magic Kingdom': 7,
  'EPCOT': 8,
  'Hollywood Studios': 9,
  'Animal Kingdom': 10,
};

/**
 * Fetch wait times for a specific park
 */
export const fetchWaitTimesForPark = async (parkName: string): Promise<ScraperResult<WaitTime[]>> => {
  const parkId = PARK_IDS[parkName as keyof typeof PARK_IDS];
  
  if (!parkId) {
    return {
      success: false,
      error: `Unknown park: ${parkName}`,
    };
  }
  
  const cacheKey = generateCacheKey('wait-times', parkName);
  
  // Rate limit: Max 1 request per park per 5 minutes
  if (!canMakeRequest(cacheKey, 5 * 60 * 1000)) {
    return {
      success: false,
      error: 'Rate limit: Wait 5 minutes between requests',
      cached: true,
    };
  }
  
  try {
    const result = await retryWithBackoff(async () => {
      const url = `https://queue-times.com/parks/${parkId}/queue_times.json`;
      const response = await fetchWithHeaders(url);
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      return await response.json() as QueueTimesResponse;
    });
    
    recordRequest(cacheKey);
    
    // Transform to our format
    const waitTimes: WaitTime[] = [];
    
    for (const land of result.lands) {
      for (const ride of land.rides) {
        waitTimes.push({
          attractionName: ride.name,
          park: parkName,
          waitMinutes: ride.wait_time,
          status: ride.is_open ? 'Operating' : 'Closed',
          lastUpdated: new Date(ride.last_updated),
        });
      }
    }
    
    return {
      success: true,
      data: waitTimes,
      source: 'queue-times',
    };
  } catch (error) {
    console.error(`Failed to fetch wait times for ${parkName}:`, error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
};

/**
 * Fetch wait times for all Disney World parks
 */
export const fetchAllWaitTimes = async (): Promise<ScraperResult<WaitTime[]>> => {
  const allWaitTimes: WaitTime[] = [];
  const errors: string[] = [];
  
  for (const parkName of Object.keys(PARK_IDS)) {
    const result = await fetchWaitTimesForPark(parkName);
    
    if (result.success && result.data) {
      allWaitTimes.push(...result.data);
    } else if (result.error && !result.cached) {
      // Don't report rate limit errors as failures
      errors.push(`${parkName}: ${result.error}`);
    }
  }
  
  if (allWaitTimes.length === 0 && errors.length > 0) {
    return {
      success: false,
      error: `Failed to fetch any park data: ${errors.join(', ')}`,
    };
  }
  
  return {
    success: true,
    data: allWaitTimes,
    source: 'queue-times',
  };
};

/**
 * Get wait time for a specific attraction
 */
export const getWaitTimeForAttraction = async (
  attractionName: string,
  parkName: string
): Promise<ScraperResult<WaitTime>> => {
  const result = await fetchWaitTimesForPark(parkName);
  
  if (!result.success || !result.data) {
    return {
      success: false,
      error: result.error || 'Failed to fetch wait times',
    };
  }
  
  const attraction = result.data.find(
    (wt) => wt.attractionName.toLowerCase().includes(attractionName.toLowerCase())
  );
  
  if (!attraction) {
    return {
      success: false,
      error: `Attraction not found: ${attractionName}`,
    };
  }
  
  return {
    success: true,
    data: attraction,
    source: result.source,
  };
};

/**
 * Find best time to ride based on wait times
 * Returns attractions with wait times below threshold
 */
export const findLowWaitAttractions = async (
  parkName: string,
  maxWaitMinutes: number = 30
): Promise<ScraperResult<WaitTime[]>> => {
  const result = await fetchWaitTimesForPark(parkName);
  
  if (!result.success || !result.data) {
    return {
      success: false,
      error: result.error || 'Failed to fetch wait times',
    };
  }
  
  const lowWaitAttractions = result.data.filter(
    (wt) => wt.status === 'Operating' && wt.waitMinutes !== null && wt.waitMinutes <= maxWaitMinutes
  );
  
  // Sort by wait time (lowest first)
  lowWaitAttractions.sort((a, b) => (a.waitMinutes || 999) - (b.waitMinutes || 999));
  
  return {
    success: true,
    data: lowWaitAttractions,
    source: result.source,
  };
};
