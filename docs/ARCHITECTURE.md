# Nazar - System Architecture

## Overview
Nazar is built as a modern, cloud-native application with a React PWA frontend, AWS serverless backend, and optional React Native mobile app.

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         Client Layer                             │
│                                                                  │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐     │
│  │   Web PWA    │    │   Android    │    │   Officer    │     │
│  │   (React)    │    │  (R.Native)  │    │   Dashboard  │     │
│  └──────────────┘    └──────────────┘    └──────────────┘     │
│         │                     │                    │            │
└─────────┼─────────────────────┼────────────────────┼────────────┘
          │                     │                    │
          └─────────────────────┴────────────────────┘
                                │
                    ┌───────────▼───────────┐
                    │   AWS CloudFront      │  (CDN)
                    │   + API Gateway       │
                    └───────────┬───────────┘
                                │
          ┌─────────────────────┴─────────────────────┐
          │                                            │
  ┌───────▼────────┐                        ┌─────────▼─────────┐
  │   AWS AppSync   │                        │   REST API        │
  │   (GraphQL)     │                        │   (API Gateway)   │
  └───────┬────────┘                        └─────────┬─────────┘
          │                                            │
  ┌───────▼─────────────────────────────────────────┬─┴──────────┐
  │                  AWS Lambda Functions                         │
  │                                                                │
  │  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐    │
  │  │ Report   │  │   Jam    │  │  Notify  │  │  Points  │    │
  │  │Processor │  │ Detector │  │  Ward    │  │Calculator│    │
  │  └──────────┘  └──────────┘  └──────────┘  └──────────┘    │
  └───────────────────────┬──────────────────────────────────────┘
                          │
      ┌───────────────────┼───────────────────┐
      │                   │                   │
┌─────▼─────┐      ┌──────▼──────┐     ┌─────▼─────┐
│ DynamoDB  │      │     S3      │     │    SNS    │
│  (NoSQL)  │      │  (Images)   │     │   (SMS)   │
└───────────┘      └─────────────┘     └───────────┘
      │                                       │
      │                              ┌────────▼────────┐
      │                              │       SES       │
      │                              │  (Email to      │
      │                              │   ward office)  │
      │                              └─────────────────┘
      │
┌─────▼──────────────────────────────────────────────┐
│          AWS Location Service                      │
│  (Geocoding, Reverse Geocoding, Place Search)     │
└────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────┐
│          External Services                          │
│                                                     │
│  - MapLibre GL + OpenFreeMap (keyless)             │
│  - 112 Emergency System (phone dialer)             │
│  - SMS Gateway (SNS)                               │
└────────────────────────────────────────────────────┘
```

## Component Breakdown

### 1. Frontend (Web PWA)

**Technology**: React 18 + TypeScript + Vite

**Key Libraries**:
- `react-map-gl` or `@react-google-maps/api` - Map rendering
- `zustand` - State management (lightweight)
- `react-query` - Server state management
- `tailwindcss` - Styling
- `workbox` - Service worker for PWA

**Structure**:
```
src/
├── components/
│   ├── Map/              # Map display, markers, clustering
│   ├── Report/           # Report submission forms
│   ├── DriveMode/        # Speed detection, voice alerts
│   ├── SOS/              # Emergency features
│   └── Officer/          # Officer-specific UI
├── services/
│   ├── api.service.ts    # API calls (REST + GraphQL)
│   ├── location.service.ts
│   ├── camera.service.ts
│   ├── speech.service.ts
│   └── siren.service.ts
├── hooks/
│   ├── useLocation.ts    # Geolocation hook
│   ├── useSpeed.ts       # Speed calculation
│   └── useSOS.ts         # SOS state management
└── store/
    ├── mapStore.ts       # Map state (Zustand)
    ├── userStore.ts      # User profile, role
    └── reportStore.ts    # Report state
```

**PWA Features**:
- Offline report queuing (IndexedDB)
- Background sync when connection restored
- Push notifications for officer alerts
- Installable app (Add to Home Screen)

### 2. Mobile App (Android - React Native)

**Technology**: React Native + TypeScript

**Native Modules**:
- **Accelerometer**: Detect bumps for pothole detection
- **Background Location**: Track location when app backgrounded
- **Phone Dialer**: Auto-dial 112 (requires CALL_PHONE permission)
- **SMS**: Send emergency SMS (requires SEND_SMS permission)
- **Camera**: Front camera for snatch-cam
- **Foreground Service**: Keep app alive in Drive Mode

**Shared Code**:
- 70-80% of logic shared with web app
- API services
- State management
- Business logic

**Android-Specific**:
- Native permissions flow
- Background service for Drive Mode
- System alert window for SOS
- Hardware acceleration for map rendering

### 3. Backend (AWS Serverless)

#### 3.1 API Layer

**AWS AppSync (GraphQL)**:
- Real-time subscriptions for map updates
- Optimistic UI updates
- Offline mutation queuing

```graphql
type Report @model @auth(rules: [{allow: public, operations: [read]}, {allow: private}]) {
  id: ID!
  type: ReportType!
  location: Location!
  imageUrl: String!
  status: ReportStatus!
  confirmations: Int!
  confirmedBy: [ID!]
  timestamp: AWSDateTime!
  ward: String
}

