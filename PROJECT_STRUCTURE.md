# Nazar - Project Structure & Tech Stack

## Overview
Nazar ("The city's third eye") is an India-first civic safety app for Kiroween 2026 Hackathon.
Deadline: December 4, 2026 (5 days)

## Tech Stack Decision

### Phase 1: Web App (MVP - Days 1-3)
**Frontend:**
- React + TypeScript + Vite
- Tailwind CSS for rapid UI
- PWA capabilities (installable, works offline)

**Maps & Location:**
- Google Maps JavaScript API (or Mapbox GL JS)
- AWS Location Service (sponsor integration point)
- Geolocation API

**Backend & Database:**
- AWS Amplify Gen 2
- DynamoDB for real-time data
- S3 for image storage
- Lambda for serverless functions
- Cognito for auth (officer/worker verification)

**Real-time Updates:**
- AWS AppSync (GraphQL subscriptions)
- WebSockets for live location sharing

**Audio/Media:**
- Web Audio API for siren
- MediaDevices API for camera
- Speech Synthesis API for Drive Mode

### Phase 2: Android App (Days 4-5)
- React Native or Flutter (reuse web logic)
- Native modules for:
  - Accelerometer (pothole detection)
  - Background location
  - Front camera capture (snatch-cam)
  - Emergency dialer

## Project Structure

```
nazar-app/
├── .kiro/
│   ├── steering/
│   │   ├── india-first-rules.md
│   │   ├── safety-features.md
│   │   ├── civic-reporting.md
│   │   └── aws-integration.md
│   ├── hooks/
│   │   ├── auto-test-sos.json
│   │   └── code-quality.json
│   └── specs/
│       ├── civic-map-spec.md
│       └── personal-safety-spec.md
│
├── docs/
│   ├── ARCHITECTURE.md
│   ├── API_DESIGN.md
│   ├── HACKATHON_SUBMISSION.md
│   ├── DEMO_SCRIPT.md
│   └── EDGE_CASES.md
│
├── web-app/
│   ├── public/
│   │   ├── manifest.json
│   │   ├── service-worker.js
│   │   └── assets/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Map/
│   │   │   │   ├── MapView.tsx
│   │   │   │   ├── PotholeMarker.tsx
│   │   │   │   ├── GarbageMarker.tsx
│   │   │   │   └── JamMarker.tsx
│   │   │   ├── Report/
│   │   │   │   ├── ReportButton.tsx
│   │   │   │   ├── PotholeReport.tsx
│   │   │   │   ├── GarbageReport.tsx
│   │   │   │   └── JamReport.tsx
│   │   │   ├── DriveMode/
│   │   │   │   ├── DriveModeView.tsx
│   │   │   │   ├── VoiceAlert.tsx
│   │   │   │   └── SpeedDetector.tsx
│   │   │   ├── SOS/
│   │   │   │   ├── SOSButton.tsx
│   │   │   │   ├── SOSCountdown.tsx
│   │   │   │   ├── EmergencyCall.tsx
│   │   │   │   └── LocationShare.tsx
│   │   │   ├── Officer/
│   │   │   │   ├── OfficerDashboard.tsx
│   │   │   │   ├── JamAlert.tsx
│   │   │   │   └── RouteView.tsx
│   │   │   └── Gamification/
│   │   │       ├── LeaderBoard.tsx
│   │   │       └── PointsDisplay.tsx
│   │   ├── services/
│   │   │   ├── location.service.ts
│   │   │   ├── camera.service.ts
│   │   │   ├── speech.service.ts
│   │   │   ├── siren.service.ts
│   │   │   ├── sms.service.ts
│   │   │   └── api.service.ts
│   │   ├── store/
│   │   │   ├── reportStore.ts
│   │   │   ├── userStore.ts
│   │   │   └── mapStore.ts
│   │   ├── utils/
│   │   │   ├── geo.utils.ts
│   │   │   ├── verification.utils.ts
│   │   │   └── constants.ts
│   │   ├── hooks/
│   │   │   ├── useLocation.ts
│   │   │   ├── useCamera.ts
│   │   │   ├── useSpeed.ts
│   │   │   └── useSOS.ts
│   │   ├── types/
│   │   │   ├── report.types.ts
│   │   │   ├── user.types.ts
│   │   │   └── map.types.ts
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   └── index.css
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   └── tailwind.config.js
│
├── android-app/
│   ├── android/
│   ├── ios/ (optional)
│   ├── src/
│   │   ├── screens/
│   │   ├── components/
│   │   ├── services/
│   │   │   ├── AccelerometerService.ts
│   │   │   ├── BackgroundLocation.ts
│   │   │   └── SnatchCam.ts
│   │   └── native-modules/
│   ├── package.json
│   └── app.json
│
├── backend/
│   ├── amplify/
│   │   ├── auth/
│   │   ├── data/
│   │   │   ├── schema.graphql
│   │   │   └── resolvers/
│   │   ├── functions/
│   │   │   ├── reportProcessor/
│   │   │   ├── jamDetector/
│   │   │   ├── officerNotifier/
│   │   │   └── pointsCalculator/
│   │   └── storage/
│   ├── lambda/
│   │   ├── reportHandler.ts
│   │   ├── verificationHandler.ts
│   │   └── jamAnalyzer.ts
│   └── amplify.yml
│
├── scripts/
│   ├── generate-fake-users.ts
│   ├── seed-data.ts
│   └── deploy.sh
│
├── tests/
│   ├── e2e/
│   │   ├── sos-flow.spec.ts
│   │   ├── report-flow.spec.ts
│   │   └── drive-mode.spec.ts
│   └── unit/
│
├── assets/
│   ├── icons/
│   ├── sounds/
│   │   └── siren.mp3
│   └── images/
│
├── README.md
├── package.json
├── .env.example
└── .gitignore
```

