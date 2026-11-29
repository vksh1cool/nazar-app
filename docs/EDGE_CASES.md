# Nazar - Edge Cases & Mitigation Strategies

## Location & GPS

### Edge Case: GPS Permission Denied
**Scenario**: User denies location permission  
**Impact**: Cannot submit reports, Drive Mode unusable, SOS has no location  
**Mitigation**:
- Show clear explanation why location is needed
- Provide in-app guide to enable permissions
- Disable features gracefully (grey out buttons)
- For reports: Allow manual pin placement on map
- For SOS: Show warning but proceed (better than nothing)

### Edge Case: Low GPS Accuracy
**Scenario**: GPS accuracy > 50m (common indoors, urban canyons)  
**Impact**: Report location incorrect, wrong ward detected  
**Mitigation**:
- Show accuracy indicator on map (circle radius)
- Warn user: "Low accuracy. Try moving outdoors."
- Allow user to manually adjust pin
- Store accuracy in report metadata
- Don't auto-verify reports with accuracy > 100m

### Edge Case: GPS Drift
**Scenario**: GPS jumps around while stationary  
**Impact**: False speed detection, Drive Mode triggered  
**Mitigation**:
- Use Kalman filter for location smoothing
- Require sustained speed > 15 km/h for 10 seconds
- Ignore single outlier readings
- Manual Drive Mode toggle as fallback

### Edge Case: No GPS (Airplane Mode)
**Scenario**: User in airplane mode or no GPS hardware  
**Impact**: App completely unusable  
**Mitigation**:
- Detect offline mode on app launch
- Show "Offline mode" banner
- Allow viewing existing reports (cached)
- Queue new reports for later submission
- Use network location as fallback (IP-based)

### Edge Case: Location Timeout
**Scenario**: GPS takes > 30 seconds to get fix  
**Impact**: User frustration, abandoned report  
**Mitigation**:
- Show loading indicator with progress
- Use last known location as fallback
- Allow manual location entry
- Timeout after 30s and suggest manual pin

## Camera & Media

### Edge Case: Camera Permission Denied
**Scenario**: User denies camera access  
**Impact**: Cannot take photos for reports  
**Mitigation**:
- Explain why camera is needed
- Offer gallery picker as alternative
- Show in-app permission guide
- For civic reports: Fall back to gallery
- For snatch-cam: Disable feature entirely

### Edge Case: Camera Unavailable
**Scenario**: Camera in use by another app, or hardware failure  
**Impact**: Cannot capture photo  
**Mitigation**:
- Detect camera availability before opening
- Show error: "Camera is busy. Close other apps."
- Retry button
- Fallback to gallery selection

### Edge Case: Storage Full
**Scenario**: Phone storage < 10MB  
**Impact**: Cannot save photos, recordings  
**Mitigation**:
- Check available storage before capture
- Compress images more aggressively (JPEG quality: 60)
- Warn user: "Low storage. Free up space."
- For SOS recording: Skip recording, log error

### Edge Case: Low Light Photo
**Scenario**: Photo taken at night, pothole not visible  
**Impact**: Report might get rejected by community  
**Mitigation**:
- Detect low light (camera exposure time)
- Suggest: "Use flash for better visibility"
- Auto-enable flash if available
- Don't auto-reject dark photos (might be streetlight-lit)

### Edge Case: Image Upload Failed
**Scenario**: Network drops during S3 upload  
**Impact**: Report submission fails  
**Mitigation**:
- Retry upload 3 times with exponential backoff
- Store image locally with IndexedDB
- Queue for background sync when online
- Show progress bar with cancel option
- If still fails: Save as draft, retry later

### Edge Case: Corrupt Image File
**Scenario**: File system error, incomplete write  
**Impact**: Image cannot be displayed or uploaded  
**Mitigation**:
- Validate image before upload (try to decode)
- If corrupt, ask user to retake photo
- Log error to Sentry with device info
- Never show broken image icon to other users

## Network & Connectivity

### Edge Case: Completely Offline
**Scenario**: No network (airplane mode, remote area)  
**Impact**: Cannot submit reports, verify, see live map  
**Mitigation**:
- Detect offline mode (navigator.onLine)
- Show offline banner: "You're offline. Reports will sync later."
- Use service worker cache for map tiles (last session)
- Queue all actions (reports, verifications) in IndexedDB
- Auto-sync when connection restored (background sync API)