type Subscription {
  onReportCreated: Report @aws_subscribe(mutations: ["createReport"])
  onReportVerified: Report @aws_subscribe(mutations: ["verifyReport"])
}
```

**REST API (API Gateway + Lambda)**:
- SOS triggers (time-sensitive, not GraphQL)
- SMS webhooks
- Officer alerts
- File uploads (presigned S3 URLs)

#### 3.2 Lambda Functions

**1. Report Processor** (`reportProcessor.ts`)
```typescript
// Triggered on new report creation
export async function handler(event: DynamoDBStreamEvent) {
  for (const record of event.Records) {
    const report = unmarshall(record.dynamodb.NewImage);
    
    // Reverse geocode
    const address = await getAddress(report.location);
    
    // Detect ward
    const ward = await detectWard(report.location);
    
    // Check for duplicates within 20m
    const duplicates = await findDuplicates(report);
    
    // Update report with metadata
    await updateReport(report.id, { address, ward, duplicates });
  }
}
```

**2. Jam Detector** (`jamDetector.ts`)
```typescript
// Runs every 5 minutes
export async function handler(event: ScheduledEvent) {
  // Get all active Drive Mode users
  const activeSessions = await getActiveDriveSessions();
  
  // Cluster users by location (500m radius)
  const clusters = clusterByLocation(activeSessions, 500);
  
  // Detect jams (10+ users, avg speed < 10 km/h)
  const jams = clusters.filter(c => 
    c.userCount >= 10 && c.avgSpeed < 10
  );
  
  // Create jam reports
  for (const jam of jams) {
    await createJamReport(jam);
    await notifyNearestOfficer(jam);
  }
}
```

**3. Ward Notifier** (`wardNotifier.ts`)
```typescript
// Triggered when report reaches 3 confirmations
export async function handler(event: ReportVerifiedEvent) {
  const report = event.detail.report;
  
  // Get ward contact info
  const ward = await getWard(report.ward);
  if (!ward.contactEmail) return;
  
  // Format email
  const email = {
    to: ward.contactEmail,
    subject: `Citizen Report: ${report.type} in Ward ${ward.number}`,
    body: formatReportEmail(report),
    attachments: [report.imageUrl],
  };
  
  // Send via SES
  await sendEmail(email);
  
  // Log notification
  await logNotification(report.id, ward.id);
}
```

**4. Points Calculator** (`pointsCalculator.ts`)
```typescript
// Triggered on various events
export async function handler(event: PointsEvent) {
  const { userId, action, reportId } = event.detail;
  
  const points = {
    'report_submitted': 10,
    'report_verified': 20,
    'verified_others': 5,
    'report_resolved': 50,
  };
  
  await incrementPoints(userId, points[action]);
  await updateLeaderboard(userId);
  
  // Check for badge unlocks
  await checkBadges(userId);
}
```

#### 3.3 Data Storage

**DynamoDB Tables**:

1. **Reports** (Main table)
```
PK: REPORT#{id}
SK: METADATA

GSI1: WARD#{ward}#STATUS#{status}#TIMESTAMP#{timestamp}
GSI2: STATUS#{status}#TIMESTAMP#{timestamp}
GSI3: LOCATION#{geohash}
```

2. **Users**
```
PK: USER#{id}
SK: PROFILE

GSI1: ROLE#{role}#WARD#{ward}
```

3. **LiveSessions** (TTL enabled)
```
PK: SESSION#{id}
SK: METADATA
TTL: expiresAt (60 minutes)
```

4. **Wards**
```
PK: WARD#{id}
SK: INFO