## Data Models

### Report
```typescript
{
  id: string;
  type: 'pothole' | 'garbage' | 'jam';
  location: { lat: number; lng: number; address: string };
  imageUrl: string;
  status: 'unverified' | 'verified' | 'resolved';
  confirmations: number;
  reportedBy: string;
  timestamp: number;
  ward?: string;
  municipalBody?: string;
}
```

### User
```typescript
{
  id: string;
  role: 'citizen' | 'officer' | 'worker';
  name?: string;
  phone?: string;
  trustedContacts: Array<{ name: string; phone: string }>;
  points: number;
  ward?: string;
  verificationCode?: string;
}
```

### JamData
```typescript
{
  id: string;
  location: { lat: number; lng: number };
  affectedUserCount: number;
  avgSpeed: number;
  severity: 'low' | 'medium' | 'high';
  nearestOfficer?: string;
  timestamp: number;
}
```

## Edge Cases & Mitigation

### Location & Permission
- **No GPS:** Fallback to network location, show accuracy warning
- **Permission denied:** Disable Drive Mode, allow manual location entry
- **GPS drift:** Cluster nearby reports within 20m radius

### Camera & Media
- **No camera:** Allow gallery upload
- **Storage full:** Compress images before upload (max 500KB)
- **Low light:** Flash toggle, brightness boost

### Network & Connectivity
- **Offline:** Queue reports, sync when online (IndexedDB)
- **Slow connection:** Show progress, allow cancel
- **Failed upload:** Retry with exponential backoff

### SOS & Emergency
- **No network during SOS:** Store locally, auto-send when connected
- **Wrong SMS permission:** Show warning, guide to settings
- **No trusted contacts:** Fallback to 112 only
- **False activation:** 5-second countdown with large cancel button

### Drive Mode
- **Speed detection fails:** Manual start/stop button
- **Background mode iOS:** Use foreground audio trick
- **Screen lock:** Keep screen on, dim brightness

### Anti-theft
- **Camera access denied:** Log attempt only, skip photo
- **Storage full:** Overwrite oldest photo
- **Device owner forgot PIN:** Respect system security

### Verification & Spam
- **Fake reports:** Require 3+ confirmations for verification
- **Report flooding:** Rate limit per user (5/hour)
- **Photo manipulation:** Hash-based duplicate detection

### Officer Mode
- **No officers online:** Queue alerts, send SMS
- **Multiple jams:** Priority based on severity + user count
- **Privacy:** Don't show citizen names/contact

## AWS Integration Points (Sponsor Visibility)

1. **AWS Location Service** - Geocoding, place indexing
2. **AWS Amplify** - Hosting, Auth, API, Storage
3. **DynamoDB** - Real-time report database
4. **Lambda** - Serverless processing
5. **S3** - Image storage with CDN
6. **CloudWatch** - Monitoring for demo
7. **SES** - Email notifications to authorities

## Kiro Visibility (Judging Criteria)

1. **Vibe Coding:** Live-code with Kiro during demo
2. **Agent Hooks:** Auto-test SOS flow after every change
3. **Steering Docs:** India-first rules, safety guidelines
4. **Specs:** Detailed markdown specs for both modules
5. **MCP Usage:** AWS resource management via MCP

## MVP Priority (5-day plan)

### Day 1: Foundation
- ✅ Project setup
- ✅ Map integration
- ✅ Basic report flow (pothole/garbage)
- ✅ Image upload

### Day 2: Core Features
- ✅ Drive Mode UI
- ✅ Voice alerts
- ✅ Report verification system
- ✅ Speed detection

### Day 3: Safety Features
- ✅ SOS button + countdown
- ✅ SMS to trusted contacts
- ✅ 112 dialer integration
- ✅ Siren (loud audio)

### Day 4: Polish & Android
- ✅ Gamification (points/leaderboard)
- ✅ Officer mode UI
- ✅ Fake jam detection
- ✅ Start Android app setup

### Day 5: Testing & Submission
- ✅ E2E testing
- ✅ Demo video recording
- ✅ Documentation
- ✅ Devpost submission

## Demo Video Structure (3 minutes)

1. **Hook (15s):** "200M two-wheeler riders in India face potholes daily"
2. **Problem (30s):** Show real pothole, explain civic reporting gap
3. **Solution (90s):** 
   - Map with reports
   - Drive Mode voice alert
   - SOS activation
   - Officer getting jam alert
4. **Kiro Integration (30s):** Show specs, steering, hooks in action
5. **AWS Integration (15s):** Mention AWS services used
6. **Call to Action (10s):** "Nazar - The city's third eye"

## Testing Strategy

### Manual Testing
- Different phone models (Android 8+)
- Various network conditions
- Low battery scenarios
- Different cities/wards

### Automated Testing
- Jest for unit tests
- Playwright for E2E
- SOS flow auto-tested via Kiro hook

### Load Testing (Demo)
- 50 fake users generating jam data
- Concurrent report submissions
- Real-time map updates