### Edge Case: Intermittent Connection (2G)
**Scenario**: Connection drops frequently, slow speeds  
**Impact**: Timeouts, partial uploads, user frustration  
**Mitigation**:
- Increase request timeout to 30s
- Show loading state with progress
- Use smaller image sizes on slow connection (detect via navigator.connection)
- Compress API responses (gzip)
- Retry failed requests automatically

### Edge Case: API Rate Limit Hit
**Scenario**: User submits 10 reports in 5 minutes (spam or legitimate)  
**Impact**: 429 Too Many Requests error  
**Mitigation**:
- Show friendly error: "Slow down! You can submit 5 reports per hour."
- Display countdown: "Try again in 15 minutes"
- Cache rate limit info locally
- For legitimate users: Provide appeal form

### Edge Case: Server Error (500)
**Scenario**: Backend Lambda crashes, DynamoDB throttles  
**Impact**: Report not saved, data loss  
**Mitigation**:
- Catch 500 errors gracefully
- Save report locally as draft
- Show: "Something went wrong. Report saved as draft."
- Auto-retry every 5 minutes in background
- Alert monitoring team (CloudWatch alarm)

### Edge Case: DNS Resolution Failure
**Scenario**: ISP DNS down, cannot resolve api.nazar.app  
**Impact**: All API calls fail  
**Mitigation**:
- Use IP address fallback if DNS fails
- Retry with different DNS (1.1.1.1, 8.8.8.8)
- Show offline mode UI
- Queue all actions for later

## SOS & Emergency

### Edge Case: No Trusted Contacts
**Scenario**: User triggers SOS but hasn't added contacts  
**Impact**: SMS not sent, reduced help  
**Mitigation**:
- Warn on first SOS setup: "Add trusted contacts first"
- During SOS: Skip SMS step, proceed with 112 call
- Show warning: "No contacts to notify. Add them in settings."
- SOS still works (112 + siren + recording)

### Edge Case: Unverified Contacts
**Scenario**: Contact added but didn't reply to verification SMS  
**Impact**: SMS sent to wrong number, or ignored  
**Mitigation**:
- Only send SOS to verified contacts
- Show warning during setup: "Contact not verified yet"
- Allow sending to unverified in emergency (user choice)
- Log which contacts were notified

### Edge Case: SMS Permission Denied
**Scenario**: User denies SMS permission  
**Impact**: Cannot send SOS SMS  
**Mitigation**:
- Explain permission need clearly
- Offer: "Open settings to enable SMS"
- Proceed with other SOS actions (call, siren)
- Log warning, don't block SOS

### Edge Case: SMS Sending Failed
**Scenario**: Network issue, SMS gateway down, invalid number  
**Impact**: Contacts not notified  
**Mitigation**:
- Retry sending 3 times
- If fails, log error but proceed
- Try alternative: Push notification (if app installed)
- Fallback: Email via API (slower but reliable)
- Show user: "SMS might be delayed"

### Edge Case: 112 Call Permission Denied
**Scenario**: User denies phone call permission  
**Impact**: Cannot auto-dial 112  
**Mitigation**:
- Request permission with clear explanation
- If denied, open dialer pre-filled with 112
- User must tap "Call" manually
- Show: "Tap Call to reach emergency services"

### Edge Case: No SIM Card
**Scenario**: Tablet, or SIM removed  
**Impact**: Cannot make calls or send SMS  
**Mitigation**:
- Detect no SIM on app launch
- Disable SOS SMS/call features
- Keep other features: siren, recording, location share
- Use data connection for location link (Wi-Fi)

### Edge Case: SOS False Activation
**Scenario**: Accidental shake, button tap  
**Impact**: False alarm to contacts  
**Mitigation**:
- 5-second countdown with large cancel button (60% screen)
- Vibrate and beep during countdown
- Require double-tap on button (not single tap)
- For shake: Require 3 shakes in 2 seconds
- Log false activations, adjust sensitivity

### Edge Case: SOS Triggered While Phone Locked
**Scenario**: Shake gesture while phone in pocket  
**Impact**: SOS countdown happens without user seeing  
**Mitigation**:
- Wake screen and unlock during countdown (Android)
- Play loud audio even if locked
- Vibrate continuously
- On iOS: Show notification to open app

### Edge Case: Multiple SOS in Short Time
**Scenario**: User triggers SOS 10 times in 10 minutes  
**Impact**: Spam to contacts, possible abuse  
**Mitigation**:
- Warn after 3rd SOS in 1 hour: "Are you sure?"
- After 5th: Soft-lock, require PIN to unlock
- Contact sees: "10th SOS from [Name] today"
- Flag account for review