GSI1: MUNICIPALITY#{id}
```

**S3 Buckets**:
- `nazar-report-images/` - Report photos (public read)
- `nazar-sos-recordings/` - Audio recordings (private)
- `nazar-static-assets/` - App assets (public, CDN)

**Lifecycle Policies**:
- Report images: Keep for 90 days, then archive to Glacier
- SOS recordings: Delete after 7 days
- Static assets: Never delete

#### 3.4 Real-time Communication

**AppSync Subscriptions**:
```typescript
// Client subscribes to map updates
const subscription = API.graphql(
  graphqlOperation(onReportCreated)
).subscribe({
  next: ({ provider, value }) => {
    const newReport = value.data.onReportCreated;
    addMarkerToMap(newReport);
  }
});
```

**WebSockets (for live location)**:
```typescript
// Officer subscribes to live session
const ws = new WebSocket('wss://api.nazar.app/live/{sessionId}');
ws.onmessage = (event) => {
  const location = JSON.parse(event.data);
  updateMarker(location);
};
```

### 4. External Integrations

#### 4.1 Map: MapLibre GL + OpenFreeMap (keyless) — as built 3 Dec 2026
- **Map rendering**: MapLibre GL 5.24.1 with OpenFreeMap vector tiles (OpenStreetMap data). No API key, no cookies, no paid service. Day style `liberty`, night style `dark`. Shows road classes, one-way arrows, flyovers, tunnels and street names. The tiles carry **no lane counts**, so the app never claims them.
- **Fallback**: no WebGL or style failure shows the legacy radar view (`LegacyProximityMap`).
- *Planned, not built:* the items below.
- **Geocoding**: Address lookup
- **Directions**: Route to jam for officers
- **Places API**: Auto-complete ward office addresses

**Cost Optimization**:
- Cache geocoding results (1km radius)
- Use AWS Location Service as fallback
- Static maps for email notifications

#### 4.2 AWS Location Service
- **Geocoding**: Reverse geocode coordinates
- **Place index**: Store ward boundaries
- **Route calculator**: Alternative to Google Directions

**Why**: AWS sponsor integration, reduce Google Maps costs

#### 4.3 SMS Gateway (AWS SNS)
- **Emergency SMS**: To trusted contacts
- **Verification SMS**: For contact verification
- **Officer alerts**: Jam notifications

#### 4.4 Email (AWS SES)
- **Ward notifications**: When reports verified
- **Weekly digest**: To ward offices
- **User reports**: Download data

## Data Flow Examples

### Example 1: Report Submission

```
1. User opens camera
   └─> Frontend: navigator.mediaDevices.getUserMedia()

2. User takes photo
   └─> Frontend: Compress image to < 500KB

3. Get location
   └─> Frontend: navigator.geolocation.getCurrentPosition()

4. Upload image to S3
   └─> Frontend → API: GET /upload-url
   └─> API → S3: Generate presigned URL
   └─> Frontend → S3: PUT image (direct upload)

5. Create report
   └─> Frontend → AppSync: createReport mutation
   └─> AppSync → Lambda: reportProcessor
   └─> Lambda → AWS Location: Reverse geocode
   └─> Lambda → DynamoDB: Spatial query for ward
   └─> Lambda → DynamoDB: Store report with metadata

6. Real-time update
   └─> AppSync: Trigger onReportCreated subscription
   └─> All connected clients: Receive new report, add marker
```

### Example 2: SOS Trigger

```
1. User presses SOS button
   └─> Frontend: Show countdown (5s)

2. Countdown completes
   └─> Frontend: Get current location (high accuracy)
   └─> Frontend → API: POST /sos/trigger
   
3. Create live session
   └─> Lambda → DynamoDB: Create SESSION#{uuid}, TTL 60min
   └─> Lambda: Generate tracking link
   
4. Send SMS to contacts
   └─> Lambda → DynamoDB: Get user's trusted contacts
   └─> Lambda → SNS: Send SMS to each verified contact
   
5. Frontend actions (parallel)
   ├─> Play siren (Web Audio API)
   ├─> Open phone dialer: tel:112
   └─> Start audio recording (MediaRecorder API)

6. Live location updates (every 30s)
   └─> Frontend → API: POST /live/{sessionId}/location
   └─> Lambda → DynamoDB: Append to locations array
   └─> Lambda → WebSocket: Broadcast to all viewers

7. User stops SOS
   └─> Frontend → API: POST /sos/{id}/stop
   └─> Lambda: Stop recording, upload to S3
   └─> Lambda → DynamoDB: Mark session as inactive
```

### Example 3: Drive Mode Voice Alert

```
1. User starts driving
   └─> Frontend: Detect speed > 15 km/h
   └─> Frontend: Enable Drive Mode UI

2. User approaches verified pothole
   └─> Frontend: Calculate distance (Haversine formula)
   └─> Frontend: If distance < 100m, trigger alert

3. Calculate side (left/right/center)
   └─> Frontend: Get user heading (compass)
   └─> Frontend: Get bearing to pothole
   └─> Frontend: Calculate relative angle

4. Generate voice alert
   └─> Frontend: Use template from REGION_CONFIG
   └─> Frontend: "Pothole ahead in 80 meters, left side"

5. Speak alert
   └─> Frontend: speechSynthesis.speak()
   └─> Frontend: Show visual indicator on map

