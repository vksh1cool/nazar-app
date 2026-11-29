# India-First Design Rules for Nazar

## Context
Nazar is built India-first with global expansion capability. This steering guide ensures all features, copy, and defaults align with Indian context while remaining configurable.

## Geographic Scope

### Primary Target: India
- Default emergency number: **112** (India Emergency Response Support System)
- Default map region: India (center: 20.5937°N, 78.9629°E, zoom: 5)
- Default language: English + Hindi support
- Primary civic bodies: Municipal Corporations, Nagar Palike, Gram Panchayat

### Localization Points
All India-specific values must be in a configuration file, never hardcoded:

```typescript
// config/region.config.ts
export const REGION_CONFIG = {
  emergencyNumber: '112',
  emergencyName: 'India Emergency Response',
  mapCenter: { lat: 20.5937, lng: 78.9629 },
  mapZoom: 5,
  civicBodies: ['Municipal Corporation', 'Nagar Palike', 'Gram Panchayat'],
  languages: ['en', 'hi'],
  currency: 'INR',
  distanceUnit: 'km',
};
```

## Indian Problems & Solutions

### Two-Wheeler Rider Focus
- **Target users:** 200+ million two-wheeler riders in India
- **Primary pain point:** Potholes causing accidents, especially during monsoon
- **UI considerations:** 
  - Large touch targets (gloves, rough roads)
  - High contrast (sunlight visibility)
  - Works with phone mount (no interaction while riding)

### Swachh Bharat Mission Integration
- **Government initiative:** Clean India Mission
- **User motivation:** Civic pride + gamification
- **Copy examples:**
  - "Contribute to Swachh Bharat"
  - "Report garbage, make your ward cleaner"
  - "Top 10 cleanest wards in [city]"

### Traffic Police Reality
- **Context:** Understaffed, manual patrol-based
- **Officer mode benefit:** Real-time jam alerts with route
- **Verification:** Require officer verification code (issued by department)
- **Privacy:** Never show citizen identity to officers

### Municipal Structure
- **Ward system:** Most Indian cities divided into wards
- **Hierarchy:** Ward → Zone → Municipal Corporation
- **Routing logic:** 
  1. Identify ward from GPS coordinates
  2. Look up ward office contact
  3. Auto-fill complaint with ward number

## India-Specific Features

### Language & Copy
- **Primary:** English (most educated users)
- **Secondary:** Hindi (largest spoken language)
- **Future:** Add regional languages (Tamil, Telugu, Bengali, etc.)
- **Voice alerts in Drive Mode:** English + Hindi toggle

Example voice alerts:
```
English: "Pothole ahead in 100 meters, left side. Slow down."
Hindi: "100 meter aage, left side pothole hai. Dhire chalayen."
```

### Phone Compatibility
- **Target Android versions:** 8.0+ (covers 90%+ Indian market)
- **Storage:** Assume limited (< 32GB common)
- **Network:** Handle 2G/3G/4G transitions gracefully
- **Battery:** Optimize for mid-range processors

### Payment & Incentives (Future)
- **No money, only points:** Avoid payment gateway complexity for MVP
- **Leaderboard prizes:** Partner with brands (helmets, phone mounts)
- **Ward-level competition:** Foster local community engagement

## Reality Checks (From Plan Document)

### High-Frequency Buzz → Loud Siren
❌ **Don't say:** "Ultrasonic frequency that only attackers hear"
✅ **Do say:** "Loud siren that alerts people nearby"

**Reasoning:** 
- Adult hearing range: 20Hz - 20kHz
- Phone speakers: effective 200Hz - 8kHz
- Ultrasonic (>20kHz) won't be heard or reproduced well
- **Solution:** Use 1000Hz tone at maximum volume

### SOS to Police System
❌ **Don't say:** "Sends alert directly to police database"
✅ **Do say:** "Auto-calls 112 and shares your location with trusted contacts"

**Reasoning:** 
- No public API exists for Indian police systems
- 112 is the official emergency number (launched 2017)
- Private apps cannot integrate with ERSS directly

### Traffic Data Source
❌ **Don't say:** "Uses Google Traffic API"
✅ **Do say:** "Detects jams from app users' speeds"

**Reasoning:** 
- Google does not provide raw traffic data publicly
- **Demo solution:** Create 50 fake users moving slowly in one area
- **Production:** Aggregate speeds from real users (opt-in)

### Snatch-Cam Privacy
❌ **Don't say:** "Photos uploaded to cloud"
✅ **Do say:** "Photos stored only on your device, sent to your contacts"

**Reasoning:** 
- Privacy concerns with photographing others
- **Implementation:** 
  - Trigger only after 2 wrong PIN attempts
  - Store locally in encrypted folder
  - Option to SMS photo to trusted contact
  - User controls deletion

## Indian Urban Context

### Road Infrastructure Reality
- **National Highways:** Maintained by NHAI (not in app scope for MVP)
- **State Highways:** State PWD (not in app scope)
- **City Roads:** Municipal Corporation (PRIMARY TARGET)
- **Village Roads:** Gram Panchayat (secondary)

**Nazar Scope:** City roads only, with clear ward boundaries