### Edge Case: Battery Dies During SOS
**Scenario**: Phone turns off mid-emergency  
**Impact**: Location sharing stops, contacts lose track  
**Mitigation**:
- Last location remains accessible via tracking link
- Contacts see: "Last updated 5 minutes ago"
- Warning on SOS start if battery < 10%
- Suggest: "Charge phone or use power saving mode"

## Drive Mode

### Edge Case: Speed Detection Fails
**Scenario**: Geolocation API doesn't provide speed  
**Impact**: Drive Mode doesn't auto-activate  
**Mitigation**:
- Calculate speed from position changes (Haversine formula)
- Smooth with rolling average (5 readings)
- Manual toggle button always available
- Fallback: Ask user "Are you driving?"

### Edge Case: Phone Mount Falls Off
**Scenario**: Mount fails mid-ride, phone in pocket  
**Impact**: Voice alerts not heard, screen off  
**Mitigation**:
- Detect phone orientation change (accelerometer)
- If face-down for > 5 seconds, play loud beep
- Ask: "Are you still riding? Tap to continue."
- Auto-pause Drive Mode after 30s inactivity

### Edge Case: Background Mode iOS
**Scenario**: iOS kills background processes aggressively  
**Impact**: Drive Mode stops when app backgrounded  
**Mitigation**:
- Use audio playback trick (silent audio track)
- Keep screen on (request wake lock)
- Show notification: "Drive Mode active. Tap to return."
- Warn iOS users: "Keep app in foreground"

### Edge Case: Voice Alert Not Heard
**Scenario**: Helmet on, music playing, loud traffic  
**Impact**: User misses pothole alert  
**Mitigation**:
- Max volume for voice alerts (override music)
- Repeat alert at 50m (second chance)
- Visual alert (flashing red border)
- Vibration pattern (3 short buzzes)

### Edge Case: Wrong Side Calculation
**Scenario**: GPS heading inaccurate, says "left" when it's right  
**Impact**: User looks wrong side, misses pothole  
**Mitigation**:
- Use compass heading as backup
- If confidence low, say "ahead" (not left/right)
- Allow user to report wrong side
- Learn from corrections (ML model future)

### Edge Case: Pass Verification Spam
**Scenario**: User clicks "Yes, still there" for every pothole  
**Impact**: False verifications inflate confirmation counts  
**Mitigation**:
- Only ask verification once per pothole per user
- Track user's verification accuracy over time
- If accuracy < 50%, weight votes less
- After 10 wrong verifications, show warning

## Officer Mode

### Edge Case: No Officers Online
**Scenario**: Traffic jam detected, but no officers available  
**Impact**: Alert goes nowhere  
**Mitigation**:
- Queue alert, send SMS to all ward officers
- Escalate to next level (zonal office)
- Show on public dashboard for volunteer responders
- Keep alert visible until acknowledged

### Edge Case: Officer Verification Code Leaked
**Scenario**: Someone shares officer code publicly  
**Impact**: Unauthorized access to officer dashboard  
**Mitigation**:
- One-time use codes, expire after first use
- Require additional verification (badge photo)
- Monitor for suspicious activity (multiple signups)
- Invalidate code if misuse detected

### Edge Case: Officer Marks Report Resolved Prematurely
**Scenario**: Report marked fixed, but pothole still there  
**Impact**: Warning disabled, more accidents  
**Mitigation**:
- Allow citizens to reopen report (3+ reports)
- Show: "Marked fixed by officer, reopened by community"
- Track officer accuracy, flag repeat offenders
- Send photo proof requirement for future resolutions

## Gamification & Spam

### Edge Case: Fake Reports for Points
**Scenario**: User submits garbage photos to earn points  
**Impact**: Map polluted with fake reports  
**Mitigation**:
- Require 3+ community confirmations for points
- Use image hash to detect duplicate photos
- ML model (future) to detect valid potholes
- Ban users with 10+ unconfirmed reports

### Edge Case: Coordinated Spam Attack
**Scenario**: 100 users submit fake reports in one area  
**Impact**: Overwhelms verification system  
**Mitigation**:
- Rate limit: Max 5 reports per hour per user
- Require CAPTCHA after 3rd report in 10 minutes
- Flag sudden spike in reports for review
- Temporarily disable submissions in affected area

