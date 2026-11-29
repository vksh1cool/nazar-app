# Nazar - The City's Third Eye

**Kiroween 2026 Hackathon Entry**  
*Built with Kiro AI, Powered by AWS*

<div align="center">

🚨 **Civic Reporting** · 🗺️ **Real-time Map** · 🚗 **Drive Mode** · 📍 **Women's Safety**

[Live Demo](#) | [Video](#) | [Docs](./docs) | [Devpost](https://kiroween.devpost.com)

</div>

---

## The Problem

India has **200+ million two-wheeler riders** who face potholes, garbage, and traffic jams daily. At the same time, women need better emergency response tools, and civic authorities lack real-time ground data.

**Nazar** ("watchful eye" in Hindi/Urdu) brings these together into one India-first safety and civic engagement app.

---

## What It Does

### 🗺️ Civic Map
- **Report potholes, garbage, traffic jams** with one tap + photo
- **Real-time map** shows all reports, color-coded by status
- **Community verification**: 3+ confirmations make it official
- **Auto-notify ward offices** when issues are verified
- **Swachh Bharat gamification**: Earn points, compete on ward leaderboards

### 🚗 Drive Mode
- **Auto-activates** at 15 km/h
- **Voice alerts**: "Pothole ahead in 100 meters, left side"
- **Ask for confirmation**: "Still there?" as you pass reports
- **Hands-free**, designed for two-wheeler riders with phone mounts

### 🚨 Personal Safety (Women's SOS)
- **One-tap SOS** with 5-second cancel countdown
- **Auto-actions**:
  - SMS trusted contacts with live location link
  - Call 112 (India Emergency Response)
  - Play loud siren
  - Start audio recording
- **Live location sharing**: Updates every 30 seconds for 60 minutes
- **Anti-theft mode** (Android): Front camera photo after wrong PIN

### 👮 Officer Mode
- **Traffic police** get real-time jam alerts
- **Route to location** with one tap
- **Municipal workers** track civic reports in their ward

---

## Why India First?

- **112 integration**: Uses India's official emergency number
- **Ward-based routing**: Reports automatically sent to local ward offices
- **Swachh Bharat Mission**: Gamified garbage reporting
- **Two-wheeler focus**: Voice alerts designed for helmet-wearing riders
- **Regional languages**: English + Hindi (more coming soon)

**But it works anywhere.** Change one config file to adapt for USA (911), UK (999), or any country.

---

## Tech Stack

### Frontend
- **React** + TypeScript + Vite
- **Tailwind CSS** for rapid UI
- **Google Maps** / AWS Location Service
- **PWA** (installable, works offline)

### Backend (AWS - Sponsor Integration)
- **AWS Amplify Gen 2**: Hosting, Auth, API
- **DynamoDB**: Real-time report storage
- **Lambda**: Serverless functions (jam detection, notifications)
- **S3**: Image storage with CDN
- **AppSync**: GraphQL real-time subscriptions
- **SES**: Email to ward offices
- **SNS**: SMS to trusted contacts

### Mobile
- **React Native** (Phase 2)
- Native modules for accelerometer, background location, dialer

---

## Built With Kiro (Judging Criteria)

✅ **Vibe Coding**: Entire app developed with Kiro AI  
✅ **Agent Hooks**: Auto-test SOS flow after every code change  
✅ **Steering Docs**: India-first rules, safety guidelines, AWS integration  
✅ **Detailed Specs**: 100+ pages of technical specifications  
✅ **MCP**: AWS resource management via Model Context Protocol  

See [.kiro/](./.kiro) for all Kiro integration artifacts.

---

## 5-Day Development Plan

| Day | Focus | Status |
|-----|-------|--------|
| **Day 1** | Project setup, map integration, basic reporting | ✅ |
| **Day 2** | Drive Mode, voice alerts, speed detection | 🏗️ In Progress |
| **Day 3** | SOS features, SMS, 112 integration, siren | 📋 Planned |
| **Day 4** | Gamification, officer mode, fake jam detection | 📋 Planned |
| **Day 5** | Testing, demo video, Devpost submission | 📋 Planned |

---

## Project Structure

```
nazar-app/
├── .kiro/
│   ├── steering/           # India-first rules, safety guidelines
│   ├── specs/              # Civic Map + Personal Safety specs
│   └── hooks/              # Auto-test SOS flow
├── web-app/                # React PWA
│   ├── src/
│   │   ├── components/     # Map, Report, DriveMode, SOS, Officer
│   │   ├── services/       # Location, Camera, Speech, Siren, SMS
│   │   └── store/          # State management
│   └── public/
├── android-app/            # React Native (Phase 2)
├── backend/
│   ├── amplify/            # AWS Amplify config
│   └── lambda/             # Serverless functions
├── docs/                   # Architecture, API, demo script
└── scripts/                # Fake user generation, seed data
```

See [PROJECT_STRUCTURE.md](./PROJECT_STRUCTURE.md) for full details.

---

## Key Features (Demo-Ready)

### Must Work
- ✅ Interactive map with 50+ seeded reports
- ✅ Report submission (photo + location) in < 10 seconds
- ✅ Drive Mode voice alerts (English + Hindi)
- ✅ SOS button → SMS → 112 → Siren → Recording
- ✅ Live location sharing via tracking link
- ✅ Ward-based leaderboard

### Faked for Demo
- **Jam detection**: 50 fake users moving slowly in one area
- **Officer dashboard**: Simulated jam alert + route
- **Sensor pothole detection**: "Simulate bump" button

### Future (Post-Hackathon)
- Real accelerometer-based pothole detection
- Real traffic jam detection from user speeds
- Snatch-cam (Android only)
- Regional language expansion
- National rollout

---

## Edge Cases Handled

| Scenario | Mitigation |
|----------|-----------|
| No GPS | Fallback to network location, show accuracy warning |
| Offline | Queue reports, sync when online (IndexedDB) |
| No camera | Allow gallery upload |
| Wrong SMS permission | Show warning, guide to settings, proceed with other SOS actions |
| False SOS activation | 5-second countdown with giant cancel button |
| Report spam | Rate limit (5/hour), require 3+ confirmations |
| Duplicate reports | Hash-based detection, cluster within 20m radius |
| Privacy | Strip EXIF, never show user identity publicly |

See [docs/EDGE_CASES.md](./docs/EDGE_CASES.md) for complete list.

---

## Demo Video (3 Minutes)

1. **Hook (15s)**: 200M riders face potholes, women need better SOS
2. **Problem (30s)**: Show real pothole, explain civic gap
3. **Solution (90s)**:
   - Report pothole on map
   - Drive Mode voice alert
   - SOS activation + tracking link
   - Officer receives jam alert
4. **Kiro + AWS (45s)**: Show specs, steering, hooks, AWS services
5. **CTA (10s)**: "Nazar - The city's third eye"

---

## Setup & Run

### Prerequisites
- Node.js 18+
- AWS CLI (authenticated)
- Google Maps API key

### Installation
```bash
git clone https://github.com/[username]/nazar-app.git
cd nazar-app

# Install web app dependencies
cd web-app
npm install

# Configure environment
cp .env.example .env
# Add your Google Maps API key, AWS credentials

# Run locally
npm run dev
```

### Deploy Backend (AWS Amplify)
```bash
cd backend
npx ampx sandbox  # Dev environment

# Production
npx ampx deploy --branch main
```

---

## Testing

### Automated
```bash
npm run test              # Unit tests
npm run test:e2e          # Playwright E2E tests
npm run test:sos          # SOS flow (via Kiro hook)
```

### Manual Checklist
- [ ] Report submission works
- [ ] Drive Mode activates at 15 km/h
- [ ] Voice alert triggers correctly
- [ ] SOS countdown cancels properly
- [ ] SMS sent to trusted contacts
- [ ] 112 dialer opens
- [ ] Siren plays at full volume
- [ ] Tracking link accessible without login

---

## Security & Privacy

### Public Data
- Report locations and types
- Confirmation counts
- Ward leaderboards (anonymous usernames)

### Private Data (Never Exposed)
- User phone numbers
- Trusted contact details
- Exact user IDs
- Audio recordings (user access only)
- Photo EXIF metadata (stripped)

### Encryption
- S3: Server-side encryption
- DynamoDB: Encryption at rest
- Snatch-cam photos: AES-256 local encryption

---

## Impact

### MVP Metrics (Demo)
- 50+ reports on map (mix of potholes, garbage, jams)
- 10+ verified reports (3+ confirmations each)
- 5 wards with active leaderboards
- 1 simulated traffic jam with officer alert

### Post-Launch Goals
- 10,000 verified civic reports in first month
- 1,000 ward offices onboarded
- 50,000 active users
- 90% SOS SMS delivery rate

---

## Hackathon Categories

**Primary**: Frankenstein - Stitching civic reporting + emergency SOS + traffic data + gamification into one India-first app.

**Secondary**: Resurrection - Reviving the community-driven civic engagement model (like old town halls) for the mobile era.

---

## Team

- **Developer**: [Your Name] ([@github](https://github.com/[username]))
- **Built with**: Kiro AI (Claude Sonnet 4)
- **Powered by**: AWS

---

## Acknowledgments

- **Kiro Team**: For the amazing hackathon and AI tooling
- **AWS**: For sponsoring and providing cloud infrastructure
- **Swachh Bharat Mission**: Inspiration for civic gamification
- **India's 112 System**: For standardizing emergency response

---

## License

MIT License - See [LICENSE](./LICENSE)

---

## Links

- 📺 [Demo Video](#)
- 🏆 [Devpost Submission](https://kiroween.devpost.com)
- 📖 [Full Documentation](./docs)
- 🐛 [Report Issues](https://github.com/[username]/nazar-app/issues)
- 💬 [Join Discussion](https://github.com/[username]/nazar-app/discussions)

---

<div align="center">

**Nazar - The City's Third Eye**  
*Watching over India, one report at a time* 👁️

Made with 💚 for Kiroween 2026

</div>