### Monsoon Season Impact
- **Peak pothole period:** June - September
- **User behavior:** More reports during monsoon
- **UX consideration:** 
  - Waterproof phone mount recommendations
  - Touch works with wet fingers
  - High contrast for rain visibility

### Festival Seasons (High Civic Activity)
- **Gandhi Jayanti (Oct 2):** Swachh Bharat focus
- **Republic Day (Jan 26):** Civic campaigns
- **Independence Day (Aug 15):** Community service
- **Copy opportunity:** "Report garbage this Swachh Bharat week!"

## Women's Safety Context

### India-Specific Considerations
- **Target users:** Women traveling alone, especially at night
- **Threat model:** Eve-teasing, stalking, theft, assault
- **Cultural sensitivity:** 
  - Avoid victim-blaming language
  - Emphasize empowerment, not fear
  - Partner with women's safety orgs for credibility

### SOS Copy
✅ **Good:** "Get help fast. Your safety matters."
❌ **Avoid:** "Protect yourself" (implies personal responsibility for attack)

✅ **Good:** "Alert your trusted circle in one tap"
❌ **Avoid:** "Don't go out alone" (restrictive framing)

## Civic Body Integration (Future)

### Karnataka Model (Reference Point)
- Karnataka has published contact emails for ULBs
- **Nazar approach:** Similar database for all cities
- **Fallback:** Generic municipal corporation number

### Data Sources
- **Ward boundaries:** OpenStreetMap + government GIS portals
- **Contact info:** RTI requests, public websites, crowdsourced
- **Contract/tender data:** eProcurement portals (state-wise)

## Demo Presentation Points

When presenting to judges, emphasize:

1. **"Built for 200 million two-wheeler riders in India"** 
   - Concrete, memorable number
   
2. **"Swachh Bharat gamification"** 
   - Ties to national initiative
   
3. **"Works in any country by changing one config file"** 
   - Shows global scalability
   
4. **"Respects 112, the official emergency number"** 
   - Shows research and legitimacy

## Configuration File Template

```typescript
// config/country/india.config.ts
export const INDIA_CONFIG = {
  country: 'India',
  emergencyNumber: '112',
  emergencyName: 'Emergency Response Support System',
  
  mapDefaults: {
    center: { lat: 20.5937, lng: 78.9629 },
    zoom: 5,
    maxBounds: [[6.0, 68.0], [35.0, 97.0]], // India bounds
  },
  
  civicBody: {
    types: ['Municipal Corporation', 'Nagar Palike', 'Gram Panchayat'],
    defaultTitle: 'Municipal Commissioner',
  },
  
  languages: ['en', 'hi'],
  primaryLanguage: 'en',
  
  voiceAlerts: {
    en: {
      pothole: 'Pothole ahead in {distance} meters, {side} side. Slow down.',
      garbage: 'Garbage pile in {distance} meters.',
      jam: 'Traffic jam ahead. Use alternate route.',
    },
    hi: {
      pothole: '{distance} meter aage, {side} side pothole hai. Dhire chalayen.',
      garbage: '{distance} meter aage kachra hai.',
      jam: 'Aage traffic jam hai. Dusra raasta istemal karein.',
    },
  },
  
  gamification: {
    enabled: true,
    leaderboardScope: 'ward', // ward-level competition
    rewards: ['Swachh Bharat Hero Badge', 'Ward Champion'],
  },
  
  phoneSupport: {
    minAndroidVersion: 26, // Android 8.0
    minIOSVersion: 12,
    recommendedRAM: 2048, // MB
  },
};
```

## Anti-Patterns to Avoid

### ❌ Don't Assume Universal Context
```typescript
// BAD: Hardcoded
const EMERGENCY_NUMBER = '911';

// GOOD: Configurable
const EMERGENCY_NUMBER = REGION_CONFIG.emergencyNumber;
```

### ❌ Don't Use Generic Civic Terms
```typescript
// BAD: Too generic
<button>Report to City</button>

// GOOD: Specific to Indian structure
<button>Report to Ward Office</button>
```

### ❌ Don't Ignore Network Reality
```typescript
// BAD: Assumes always online
await uploadImage(largeImage);

// GOOD: Queue for offline
offlineQueue.add({ type: 'image', data: compressedImage });
```

## Testing Checklist

Before demo/submission, verify:

- [ ] Emergency number is 112 everywhere
- [ ] Voice alerts work in English and Hindi
- [ ] Ward detection works for test locations
- [ ] "Swachh Bharat" appears in garbage reporting
- [ ] All copy is culturally appropriate
- [ ] No hardcoded US/Western assumptions
- [ ] Offline mode works (airplane mode test)
- [ ] Works on Android 8.0 test device
- [ ] High contrast visible in bright sunlight
- [ ] Touch targets large enough for gloves

## Success Metrics (Post-Launch)

- **Primary:** Number of verified pothole reports resolved
- **Secondary:** Ward leaderboard engagement
- **Tertiary:** Women's SOS usage (but never track outcomes for privacy)

## Future: Other Countries

To add a new country, create:
```
config/country/usa.config.ts     → 911, miles, counties
config/country/uk.config.ts      → 999, km, councils  
config/country/brazil.config.ts  → 190, km, municípios
```

Then set `ACTIVE_COUNTRY='india'` in environment variables.
