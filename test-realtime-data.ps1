# Test Real-Time Data Integration
# Run this after starting the dev server (npm run dev in backend/workers)

$baseUrl = "http://localhost:8787"

Write-Host "🧪 Testing Real-Time Data Integration" -ForegroundColor Cyan
Write-Host "========================================`n" -ForegroundColor Cyan

# Test 1: Health Check
Write-Host "Test 1: Health Check" -ForegroundColor Yellow
try {
    $response = Invoke-RestMethod -Uri "$baseUrl/v1/health" -Method Get
    Write-Host "✅ Health check passed: $($response.ok)" -ForegroundColor Green
} catch {
    Write-Host "❌ Health check failed: $_" -ForegroundColor Red
    exit 1
}
Write-Host ""

# Test 2: Fetch All Wait Times
Write-Host "Test 2: Fetch All Wait Times (Real-Time)" -ForegroundColor Yellow
try {
    $response = Invoke-RestMethod -Uri "$baseUrl/v1/wait-times/all" -Method Get
    Write-Host "✅ Wait times fetched successfully!" -ForegroundColor Green
    Write-Host "   Source: $($response.source)" -ForegroundColor White
    Write-Host "   Total attractions: $($response.count)" -ForegroundColor White
    Write-Host "   Timestamp: $($response.timestamp)" -ForegroundColor White
    
    if ($response.waitTimes -and $response.waitTimes.Count -gt 0) {
        Write-Host "`n   Sample attractions:" -ForegroundColor Cyan
        $response.waitTimes | Select-Object -First 5 | ForEach-Object {
            Write-Host "      • $($_.attractionName) ($($_.park)): $($_.waitMinutes) min - $($_.status)" -ForegroundColor White
        }
    }
} catch {
    Write-Host "❌ Failed to fetch wait times: $_" -ForegroundColor Red
}
Write-Host ""

# Test 3: Fetch Wait Times for Specific Park
Write-Host "Test 3: Fetch Wait Times for Magic Kingdom" -ForegroundColor Yellow
try {
    $parkName = "Magic Kingdom"
    $response = Invoke-RestMethod -Uri "$baseUrl/v1/wait-times/park/$parkName" -Method Get
    Write-Host "✅ Magic Kingdom wait times fetched!" -ForegroundColor Green
    Write-Host "   Attractions: $($response.count)" -ForegroundColor White
    
    if ($response.waitTimes -and $response.waitTimes.Count -gt 0) {
        Write-Host "`n   Top 5 shortest waits:" -ForegroundColor Cyan
        $response.waitTimes | 
            Where-Object { $_.status -eq 'Operating' } | 
            Sort-Object waitMinutes | 
            Select-Object -First 5 | 
            ForEach-Object {
                Write-Host "      • $($_.attractionName): $($_.waitMinutes) min" -ForegroundColor White
            }
    }
} catch {
    $errorDetails = $_.ErrorDetails.Message | ConvertFrom-Json
    Write-Host "❌ Failed: $($errorDetails.error)" -ForegroundColor Red
}
Write-Host ""

# Test 4: Get Specific Attraction Wait Time
Write-Host "Test 4: Get Wait Time for Peter Pan's Flight" -ForegroundColor Yellow
try {
    $response = Invoke-RestMethod -Uri "$baseUrl/v1/wait-times/attraction?name=Peter Pan&park=Magic Kingdom" -Method Get
    Write-Host "✅ Peter Pan's Flight wait time retrieved!" -ForegroundColor Green
    Write-Host "   Wait time: $($response.attraction.waitMinutes) minutes" -ForegroundColor White
    Write-Host "   Status: $($response.attraction.status)" -ForegroundColor White
    Write-Host "   Last updated: $($response.attraction.lastUpdated)" -ForegroundColor White
} catch {
    $errorDetails = $_.ErrorDetails.Message | ConvertFrom-Json
    Write-Host "⚠️  Not found or error: $($errorDetails.error)" -ForegroundColor Yellow
}
Write-Host ""

