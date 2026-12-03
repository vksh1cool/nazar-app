# Personal Safety Module - Technical Specification

> **Status (3 Dec 2026, written with Claude Code). This is the plan; not all of it is built.**
> - Built (web app): the SOS button, a 5 second cancellable countdown, the 112 dialer (`tel:`),
>   the siren, and an `sms:` link with your location that opens your SMS app. You press send.
> - Not built: live tracking (the SMS template's tracking link and 30 s updates), automatic SMS,
>   audio recording, snatch-cam, shake and widget triggers, contact verification by OTP, and any
>   backend. Sections below that describe these are design notes, not features.

## Module Overview
The Personal Safety module provides emergency SOS and anti-theft features for personal security. India-first with women's safety as primary use case.

## Functional Requirements

### 1. SOS Button (Priority: MUST)

#### 1.1 Activation Methods
Three ways to trigger SOS:

| Method | Description | Implementation |
|--------|-------------|----------------|
| Button | Large red button on home screen | Always visible, bottom-right |
| Widget | Home screen widget | Android only, 1x1 widget |
| Gesture | Shake phone 3 times in 2 seconds | Background accelerometer |

#### 1.2 Countdown & Cancel
```typescript
interface SOSState {
  triggered: boolean;
  countdown: number;        // seconds (default: 5)
  cancelable: boolean;
  activatedAt: number;
  activatedBy: 'button' | 'widget' | 'shake';
}
```

**Flow:**
1. User triggers SOS
2. Full-screen overlay appears
3. Large countdown: "5... 4... 3... 2... 1..."
4. Giant "CANCEL" button (60% of screen)
5. If not canceled, execute SOS actions
6. No way to stop once countdown reaches 0

**UI Requirements:**
- **Haptic feedback:** Vibrate on trigger
- **Audio feedback:** Beep every second during countdown
- **Visual:** Red pulsing background
- **Accessibility:** High contrast, large text

#### 1.3 SOS Actions (Sequential)
When countdown completes, execute in order:

```typescript
const SOS_ACTIONS = [
  { order: 1, action: 'captureLocation', critical: true },
  { order: 2, action: 'sendSMS', critical: true },
  { order: 3, action: 'playSiren', critical: false },
  { order: 4, action: 'call112', critical: true },
  { order: 5, action: 'startRecording', critical: false },
];
```

### 2. SMS to Trusted Contacts (Priority: MUST)

#### 2.1 Trusted Contacts Setup
```typescript
interface TrustedContact {
  id: string;
  name: string;
  phone: string;              // E.164 format: +91XXXXXXXXXX
  priority: number;           // 1 = primary, 2 = secondary, etc.
  verified: boolean;          // Sent verification SMS
  addedAt: number;
}

const LIMITS = {
  minContacts: 1,
  maxContacts: 5,
  verificationRequired: true,
};
```

**Setup flow:**
1. User adds contact (name + phone)
2. App sends verification SMS: "You've been added as an emergency contact for [Name] in Nazar app. Reply YES to confirm."
3. Contact replies YES
4. Mark as verified
5. Only send SOS to verified contacts

#### 2.2 SOS Message Format
```typescript
interface SOSMessage {
  template: string;
  variables: {
    name: string;
    location: string;
    mapLink: string;
    timestamp: string;
  };
}

// Template:
const SMS_TEMPLATE = `
🚨 EMERGENCY: {name} needs help!

Location: {location}
Live tracking: {mapLink}
Time: {timestamp}

This is an automated SOS from Nazar app.
`;

// Example output:
🚨 EMERGENCY: Priya needs help!

Location: MG Road, Bangalore
Live tracking: https://nazar.app/live/abc123
Time: 29 Nov 2026, 10:45 PM

This is an automated SOS from Nazar app.
```

#### 2.3 Live Location Sharing
- Generate unique tracking link: `https://nazar.app/live/{sessionId}`
- Update location every 30 seconds
- Share via SMS (sent immediately)
- Keep active for 60 minutes or until user stops it
- No authentication required to view (emergency access)

**Tracking page shows:**
- Real-time location marker on map
- Address
- Last updated timestamp
- Battery level
- "Contact them" button (pre-filled SMS)

```typescript
interface LiveSession {
  id: string;
  userId: string;
  startedAt: number;
  expiresAt: number;          // startedAt + 60 minutes
  active: boolean;
  locations: Array<{
    lat: number;
    lng: number;
    accuracy: number;
    timestamp: number;
    battery: number;          // percentage
  }>;
}
```

> **As built (web app, 3 Dec 2026, written with Claude Code):** a browser cannot send an SMS on its
> own and there is no SNS backend yet. After the countdown, the SOS screen shows **Text my location**:
> an `sms:` link that opens the phone's SMS app with saved trusted contacts (if any) and a prefilled
> message with a Google Maps link. The user presses Send. Code: `web-app/src/components/SOS/sosMessage.ts`.
> The live-tracking link is left out until a live-tracking page exists. Tests: `npm run test:sos`.

### 3. Emergency Call to 112 (Priority: MUST)

#### 3.1 Auto-Dialer
```typescript
interface EmergencyCall {
  number: string;             // From REGION_CONFIG.emergencyNumber
  autoConnect: boolean;       // true = auto-dial, no user action
  hangUpAfter?: number;       // seconds (optional timeout)
}

// Implementation (web):
function call112() {
  window.location.href = `tel:${REGION_CONFIG.emergencyNumber}`;
}

// Implementation (Android):
// Use native Intent
const intent = new Intent(Intent.ACTION_CALL);
intent.setData(Uri.parse(`tel:${REGION_CONFIG.emergencyNumber}`));
startActivity(intent);
```

**Considerations:**
- **Web:** Can only open dialer, cannot auto-dial (browser security)
- **Android:** Can auto-dial with CALL_PHONE permission
- **iOS:** Can only open dialer (iOS security)
- **MVP Decision:** Auto-dial on Android, open dialer on web/iOS

#### 3.2 Pre-Call Screen (Android only)
Show 3-second screen before dialing:
```
Calling 112 in 3... 2... 1...

[CANCEL]
```

This gives user a chance to stop if accidental.

### 4. Loud Siren (Priority: MUST)

#### 4.1 Audio Specifications
```typescript
const SIREN_CONFIG = {
  frequency: 1000,            // Hz (pure tone, not ultrasonic)
  volume: 1.0,                // Maximum
  pattern: 'alternating',     // 1000Hz ↔ 800Hz every 500ms
  duration: 60,               // seconds
  overrideSilent: true,       // Play even if phone on silent
};
```

**Why 1000Hz:**
- Audible to all ages (not ultrasonic)
- Easily reproducible by phone speakers
- Distinct from normal sounds
- Attention-grabbing

#### 4.2 Implementation (Web Audio API)
```typescript
class SirenService {
  private audioContext: AudioContext;
  private oscillator: OscillatorNode;
  private gainNode: GainNode;

  playSiren() {
    this.audioContext = new AudioContext();
    this.oscillator = this.audioContext.createOscillator();
    this.gainNode = this.audioContext.createGain();

    this.oscillator.type = 'sine';
    this.oscillator.frequency.setValueAtTime(1000, this.audioContext.currentTime);
    
    this.gainNode.gain.setValueAtTime(1.0, this.audioContext.currentTime);

    this.oscillator.connect(this.gainNode);
    this.gainNode.connect(this.audioContext.destination);

    this.oscillator.start();

    // Alternate frequency every 500ms
    setInterval(() => {
      const current = this.oscillator.frequency.value;
      this.oscillator.frequency.setValueAtTime(
        current === 1000 ? 800 : 1000,
        this.audioContext.currentTime
      );
    }, 500);

    // Auto-stop after 60 seconds
    setTimeout(() => this.stopSiren(), 60000);
  }

  stopSiren() {
    this.oscillator?.stop();
    this.audioContext?.close();
  }
}
```

#### 4.3 Override Silent Mode
- **Web:** Cannot override (browser limitation)
- **Android:** Use `AudioManager.STREAM_ALARM` (overrides silent)
- **iOS:** Cannot override (iOS limitation)
- **Solution:** Show warning on setup: "Ensure phone is not on silent for siren to work"

### 5. Audio Recording (Priority: SHOULD)

#### 5.1 Recording Specs
```typescript
const RECORDING_CONFIG = {
  format: 'webm',             // Web standard
  codec: 'opus',              // Good compression
  bitrate: 32000,             // 32 kbps (voice quality)
  channels: 1,                // Mono
  maxDuration: 3600,          // 60 minutes
  autoUpload: true,           // Upload to S3 when SOS ends
};
```

#### 5.2 Implementation
```typescript
class AudioRecorder {
  private mediaRecorder: MediaRecorder;
  private chunks: Blob[] = [];

  async startRecording() {
    const stream = await navigator.mediaDevices.getUserMedia({ 
      audio: {
        echoCancellation: false,  // Capture environment
        noiseSuppression: false,
        autoGainControl: false,
      }
    });

    this.mediaRecorder = new MediaRecorder(stream, {
      mimeType: 'audio/webm;codecs=opus',
      audioBitsPerSecond: 32000,
    });

    this.mediaRecorder.ondataavailable = (e) => {
      this.chunks.push(e.data);
    };

    this.mediaRecorder.start(10000); // 10-second chunks
  }

  async stopRecording(): Promise<Blob> {
    return new Promise((resolve) => {
      this.mediaRecorder.onstop = () => {
        const blob = new Blob(this.chunks, { type: 'audio/webm' });
        resolve(blob);
      };
      this.mediaRecorder.stop();
    });
  }
}
```

#### 5.3 Storage & Privacy
- **Storage:** S3, encrypted at rest
- **Access:** Only the user (via authenticated API)
- **Retention:** 7 days, then auto-delete
- **Sharing:** User can download or share with authorities
- **Consent:** Explicit opt-in required, default OFF

### 6. Anti-Theft / Snatch-Cam (Priority: COULD - Android Only)

#### 6.1 Trigger Conditions
```typescript
const SNATCH_CAM_CONFIG = {
  enabled: false,             // Opt-in only
  wrongPINAttempts: 2,        // Trigger after 2 wrong attempts
  camera: 'front',            // Front camera (captures thief)
  silent: true,               // No shutter sound
  storage: 'local',           // Store on device only
  sendTo: 'trustedContacts',  // SMS photo to contacts
};
```

#### 6.2 Implementation Flow
1. User enables Snatch-Cam in settings
2. User enters wrong PIN/password
3. System intercepts (via accessibility service on Android)
4. After 2nd wrong attempt:
   - Silently capture front camera photo
   - Get current GPS location
   - Store locally in encrypted folder
   - Optionally SMS photo + location to trusted contacts

#### 6.3 Privacy & Legal Considerations
**Warning shown on enable:**
```
Snatch-Cam will photograph anyone who enters 
your PIN wrong 2 times. Photos are stored only 
on your device and sent only to your trusted 
contacts. 

By enabling, you confirm:
✓ You own this device
✓ You will only use this for theft recovery
✓ You comply with local privacy laws

[Cancel] [Enable]
```

**Data handling:**
- Photo stored in app-private encrypted storage
- Never uploaded to cloud automatically
- User can view/delete photos in Settings
- SMS sent only if user opted in

#### 6.4 Technical Limitations
- **iOS:** Not possible (iOS doesn't allow background camera access)
- **Android 10+:** Requires background camera permission (users may deny)
- **Custom ROMs:** May not work consistently
- **MVP Decision:** Skip for demo, document as "coming soon"

### 7. SOS History & Management (Priority: SHOULD)

#### 7.1 SOS Log
```typescript
interface SOSEvent {
  id: string;
  triggeredAt: number;
  triggeredBy: 'button' | 'widget' | 'shake';
  canceled: boolean;
  canceledAt?: number;
  actions: Array<{
    action: string;
    success: boolean;
    error?: string;
    timestamp: number;
  }>;
  location: {
    lat: number;
    lng: number;
    address: string;
  };
  contactsNotified: string[];  // Contact IDs
  recordingUrl?: string;
  liveSessionId?: string;
}
```

#### 7.2 History View
Show list of past SOS events:
- Date & time
- Location
- Canceled or Completed
- Which actions succeeded/failed
- Access recording (if exists)
- Deactivate live session (if still active)

**Use case:** Review what happened, download recording for evidence

### 8. Permissions Required

#### 8.1 Web App
```typescript
const WEB_PERMISSIONS = [
  'geolocation',              // Location for SOS
  'camera',                   // For civic reports (not SOS)
  'microphone',               // For audio recording (opt-in)
];
```

#### 8.2 Android App
```xml
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_BACKGROUND_LOCATION" />
<uses-permission android:name="android.permission.CAMERA" />
<uses-permission android:name="android.permission.CALL_PHONE" />
<uses-permission android:name="android.permission.SEND_SMS" />
<uses-permission android:name="android.permission.RECORD_AUDIO" />
<uses-permission android:name="android.permission.VIBRATE" />
<uses-permission android:name="android.permission.WAKE_LOCK" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
```

**Permission flow:**
1. Request location, camera, SMS at first launch
2. Request CALL_PHONE when user adds first trusted contact
3. Request RECORD_AUDIO only if user opts into recording
4. Request CAMERA (for snatch-cam) only if user enables it

## Data Flow

### SOS Trigger Flow
```
User triggers SOS
  ↓
Show countdown screen (5s)
  ↓ (if not canceled)
1. Get current location (high accuracy)
2. Create live session in DB
3. Generate tracking link
4. Send SMS to all verified trusted contacts
5. Play siren (Web Audio API)
6. Open phone dialer to 112
7. Start audio recording (if opted in)
8. Update live location every 30s
  ↓
User manually stops SOS
  ↓
1. Stop siren
2. Stop recording
3. Upload recording to S3
4. Mark live session as ended
5. Log SOS event
```

### Live Location Update Flow
```
Every 30 seconds:
  ↓
Get current GPS position
  ↓
API → DynamoDB (append to live session locations)
  ↓
AppSync → GraphQL subscription
  ↓
All viewers of tracking link (real-time update)
```

### Trusted Contact Verification Flow
```
User adds contact
  ↓
Frontend → API (create pending contact)
  ↓
Lambda → SNS (send verification SMS)
  ↓
Contact replies "YES"
  ↓
SNS → Lambda (process reply)
  ↓
Lambda → DynamoDB (mark contact as verified)
```

## API Endpoints

### POST /sos/trigger
Trigger SOS event
```typescript
Request:
{
  triggeredBy: 'button' | 'widget' | 'shake';
  location: { lat: number; lng: number; accuracy: number };
}

Response:
{
  sosId: string;
  liveSessionId: string;
  trackingLink: string;
  contactsNotified: number;
}
```

### POST /sos/:id/stop
Stop active SOS
```typescript
Request:
{
  reason: 'manual' | 'timeout' | 'resolved';
}

Response:
{
  duration: number;         // seconds
  actionsExecuted: string[];
  recordingUrl?: string;
}
```

### GET /live/:sessionId
Get live session data (public, no auth)
```typescript
Response:
{
  active: boolean;
  startedAt: number;
  expiresAt: number;
  currentLocation: {
    lat: number;
    lng: number;
    address: string;
    accuracy: number;
    battery: number;
    updatedAt: number;
  };
  locationHistory: Array<{
    lat: number;
    lng: number;
    timestamp: number;
  }>;
}
```

### POST /contacts
Add trusted contact
```typescript
Request:
{
  name: string;
  phone: string;              // E.164 format
}

Response:
{
  contactId: string;
  verificationSent: boolean;
  status: 'pending';
}
```

### PUT /contacts/:id/verify
Verify contact (called by SMS webhook)
```typescript
Request:
{
  verificationCode: string;
}

Response:
{
  verified: boolean;
}
```

## Database Schema

### SOS Events Table
```
PK: SOS#{id}
SK: METADATA

Attributes:
- id (String)
- userId (String)
- triggeredAt (Number)
- triggeredBy (String)
- canceled (Boolean)
- actions (List)
- location (Map)
- contactsNotified (StringSet)
- recordingUrl (String)
- liveSessionId (String)

GSI1:
- PK: USER#{userId}
- SK: TRIGGERED#{timestamp}
(for user's SOS history)
```

### Live Sessions Table
```
PK: SESSION#{id}
SK: METADATA

Attributes:
- id (String)
- userId (String)
- startedAt (Number)
- expiresAt (Number)
- active (Boolean)
- locations (List)

TTL: expiresAt (auto-delete after 60 minutes)
```

### Trusted Contacts Table
```
PK: USER#{userId}
SK: CONTACT#{contactId}

Attributes:
- id (String)
- userId (String)
- name (String)
- phone (String)
- priority (Number)
- verified (Boolean)
- addedAt (Number)
```

## Security & Privacy

### Public Data
- Live session locations (necessary for emergency)
- SOS event timestamps (for contact tracking)

### Private Data
- User phone numbers
- Trusted contact details
- Audio recordings
- SOS history (only user can access)
- Snatch-cam photos

### Encryption
- Audio recordings: Encrypted at rest (S3 SSE)
- Snatch-cam photos: Encrypted locally (AES-256)
- Live session IDs: Cryptographically random (UUID v4)

### Rate Limiting
```typescript
const SOS_RATE_LIMITS = {
  triggers: { max: 10, per: 'day' },        // Prevent abuse
  liveView: { max: 100, per: 'hour' },      // Per session
};
```

### Abuse Prevention
- **Too many SOS triggers:** Soft-lock (require PIN to unlock)
- **Fake emergencies:** Flag account for review
- **Live session spam:** Rate limit link creation

## Error Handling

### Location Errors
- **Permission denied:** Show error, cannot proceed with SOS
- **Low accuracy:** Proceed anyway (some location better than none)
- **Timeout:** Use last known location, show warning

### SMS Errors
- **Permission denied:** Log error, show warning, proceed with other actions
- **Network unavailable:** Queue SMS, retry when online
- **Invalid phone number:** Skip that contact, notify others

### Call Errors
- **Permission denied:** Show error, guide user to enable
- **No SIM card:** Show error, skip call action
- **Dialer unavailable:** Log error, proceed with other actions

### Audio Errors
- **Microphone denied:** Skip recording, show warning
- **Storage full:** Skip recording, show warning
- **Recording failed:** Log error, proceed with other actions

## Performance Requirements

- **SOS trigger to SMS sent:** < 3 seconds
- **Live location update latency:** < 5 seconds
- **Siren start latency:** < 1 second
- **Tracking page load:** < 2 seconds (on 4G)

## Testing Requirements

### Unit Tests
- Countdown timer accuracy
- SMS message formatting
- Location distance calculation
- Audio recording start/stop

### Integration Tests
- Full SOS flow (mock SMS/call)
- Live session creation and updates
- Trusted contact verification
- Recording upload to S3

### E2E Tests (Playwright)
```typescript
test('SOS flow', async () => {
  // 1. Add trusted contact
  await addContact('John', '+919876543210');
  
  // 2. Trigger SOS
  await clickSOSButton();
  
  // 3. Wait for countdown
  await expect(page.locator('countdown')).toHaveText('5');
  await page.waitForTimeout(5000);
  
  // 4. Verify SMS sent
  await expect(mockSMS).toHaveBeenCalledWith('+919876543210');
  
  // 5. Verify tracking link created
  const link = await page.locator('tracking-link').textContent();
  expect(link).toContain('https://nazar.app/live/');
  
  // 6. Stop SOS
  await clickStopButton();
});
```

### Manual Test Cases
- [ ] SOS triggers correctly from button
- [ ] SOS triggers correctly from shake
- [ ] Countdown cancels properly
- [ ] SMS sent to all verified contacts
- [ ] 112 dialer opens (or auto-dials on Android)
- [ ] Siren plays at full volume
- [ ] Live location updates every 30s
- [ ] Tracking link accessible without login
- [ ] Audio recording saves correctly
- [ ] Snatch-cam captures photo (Android)
- [ ] All works in airplane mode → online transition

## Accessibility

### Visual
- High contrast SOS button (red on white)
- Large text during countdown (72px)
- Clear cancel button (60% of screen)

### Motor
- Large touch targets (min 48x48 dp)
- Shake gesture adjustable sensitivity
- Voice command support (future)

### Cognitive
- Simple language ("Help is coming")
- Clear visual feedback (countdown numbers)
- One-action SOS (no complex menus)

## Legal & Ethical Considerations

### Disclaimer (Shown on First SOS Setup)
```
Nazar SOS is a tool to help you in emergencies, but:

✗ It is NOT a substitute for calling emergency services
✗ We cannot guarantee SMS delivery or location accuracy
✗ Response time depends on your trusted contacts
✓ Always call 112 for immediate police/medical help

By using SOS, you agree to these terms.

[I Understand]
```

### Data Retention
- Live sessions: Auto-delete after 60 minutes
- Audio recordings: Delete after 7 days
- SOS logs: Keep for 90 days, then archive

### Compliance
- **India:** No specific SOS app regulations (use common sense)
- **GDPR (future EU expansion):** Right to delete SOS data
- **COPPA (future US expansion):** No SOS for users under 13

## Success Metrics

### MVP (Demo)
- ✅ SOS trigger to SMS < 3 seconds
- ✅ Countdown works correctly
- ✅ Tracking link accessible
- ✅ Siren plays audibly

### Post-Launch
- Number of SOS triggers (but NOT outcomes - privacy)
- Average response time (tracked contacts clicking link)
- False activation rate (canceled in countdown)
- Feature adoption (% users who add contacts)

## Future Enhancements

### Phase 2
- Voice command: "Hey Nazar, emergency!"
- Video recording (not just audio)
- Bluetooth panic button integration
- Integration with private security services

### Phase 3
- Smartwatch SOS trigger
- Car accident detection (accelerometer + GPS)
- Medical info card (blood type, allergies)
- Anonymous crowd-sourced safety score per area
