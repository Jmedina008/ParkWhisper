/**
 * Scraper Utilities
 * Base functions for fetching Disney data with rate limiting and error handling
 */

// Rate limiting store (in-memory for MVP, move to Durable Objects in production)
const rateLimitStore = new Map<string, number>(); // key -> last request timestamp

export interface ScraperResult<T> {
  success: boolean;
  data?: T;
  error?: string;
  cached?: boolean;
  source?: string;
}

/**
 * Check if we can make a request (rate limiting)
 */
export const canMakeRequest = (key: string, minIntervalMs: number = 5 * 60 * 1000): boolean => {
  const lastRequest = rateLimitStore.get(key);
  if (!lastRequest) return true;
  
  const elapsed = Date.now() - lastRequest;
  return elapsed >= minIntervalMs;
};

/**
 * Record that we made a request
 */
export const recordRequest = (key: string) => {
  rateLimitStore.set(key, Date.now());
};

/**
 * Exponential backoff retry logic
 */
export const retryWithBackoff = async <T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  baseDelayMs: number = 1000
): Promise<T> => {
  let lastError: Error | null = null;
  
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;
      
      if (attempt < maxRetries - 1) {
        const delay = baseDelayMs * Math.pow(2, attempt);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
  
  throw lastError;
};

/**
 * Make a fetch request with proper headers to look like a browser
 */
export const fetchWithHeaders = async (url: string, options: RequestInit = {}): Promise<Response> => {
  const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Accept': 'application/json, text/plain, */*',
    'Accept-Language': 'en-US,en;q=0.9',
    'Accept-Encoding': 'gzip, deflate, br',
    'Connection': 'keep-alive',
    ...options.headers,
  };
  
  return fetch(url, {
    ...options,
    headers,
  });
};

/**
 * Safe JSON parse with error handling
 */
export const safeJsonParse = <T>(text: string): T | null => {
  try {
    return JSON.parse(text) as T;
  } catch (error) {
    console.error('JSON parse error:', error);
    return null;
  }
};

/**
 * Format date for Disney APIs (YYYY-MM-DD)
 */
export const formatDateForDisney = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/**
 * Parse time string to minutes for comparison
 */
export const parseWaitTime = (timeStr: string): number => {
  // Handle formats like "45 min", "45", "1 hr 15 min"
  const hourMatch = timeStr.match(/(\d+)\s*hr/);
  const minMatch = timeStr.match(/(\d+)\s*min/);
  
  const hours = hourMatch ? parseInt(hourMatch[1]) : 0;
  const minutes = minMatch ? parseInt(minMatch[1]) : 0;
  
  return hours * 60 + minutes;
};

/**
 * Generate cache key for rate limiting
 */
export const generateCacheKey = (type: string, ...params: string[]): string => {
  return `${type}:${params.join(':')}`;
};