6. User passes pothole (5 seconds later)
   └─> Frontend: Show "Still there?" prompt
   └─> User: Tap "Yes"
   └─> Frontend → AppSync: verifyReport mutation
   └─> Lambda → DynamoDB: Increment confirmations
```

## Security Architecture

### Authentication & Authorization

**Cognito User Pools**:
```
Roles:
- Citizen (default)
- Officer (requires verification code)
- Municipal Worker (requires verification code)
- Admin (manual approval)
```

**API Authorization**:
```typescript
// Public endpoints (no auth)
GET /reports
GET /live/{sessionId}
GET /public-map

// Authenticated endpoints
POST /reports
POST /reports/{id}/verify
POST /sos/trigger

// Role-based endpoints
POST /officer/respond     (Officer only)
POST /reports/{id}/resolve (Officer or Worker only)
DELETE /users/{id}        (Admin only)
```

### Data Privacy

**PII Protection**:
- Never expose user phone numbers publicly
- Anonymous usernames on leaderboards (User123)
- Strip EXIF metadata from photos
- Hash user IDs in public APIs

**Encryption**:
- TLS 1.3 for all API calls
- S3 SSE-S3 for images
- DynamoDB encryption at rest
- KMS for sensitive data (recordings)

**Rate Limiting** (AWS WAF):
```
- API calls: 100/min per IP
- Report submission: 5/hour per user
- SOS triggers: 10/day per user
- Public map: 1000/min per IP
```

## Scalability

### Expected Load (Post-Launch)
- **Users**: 100,000 DAU (India-wide rollout)
- **Reports**: 10,000/day
- **SOS events**: 100/day
- **Map views**: 500,000/day

### AWS Auto-Scaling
- **Lambda**: Concurrent executions (1000 reserved, 10000 burst)
- **DynamoDB**: On-demand pricing (auto-scales)
- **AppSync**: Auto-scales with connections
- **S3**: No scaling needed

### Performance Targets
- **API latency**: p95 < 500ms
- **Map load**: < 2s (4G network)
- **SOS SMS**: < 3s end-to-end
- **Real-time update**: < 2s propagation

### Cost Estimation (10K DAU)
```
AWS Services (Monthly):
- Lambda: 10M requests → $20
- DynamoDB: 100M reads, 10M writes → $50
- S3: 100GB storage, 1TB transfer → $30
- AppSync: 10M subscriptions → $40
- SNS: 10K SMS → $7
- SES: 1K emails → $0.10
- CloudFront: 1TB transfer → $80
Total: ~$227/month
```

## Disaster Recovery

### Backup Strategy
- **DynamoDB**: Point-in-time recovery enabled
- **S3**: Versioning enabled, cross-region replication
- **Code**: GitHub (3 copies: local, GitHub, Amplify)

### Monitoring
- **CloudWatch**: Lambda errors, API latency, DDB throttles
- **X-Ray**: Distributed tracing
- **Sentry**: Frontend error tracking
- **Custom metrics**: SOS success rate, SMS delivery rate

### Incident Response
1. **Detection**: CloudWatch alarm triggers
2. **Alert**: SNS → PagerDuty → On-call engineer
3. **Diagnosis**: Check X-Ray traces, Sentry logs
4. **Mitigation**: Scale up, rollback, or failover
5. **Post-mortem**: Document and improve

## Deployment Strategy

### Environments
- **Dev**: Local (Amplify sandbox)
- **Staging**: AWS (amplify sandbox --profile staging)
- **Production**: AWS (amplify deploy --branch main)

### CI/CD Pipeline (GitHub Actions)
```yaml
name: Deploy
on:
  push:
    branches: [main]

jobs:
  test:
    - Run unit tests
    - Run E2E tests
    - Lint code
  
  deploy-backend:
    - Deploy Amplify backend
    - Run smoke tests
  
  deploy-frontend:
    - Build React app
    - Deploy to S3 + CloudFront
    - Invalidate cache
```

### Zero-Downtime Deployment
- **Backend**: Lambda versioning + aliases
- **Frontend**: Blue-green via CloudFront behaviors
- **Database**: Schema changes with backward compatibility

## Future Architecture Improvements

### Phase 2 (Post-Hackathon)
- **ML Model**: YOLOv8 for pothole image classification
- **Kafka/Kinesis**: Stream processing for real-time jam detection
- **Redis**: Caching layer for frequently accessed reports
- **CDN optimization**: Edge caching for map tiles

### Phase 3 (Scale to 1M users)
- **Multi-region**: Deploy in EU, US for global expansion
- **GraphQL Federation**: Split schema by domain
- **Microservices**: Separate civic, safety, officer domains
- **Data lake**: S3 + Athena for analytics

---

**Last Updated**: November 29, 2026  
**Version**: 1.0 (Kiroween 2026 MVP)
