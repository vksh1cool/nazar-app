# Civic Map Module - Technical Specification

> **Status (3 Dec 2026, written with Claude Code). This is the plan; not all of it is built.**
> - Built (web app): the MapLibre map, pothole, garbage and jam reports, 3 confirmations to
>   verify, spoken alerts in Drive Mode, road ratings, the simulated bump and the jam demo.
>   Reports live on this device (demo data source); wards in demo data are made up.
> - Not built: authority or ward-office notification (no email is sent), any AWS service
>   (S3, Lambda, DynamoDB, SES, AppSync, AWS Location), and real-time sync between devices.

## Module Overview
The Civic Map module enables citizens to report, verify, and track civic issues (potholes, garbage, traffic jams) with real-time map visualization and authority notification.

## Functional Requirements

### 1. Map Display (Priority: MUST)

#### 1.1 Base Map
- **Implementation:** Google Maps JavaScript API or Mapbox GL JS
- **Default view:** India center (20.5937°N, 78.9629°E), zoom 5
- **User location:** Auto-center on user's current location when permission granted
- **Bounds:** Restrict to country bounds (configurable per region)

> **As built (3 Dec 2026, written with Claude Code):** MapLibre GL 5.24.1 via react-map-gl 8.1.3,
> tiles and styles from the OpenFreeMap public instance (no key). Day = `liberty`, night = `dark`,
> auto by device clock (19:00 to 06:00) with a sun/moon button. Lazy-loaded chunk so SOS and Report
> never wait. Min zoom 9 once located (India overview before a fix). Boundary layers are dropped
> (owner to confirm). No lane counts: the OpenMapTiles schema has none. If WebGL or the style fails,
> the old radar view (`LegacyProximityMap`) shows with a notice and the street map retries every 30 s.
> Design: `docs/specs-2026-12-03/MAP-SPEC.md`. Code: `web-app/src/components/Map/NazarMap.tsx`.

```typescript
interface MapConfig {
  center: { lat: number; lng: number };
  zoom: number;
  minZoom: number;
  maxZoom: number;
  bounds?: [[number, number], [number, number]];
}
```

#### 1.2 Report Markers
Three marker types with distinct colors/icons:

| Report Type | Color | Icon | Description |
|-------------|-------|------|-------------|
| Pothole | Red | 🕳️ | Road damage, cavities |
| Garbage | Yellow | 🗑️ | Waste accumulation |
| Traffic Jam | Orange | 🚗 | Congestion detected |

**Marker states:**
- **Grey:** Unverified (0-2 confirmations)
- **Red/Yellow/Orange:** Verified (3+ confirmations)
- **Green:** Resolved (marked fixed by authority)

> **As built (3 Dec 2026, written with Claude Code):** pin colour is status only: grey = unverified,
> red = confirmed (verified or in progress), resolved = red at 45 % opacity. The type is the white
> glyph inside the pin (same lucide icons as the list). Amber dot = still in the offline outbox.
> In Drive Mode the hazard being spoken gets a red halo.

#### 1.3 Marker Clustering
- Cluster when zoom < 12
- Show count badge on cluster
- Expand on click
- Color cluster by dominant report type

> **As built (3 Dec 2026, written with Claude Code):** MapLibre GeoJSON clustering up to zoom 15
> (radius 48 px). Cluster is red if any member is confirmed, else grey, with the count inside.
> Tap zooms in to split it. Drive Mode (zoom 15 to 17) shows every pin on its own.

### 2. Report Submission (Priority: MUST)

#### 2.1 Report Flow
```
User clicks "+" button 
→ Shows 3 options (Pothole, Garbage, Jam)
→ Camera opens
→ User takes photo
→ Location auto-filled
→ Optional: Add description
→ Submit
→ Shows on map as grey (unverified)
```

#### 2.2 Data Captured
```typescript
interface Report {
  id: string;                    // UUID
  type: 'pothole' | 'garbage' | 'jam';
  location: {
    lat: number;
    lng: number;
    accuracy: number;            // meters
    address?: string;            // reverse geocoded
  };
  imageUrl: string;              // S3 URL
  imageHash: string;             // SHA-256 for duplicate detection
  description?: string;          // Optional user text
  status: 'unverified' | 'verified' | 'in-progress' | 'resolved';
  confirmations: number;         // Count of verifications
  confirmedBy: string[];         // User IDs (not shown publicly)
  reportedBy: string;            // Anonymous user ID
  timestamp: number;             // Unix timestamp
  ward?: string;                 // Auto-detected from geo
  municipalBody?: string;        // Auto-detected
  metadata: {
    deviceType: string;
    appVersion: string;
    source: 'manual' | 'drive-mode' | 'sensor';
  };
}
```