### Edge Case: Leaderboard Gaming
**Scenario**: User creates multiple accounts to dominate leaderboard  
**Impact**: Unfair competition, real users discouraged  
**Mitigation**:
- Require phone number verification (one account per number)
- Detect multiple accounts from same device (fingerprinting)
- Ban sockpuppet accounts
- Weekly leaderboard reset reduces long-term gaming

## Privacy & Security

### Edge Case: Tracking Link Shared Publicly
**Scenario**: SOS tracking link posted on social media  
**Impact**: User's location exposed to strangers  
**Mitigation**:
- Link expires after 60 minutes
- Rate limit views (100 views per hour max)
- Show warning: "This link tracks someone's live location. Keep it private."
- Allow user to revoke link anytime

### Edge Case: Photo Contains PII
**Scenario**: Report photo includes person's face, license plate  
**Impact**: Privacy violation  
**Mitigation**:
- Strip EXIF metadata (GPS, timestamps)
- Show warning: "Avoid capturing faces or plates"
- Allow reporting of privacy violations
- Manual review and blur if needed

### Edge Case: Snatch-Cam Photo Used Illegally
**Scenario**: User shares thief photo publicly for vigilante justice  
**Impact**: Legal liability, misidentification  
**Mitigation**:
- Show disclaimer: "For official use only"
- Encrypt photos, don't auto-upload
- Provide "Share with police" button (not social media)
- Log all access for audit trail

## Device & Browser Compatibility

### Edge Case: Old Android Version (< 8.0)
**Scenario**: User on Android 7.0  
**Impact**: Some features unavailable (PWA, background service)  
**Mitigation**:
- Detect OS version on load
- Show banner: "Some features limited. Update to Android 8+"
- Gracefully degrade (no background mode)
- Core features still work (reports, map)

### Edge Case: Safari iOS Limitations
**Scenario**: PWA on iOS Safari lacks features  
**Impact**: No background location, limited notifications  
**Mitigation**:
- Detect iOS Safari
- Show: "Best experience on Android or Chrome"
- Suggest installing native app (future)
- Work around limitations (foreground-only)

### Edge Case: Low-End Device (1GB RAM)
**Scenario**: App lags, crashes on low memory  
**Impact**: Poor user experience  
**Mitigation**:
- Lazy load map markers (viewport only)
- Limit map history to 100 recent reports
- Compress images more aggressively
- Detect device RAM, adjust quality settings

### Edge Case: Slow Processor
**Scenario**: UI freezes during report submission  
**Impact**: App appears broken  
**Mitigation**:
- Use Web Workers for image compression
- Debounce expensive operations
- Show loading states
- Break up long tasks (requestIdleCallback)

## Testing Strategy for Edge Cases

### Automated Tests (Vitest + Playwright)
- [ ] Offline mode: Toggle airplane mode, submit report
- [ ] Low GPS accuracy: Mock coordinates with accuracy: 150
- [ ] Camera denied: Mock permission denial, check fallback
- [ ] Network timeout: Delay API response 60s
- [ ] SOS false alarm: Trigger and cancel in < 5s
- [ ] Multiple reports: Submit 10 reports in 1 minute

### Manual Test Devices
- [ ] High-end: Pixel 8 Pro (Android 14)
- [ ] Mid-range: Redmi Note 10 (Android 11)
- [ ] Low-end: Samsung J7 (Android 7.0, 2GB RAM)
- [ ] iOS: iPhone 12 (iOS 16)
- [ ] Tablet: iPad Air (larger screen)

### Field Testing Scenarios
- [ ] Drive Mode: Actual ride on two-wheeler
- [ ] SOS: Trigger in basement (no GPS, no network)
- [ ] Reports: Submit from moving vehicle (GPS drift)
- [ ] Offline: Submit 10 reports, then go online
- [ ] Battery: Test with < 5% battery

## Monitoring for Edge Cases

### Key Metrics to Track
- **Failed uploads**: > 5% triggers alert
- **Low GPS accuracy**: % reports with accuracy > 100m
- **SOS failures**: Any SMS failure rate > 10%
- **Offline duration**: Average time before sync
- **API errors**: Track 4xx and 5xx by endpoint

### Alerts
- **Critical**: SOS SMS delivery < 90%
- **High**: API latency p95 > 2s
- **Medium**: Offline queue > 50 items per user
- **Low**: Voice alert failures > 1% of Drive Mode sessions

---

**Last Updated**: November 29, 2026  
**Review Frequency**: After every major release  
**Owner**: Nazar Engineering Team