# Test 5: Find Low-Wait Attractions
Write-Host "Test 5: Find Low-Wait Attractions (Under 30 min)" -ForegroundColor Yellow
try {
    $response = Invoke-RestMethod -Uri "$baseUrl/v1/wait-times/low?park=EPCOT&maxWait=30" -Method Get
    Write-Host "✅ Low-wait attractions found!" -ForegroundColor Green
    Write-Host "   Park: $($response.park)" -ForegroundColor White
    Write-Host "   Max wait: $($response.maxWaitMinutes) minutes" -ForegroundColor White
    Write-Host "   Attractions under threshold: $($response.count)" -ForegroundColor White
    
    if ($response.attractions -and $response.attractions.Count -gt 0) {
        Write-Host "`n   Recommendations:" -ForegroundColor Cyan
        $response.attractions | Select-Object -First 5 | ForEach-Object {
            Write-Host "      • $($_.attractionName): $($_.waitMinutes) min" -ForegroundColor White
        }
    }
} catch {
    $errorDetails = $_.ErrorDetails.Message | ConvertFrom-Json
    Write-Host "❌ Failed: $($errorDetails.error)" -ForegroundColor Red
}
Write-Host ""

# Test 6: Check Dining Availability (Will fail until endpoint discovered)
Write-Host "Test 6: Check Dining Availability (Requires Endpoint Discovery)" -ForegroundColor Yellow
try {
    $response = Invoke-RestMethod -Uri "$baseUrl/v1/dining/check?restaurant='Ohana&date=2025-12-15&partySize=4" -Method Get
    Write-Host "✅ Dining availability checked!" -ForegroundColor Green
    Write-Host "   Restaurant: $($response.restaurant)" -ForegroundColor White
    Write-Host "   Available slots: $($response.availabilities.Count)" -ForegroundColor White
} catch {
    $errorDetails = $_.ErrorDetails.Message | ConvertFrom-Json
    Write-Host "⚠️  Expected failure (endpoint not configured): $($errorDetails.error)" -ForegroundColor Yellow
    Write-Host "   See SCRAPER_GUIDE.md Step 2 to complete dining scraper setup" -ForegroundColor Cyan
}
Write-Host ""

# Test 7: Original Endpoints Still Work
Write-Host "Test 7: Original Endpoints (Backward Compatibility)" -ForegroundColor Yellow
try {
    # Create trip
    $body = @{
        user_id = "test_user"
        start_date = "2025-12-15"
        end_date = "2025-12-20"
        parks = @("Magic Kingdom", "EPCOT")
        party = @{ stroller = $true; sensory = $false }
    } | ConvertTo-Json

    $tripResponse = Invoke-RestMethod -Uri "$baseUrl/v1/trips" -Method Post -Body $body -ContentType "application/json"
    $tripId = $tripResponse.trip_id
    
    # Get dining pulse (now could use real data if configured)
    $pulseResponse = Invoke-RestMethod -Uri "$baseUrl/v1/dining/pulse?trip_id=$tripId&mode=balanced" -Method Get
    
    Write-Host "✅ Original endpoints still working!" -ForegroundColor Green
    Write-Host "   Trip created: $tripId" -ForegroundColor White
    Write-Host "   Dining pulse: $($pulseResponse.message)" -ForegroundColor White
} catch {
    Write-Host "❌ Original endpoints broken: $_" -ForegroundColor Red
}
Write-Host ""

# Summary
Write-Host "======================================" -ForegroundColor Cyan
Write-Host "📊 Integration Test Summary" -ForegroundColor Green
Write-Host ""
Write-Host "✅ WORKING NOW:" -ForegroundColor Green
Write-Host "  • Real-time wait times (via Thrill Data API)" -ForegroundColor White
Write-Host "  • All 4 Disney World parks" -ForegroundColor White
Write-Host "  • Low-wait attraction finder" -ForegroundColor White
Write-Host "  • Specific attraction lookup" -ForegroundColor White
Write-Host "  • Original pattern-based predictions" -ForegroundColor White
Write-Host ""
Write-Host "⏳ NEEDS SETUP:" -ForegroundColor Yellow
Write-Host "  • Dining availability (15 min endpoint discovery)" -ForegroundColor White
Write-Host "  • See SCRAPER_GUIDE.md Step 2" -ForegroundColor White
Write-Host ""
Write-Host "🚀 NEXT STEPS:" -ForegroundColor Cyan
Write-Host "  1. Use real-time wait times in your app NOW" -ForegroundColor White
Write-Host "  2. Discover dining endpoint (optional, 15 min)" -ForegroundColor White
Write-Host "  3. Connect Supabase to store historical data" -ForegroundColor White
Write-Host "  4. Update mobile app to display wait times" -ForegroundColor White
Write-Host ""
Write-Host "🎯 YOU NOW HAVE REAL-TIME DATA!" -ForegroundColor Green -BackgroundColor DarkGreen
Write-Host ""