#### 2.3 Image Requirements
- **Format:** JPEG only
- **Max size:** 500KB (compress if larger)
- **Resolution:** Max 1920x1080
- **Metadata:** Strip EXIF (privacy)
- **Storage:** AWS S3, public read, 90-day lifecycle

#### 2.4 Location Accuracy
- **Required:** < 50m accuracy
- **Warning shown if:** 50m - 100m
- **Rejected if:** > 100m (ask user to retry)
- **Fallback:** Allow manual map pin placement

#### 2.5 Duplicate Detection
Before submission:
1. Check if report within 20m of existing report (same type)
2. If yes, ask "Is this the same [pothole/garbage]?"
3. If confirmed, increment confirmation count instead of creating new report
4. Compare image hash to prevent exact duplicate photos

### 3. Report Verification (Priority: MUST)

#### 3.1 Citizen Verification
When user is within 50m of a report:
- Show notification: "You passed a reported pothole. Is it still there?"
- Options: "Yes, still there" | "No, it's fixed" | "Dismiss"
- "Yes" → confirmations++
- "No" → resolutionVotes++

#### 3.2 Verification Thresholds
```typescript
const VERIFICATION_RULES = {
  unverifiedToVerified: 3,     // 3+ confirmations
  verifiedToResolved: 5,       // 5+ "fixed" votes
  autoResolveAfter: 90,        // days without new confirmation
};
```

#### 3.3 Anti-Spam
- **Rate limit:** 5 reports per hour per user
- **Fake detection:** Flag if user submits 10+ reports in same 100m radius
- **Review queue:** Flagged reports require manual admin review

### 4. Drive Mode (Priority: MUST)

#### 4.1 Activation
- **Auto:** Speed > 15 km/h for 10 seconds
- **Manual:** Toggle button
- **UI changes:** 
  - Larger touch targets
  - Hide non-essential UI
  - Show only nearby verified reports

#### 4.2 Voice Alerts
Speak alert when:
- Within 100m of verified report
- Not alerted about this report in last 5 minutes

```typescript
interface VoiceAlert {
  distance: number;              // meters
  side: 'left' | 'right' | 'center';
  type: 'pothole' | 'garbage';
  text: string;                  // Generated from template
}

// Example output:
// "Pothole ahead in 100 meters, left side. Slow down."
```

**Alert timing:**
- 100m: First alert (voice + visual)
- 50m: Visual highlight on map (no repeat voice)
- Passed: Ask "Still there?" after 5 seconds

#### 4.3 Side Detection
Calculate which side of road the report is on:
```typescript
function calculateSide(userHeading: number, reportBearing: number): 'left' | 'right' | 'center' {
  const diff = (reportBearing - userHeading + 360) % 360;
  if (diff > 345 || diff < 15) return 'center';
  if (diff < 180) return 'right';
  return 'left';
}
```

#### 4.4 Speed Detection
- Use Geolocation API's `speed` property
- Fallback: Calculate from position changes
- Smooth with rolling average (5 readings)

#### 4.5 Background Mode (Android only)
- Foreground service with notification
- Keep screen on (but dimmed)
- Wake lock
- Stop on inactivity (phone hasn't moved in 5 minutes)

### 5. Ward & Authority Resolution (Priority: SHOULD)

#### 5.1 Ward Detection
```typescript
interface Ward {
  id: string;
  name: string;
  number: number;
  boundaries: GeoJSON.Polygon;
  municipalBody: string;
  contactEmail?: string;
  contactPhone?: string;
}
```

**Detection logic:**
1. Point-in-polygon check against ward boundaries
2. If multiple matches, choose smallest area (most specific)
3. Cache result for 1km radius
4. Update if user moves > 1km

#### 5.2 Authority Notification
When report becomes verified (3+ confirmations):
1. Format email/SMS:
   ```
   Subject: Citizen Report: [Type] in Ward [Number]
   
   Report ID: ABC123
   Type: Pothole
   Location: [Address]
   Coordinates: [Lat, Lng]
   Photo: [URL]
   Confirmations: 3 citizens
   Reported: [Date]
   
   View on map: [Deep link]
   ```
2. Send to ward office email (if available)
3. Log notification in database
4. Do NOT send user's personal info

#### 5.3 Public Map Data
Publicly accessible (no auth required):
```typescript
interface PublicMapData {
  reports: Array<{
    id: string;
    type: string;
    location: { lat: number; lng: number };
    status: string;
    confirmations: number;
    timestamp: number;
    ward?: string;
  }>;
  // Excluded: reportedBy, confirmedBy, user contact info
}
```

### 6. Gamification (Priority: SHOULD)

#### 6.1 Points System
```typescript
const POINTS = {
  reportSubmitted: 10,
  reportVerified: 20,          // when your report gets 3+ confirmations
  verifiedOthers: 5,           // when you confirm someone else's report
  reportResolved: 50,          // when your report gets marked fixed
};
```

#### 6.2 Leaderboard
- **Scope:** Ward-level (not city-wide, to keep it local)
- **Time period:** This month
- **Display:** Top 10 users
- **Data shown:**
  ```typescript
  interface LeaderboardEntry {
    rank: number;
    username: string;          // Anonymous: "User123", no real names
    points: number;
    reportsCount: number;
  }
  ```

#### 6.3 Badges
- **Swachh Bharat Hero:** 50+ verified garbage reports
- **Road Guardian:** 50+ verified pothole reports
- **Ward Champion:** #1 in ward this month
- **Early Adopter:** First 100 users

### 7. Sensor-Based Detection (Priority: COULD)

#### 7.1 Accelerometer Detection
On Android only, in Drive Mode:
- Monitor accelerometer (Z-axis)
- Detect sudden jolt: Δz > 15 m/s² within 100ms
- Automatically capture photo
- Pre-fill report as "pothole (auto-detected)"
- Require user confirmation before submission

**Challenges:**
- False positives (speed bumps, braking)
- Calibration per device
- **MVP Decision:** Provide "Simulate Bump" button in demo

> **As built (3 Dec 2026, written with Claude Code):** Profile > Demo > **Simulate a bump here**
> logs an unverified pothole at the last GPS fix, or confirms another rider's open pothole within
> 25 m. It never adds a vote to your own pothole or one you already confirmed. No accelerometer
> or auto-photo yet.

### 8. Traffic Jam Detection (Priority: COULD - Fake for Demo)

#### 8.1 Real Implementation (Future)
- Track users in Drive Mode
- If 10+ users in 500m radius moving < 10 km/h
- Create jam report
- Notify nearest on-duty officer

#### 8.2 Demo Implementation
- Generate 50 fake users with IDs
- Simulate movement along a route at 5 km/h
- Cluster them in one location
- Trigger jam detection algorithm
- Show on officer dashboard

```typescript
interface JamData {
  id: string;
  location: { lat: number; lng: number };
  affectedUsers: number;       // Count (not names)
  avgSpeed: number;            // km/h
  severity: 'low' | 'medium' | 'high';
  detectedAt: number;
  estimatedClearTime?: number;
}
```

> **As built (3 Dec 2026, written with Claude Code):** smaller than 8.2 so it reads on a phone.
> Profile -> Demo -> **Simulate traffic jam** puts 8 fake riders 350 m north of you
> and brakes them. `detectJam()` (`web-app/src/lib/jam/detectJam.ts`) flags 5+ riders under
> 10 km/h within 150 m, logs a verified jam report (it shows on the map) and adds an officer
> alert. Repeat runs at the same spot reuse that demo jam report. Drive Mode speaks the jam only
> like any other verified hazard: when it is ahead of a moving rider and 90-150 m away. The jam
> demo itself does not trigger speech. Profile -> Mode -> **Traffic officer** (demo code 1120)
> lists alerts with an "Open route" map link and an Acknowledge button. No severity or ETA. The UI
> labels all of it as simulated.

#### 8.3 Officer Alert
```typescript
interface OfficerAlert {
  jamId: string;
  location: { lat: number; lng: number; address: string };
  severity: string;
  affectedUsers: number;
  routeToJam: string;          // Google Maps directions URL
  estimatedArrival: number;    // minutes
}
```

## Data Flow

### Report Submission Flow
```
User → Frontend
  ↓ (take photo, get location)
Frontend → S3 (upload image)
  ↓ (get image URL)
Frontend → API (create report)
  ↓
Lambda → DynamoDB (store report)
Lambda → AWS Location (reverse geocode)
Lambda → Ward DB (detect ward)
  ↓
Lambda → AppSync (publish to subscribers)
  ↓
All connected clients (real-time map update)
```

### Verification Flow
```
User passes report location
  ↓
Frontend checks distance
  ↓ (< 50m)
Show "Still there?" prompt
  ↓
User confirms
  ↓
Frontend → API (increment confirmation)
  ↓
Lambda → DynamoDB (update confirmations)
  ↓ (if confirmations >= 3)
Lambda → SES (email ward office)
Lambda → AppSync (publish status change)
```

## API Endpoints

### POST /reports
Create new report
```typescript
Request:
{
  type: 'pothole' | 'garbage' | 'jam';
  location: { lat: number; lng: number; accuracy: number };
  imageUrl: string;
  description?: string;
}

Response:
{
  reportId: string;
  status: 'unverified';
  ward?: string;
}
```

### GET /reports
Get reports in area
```typescript
Request: ?bounds=lat1,lng1,lat2,lng2&types=pothole,garbage

Response:
{
  reports: Report[];
  total: number;
}
```

### POST /reports/:id/verify
Verify/confirm report
```typescript
Request:
{
  action: 'confirm' | 'resolve';
}

Response:
{
  confirmations: number;
  status: string;
}
```

### GET /leaderboard/:ward
Get ward leaderboard
```typescript
Response:
{
  ward: string;
  period: 'month';
  entries: LeaderboardEntry[];
}
```

## Database Schema (DynamoDB)

### Reports Table
```
PK: REPORT#{id}
SK: METADATA

Attributes:
- id (String)
- type (String)
- location (Map: lat, lng, accuracy, address)
- imageUrl (String)
- imageHash (String)
- status (String)
- confirmations (Number)
- confirmedBy (StringSet)
- reportedBy (String)
- timestamp (Number)
- ward (String)
- municipalBody (String)

GSI1:
- PK: WARD#{ward}
- SK: TIMESTAMP#{timestamp}
(for ward-specific queries)

GSI2:
- PK: STATUS#{status}
- SK: TIMESTAMP#{timestamp}
(for status filtering)
```

### Users Table
```
PK: USER#{id}
SK: PROFILE

Attributes:
- id (String)
- role (String)
- points (Number)
- reportsCount (Number)
- verificationsCount (Number)
- ward (String)
```

### Wards Table
```
PK: WARD#{id}
SK: INFO

Attributes:
- id (String)
- name (String)
- number (Number)
- boundaries (String - GeoJSON)
- municipalBody (String)
- contactEmail (String)
- contactPhone (String)
```

## Security & Privacy

### Public Data
- Report locations and types
- Confirmation counts
- Status
- Timestamps

### Private Data (Never Exposed)
- Exact user IDs (use anonymous handles)
- Phone numbers
- Email addresses
- confirmedBy user IDs
- Photo metadata (EXIF)

### Authorization
- **Anyone:** View public map
- **Registered user:** Submit reports, verify reports
- **Officer:** View officer dashboard, mark resolved
- **Admin:** Review flagged reports, ban users

### Rate Limiting
```typescript
const RATE_LIMITS = {
  reportSubmission: { requests: 5, per: 'hour' },
  verification: { requests: 20, per: 'hour' },
  apiCalls: { requests: 100, per: 'minute' },
};
```

## Performance Requirements

- **Map load:** < 2s on 4G
- **Report submission:** < 5s end-to-end
- **Voice alert trigger:** < 500ms after reaching threshold
- **Real-time update latency:** < 2s via WebSocket
- **Offline queue:** Store up to 50 pending reports

## Error Handling

### Location Errors
- **Permission denied:** Show prompt to enable, disable Drive Mode
- **Low accuracy:** Warn user, allow retry
- **No GPS:** Fallback to network location

### Image Errors
- **Upload failed:** Retry 3 times with exponential backoff
- **Storage full:** Compress more aggressively
- **Camera unavailable:** Allow gallery selection

### Network Errors
- **Offline:** Queue report, show "Will submit when online"
- **Timeout:** Retry, show progress
- **API error:** Show user-friendly message, log to Sentry

## Testing Requirements

### Unit Tests
- Ward detection (point-in-polygon)
- Side calculation (left/right/center)
- Speed calculation from GPS
- Duplicate detection
- Points calculation

### Integration Tests
- Full report submission flow
- Verification flow
- Real-time map updates
- Offline → online sync

### E2E Tests (Playwright)
- User submits pothole report
- Another user verifies it
- Status changes to verified
- Ward office receives email

### Performance Tests
- 1000 markers on map (should not lag)
- 50 concurrent report submissions
- Real-time updates to 100 connected clients

## Success Metrics

### MVP (Demo)
- ✅ Show 50+ reports on map (mix of types)
- ✅ Submit new report in < 10 seconds
- ✅ Voice alert triggers correctly
- ✅ Verification flow works
- ✅ Leaderboard displays

### Post-Launch
- Number of verified reports
- Reports resolved by authorities
- User retention (7-day, 30-day)
- Average time from report to verification
- Ward leaderboard engagement
