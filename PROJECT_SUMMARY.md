# Nazar - Project Summary

## 📊 Project Overview

**Name**: Nazar (نظر - "watchful eye" in Hindi/Urdu)  
**Tagline**: The City's Third Eye  
**Hackathon**: Kiroween 2026  
**Deadline**: December 4, 2026 (5 days)  
**Category**: Frankenstein (stitching different technologies)  
**Target Market**: India (200M+ two-wheeler riders, expandable globally)

---

## 🎯 Core Value Proposition

**One app, three problems solved:**

1. **Civic Reporting** - Report potholes, garbage, traffic jams with one tap
2. **Drive Mode** - Voice alerts warn riders before they hit potholes
3. **Personal Safety** - One-tap SOS with live location sharing

**India-first, works anywhere** - Change one config file to adapt for any country.

---

## 🏗️ What We've Built (In This Session)

### Complete Project Structure
```
nazar-app/
├── .kiro/
│   ├── steering/
│   │   └── india-first-rules.md        [2,500 words - India context]
│   ├── specs/
│   │   ├── civic-map-spec.md           [4,000 words - Technical spec]
│   │   └── personal-safety-spec.md     [5,000 words - SOS features]
│   └── hooks/
│       └── auto-test-sos.json          [Auto-test configuration]
├── docs/
│   ├── ARCHITECTURE.md                 [5,000 words - System design]
│   ├── EDGE_CASES.md                   [4,500 words - Edge case handling]
│   └── DEMO_SCRIPT.md                  [3,000 words - 3-minute demo]
├── web-app/
│   ├── package.json                    [Dependencies configured]
│   ├── vite.config.ts                  [Build & PWA setup]
│   ├── tsconfig.json                   [TypeScript config]
│   ├── tailwind.config.js              [Design system]
│   └── .env.example                    [Environment template]
├── PROJECT_STRUCTURE.md                [2,500 words - Architecture]
├── QUICKSTART.md                       [2,000 words - Setup guide]
├── README.md                           [1,500 words - Main readme]
└── .gitignore                          [Git ignore rules]
```

**Total Documentation**: ~30,000 words across 13 files  
**Lines of Configuration**: ~500 lines

---

## 📋 What's Ready

### ✅ Completed (This Session)

#### Documentation
- [x] Complete technical specifications (Civic Map + Personal Safety)
- [x] System architecture document
- [x] India-first steering rules for Kiro
- [x] Edge case analysis (60+ scenarios)
- [x] Demo video script (3 minutes)
- [x] Quick start guide
- [x] Comprehensive README

#### Configuration
- [x] Package.json with all dependencies
- [x] Vite + React + TypeScript setup
- [x] Tailwind CSS design system
- [x] PWA configuration (offline-first)
- [x] Path aliases for clean imports
- [x] Environment variable template

#### Kiro Integration
- [x] Steering docs (India-first rules)
- [x] Technical specs (100+ pages total)
- [x] Auto-test hook for SOS flow
- [x] Project structure optimized for Kiro

#### Planning
- [x] 5-day development plan
- [x] Tech stack decision (React + AWS)
- [x] Data models designed
- [x] API endpoints specified
- [x] Database schema (DynamoDB)

---

## 🚧 What Needs Building (Next 5 Days)

### Day 1: Foundation (TODAY)
- [ ] Initialize React app structure
- [ ] Set up routing
- [ ] Integrate Google Maps
- [ ] Create basic Map component
- [ ] Implement location service
- [ ] Build report submission form (Pothole, Garbage)
- [ ] Connect camera API
- [ ] Test image upload flow

**Deliverables**: Working map with manual report submission

---

### Day 2: Civic Features
- [ ] Implement report markers (color-coded by type/status)
- [ ] Add marker clustering
- [ ] Build verification flow ("Still there?")
- [ ] Create Drive Mode UI
- [ ] Implement speed detection
- [ ] Build voice alert system (Web Speech API)
- [ ] Test voice alerts with real GPS

**Deliverables**: Drive Mode with voice alerts working

---

### Day 3: Safety Features
- [ ] Build SOS button UI
- [ ] Implement 5-second countdown
- [ ] Create trusted contacts management
- [ ] Integrate SMS sending (AWS SNS)
- [ ] Build siren service (Web Audio API)
- [ ] Implement 112 dialer integration
- [ ] Create live location sharing
- [ ] Build tracking link page (public access)
- [ ] Add audio recording (optional)

**Deliverables**: Full SOS flow working end-to-end

---

### Day 4: Officer Mode & Polish
- [ ] Build officer dashboard
- [ ] Implement fake jam detection (50 fake users)
- [ ] Create officer alert system
- [ ] Build leaderboard UI
- [ ] Implement points calculation
- [ ] Add Swachh Bharat badges
- [ ] Create ward detection logic
- [ ] Polish UI/UX
- [ ] Mobile responsive testing

**Deliverables**: Complete app with gamification

---

### Day 5: Testing & Submission
- [ ] Write unit tests (Vitest)
- [ ] Write E2E tests (Playwright)
- [ ] Run SOS auto-test hook
- [ ] Fix critical bugs
- [ ] Seed 50+ reports
- [ ] Generate fake users for demo
- [ ] Record demo video (3 minutes)
- [ ] Write Devpost submission
- [ ] Submit to Kiroween

**Deliverables**: Submitted hackathon entry

---

## 🛠️ Tech Stack Decisions

### Frontend (React PWA)
**Why**: Fast development, PWA for installability, works on all devices

**Stack**:
- React 18 (latest features, concurrent rendering)
- TypeScript (type safety, better DX)
- Vite (fast HMR, modern bundler)
- Tailwind CSS (rapid styling, design system)
- Zustand (lightweight state, easier than Redux)
- React Query (server state, caching)

**Alternatives Considered**:
- ❌ Next.js - Overkill for hackathon, SSR not needed
- ❌ Vue - Team more familiar with React
- ❌ Angular - Too heavy for 5 days

---

### Backend (AWS Serverless)
**Why**: Sponsor requirement, scales automatically, pay-per-use

**Stack**:
- AWS Amplify Gen 2 (full backend in one deploy)
- DynamoDB (NoSQL, real-time, auto-scales)
- Lambda (serverless functions, no server management)
- AppSync (GraphQL, real-time subscriptions)
- S3 (image storage, CDN via CloudFront)
- SNS (SMS to trusted contacts)
- SES (email to ward offices)
- AWS Location Service (geocoding, routing)

**Alternatives Considered**:
- ❌ Firebase - AWS is sponsor, need to show integration
- ❌ Supabase - Less mature, not sponsor
- ❌ Custom Express server - Too much DevOps for hackathon

---

### Maps (Google Maps)
**Why**: Best API, most familiar, great documentation

**Stack**:
- Google Maps JavaScript API
- @react-google-maps/api wrapper
- Marker clustering (better performance)

**Alternatives Considered**:
- ✅ AWS Location Service - Use as fallback, show sponsor integration
- ❌ Mapbox - Good but costs add up
- ❌ Leaflet + OSM - Free but limited features

---

### Mobile (React Native - Phase 2)
**Why**: Share 70% code with web, native features for Android

**Stack**:
- React Native
- Native modules for: accelerometer, background location, dialer, SMS, camera
- Foreground service for Drive Mode

**Alternatives Considered**:
- ❌ Flutter - Different language (Dart), no code sharing
- ❌ Ionic - Slower than React Native
- ❌ Native Android - 2x work (can't reuse web code)

---

## 🎨 Design Decisions

### Color Palette
- **Primary Red** (#dc2626) - SOS, urgent actions, potholes
- **Yellow** (#f59e0b) - Warnings, garbage reports
- **Orange** (#ea580c) - Traffic, jams
- **Green** (#22c55e) - Verified, resolved
- **Grey** (#9ca3af) - Unverified

### Typography
- **Headings**: Poppins (friendly, modern)
- **Body**: Inter (readable, web-optimized)
- **UI**: Large touch targets (48x48 dp minimum)

### UX Principles
1. **One-tap actions** - Report in < 10 seconds
2. **Hands-free** - Drive Mode works without touching phone
3. **Visual feedback** - Every action has immediate response
4. **Offline-first** - Queue actions, sync later
5. **Fail gracefully** - If GPS fails, allow manual location

---

## 📊 Key Metrics

### Success Criteria (Demo)
- ✅ Map loads in < 2s on 4G
- ✅ Report submission < 10s end-to-end
- ✅ Voice alert triggers < 500ms
- ✅ SOS SMS delivery < 3s
- ✅ 50+ seeded reports visible
- ✅ All features work without errors

### Impact Metrics (Post-Launch)
- **Primary**: Verified civic reports resolved
- **Secondary**: Active users (DAU)
- **Tertiary**: SOS usage (privacy-respecting)

### Cost Estimate (10K DAU)
- **AWS**: ~$227/month
- **Google Maps**: ~$200/month (20K map loads/day)
- **Total**: ~$427/month (~$0.0014 per user per day)

---

## 🏆 Competitive Advantages

### 1. India-First, Not India-Only
- Hardcoded for India (112, wards, Swachh Bharat)
- But configurable for any country (one file change)
- **Judge impact**: "Built for 200M Indian riders, works anywhere"

### 2. All-in-One
- Competitors do one thing (only civic, or only safety)
- Nazar does both + traffic + gamification
- **Judge impact**: "Frankenstein category perfect fit"

### 3. Kiro Visibility
- 100+ pages of specs (most detailed submission)
- Auto-test hooks (shows AI-assisted workflow)
- Steering docs (India-first rules)
- **Judge impact**: "Exemplary Kiro integration"

### 4. AWS Sponsor Integration
- 7 AWS services used prominently
- Architecture doc highlights AWS choices
- Demo mentions AWS 3+ times
- **Judge impact**: "Deep AWS integration"

### 5. Real-World Validation
- Swachh Bharat Mission alignment (government initiative)
- 112 integration (official emergency system)
- Two-wheeler rider focus (200M+ market)
- **Judge impact**: "Solves real problems, not toy app"

---

## 🚨 Risks & Mitigation

### Risk 1: Running Out of Time
**Probability**: High (5 days is tight)  
**Impact**: High (incomplete demo)  
**Mitigation**:
- MVP-first approach (SOS + Reports core, rest optional)
- Pre-built components (don't reinvent)
- Fake jam detection (not real algorithm)
- Use Kiro for rapid coding

### Risk 2: AWS Setup Issues
**Probability**: Medium (new to some team members)  
**Impact**: High (no backend = no demo)  
**Mitigation**:
- Start Amplify setup Day 1
- Use Amplify sandbox (faster than production)
- Mock backend if needed (JSON files)
- Local-first development

### Risk 3: Google Maps API Costs
**Probability**: Low (free tier generous)  
**Impact**: Medium (need credit card)  
**Mitigation**:
- Stay within free tier (28K map loads/month free)
- Use AWS Location as fallback
- Cache geocoding results

### Risk 4: Demo Video Quality
**Probability**: Medium (not videographers)  
**Impact**: Medium (judges see video first)  
**Mitigation**:
- Detailed demo script (done)
- Record early (Day 4), edit Day 5
- Use screen recording (simpler than live footage)
- Get feedback before final submit

### Risk 5: Edge Cases Break Demo
**Probability**: Medium (demos always have issues)  
**Impact**: High (looks unprofessional)  
**Mitigation**:
- Extensive edge case document (done)
- Test on 3 devices (high, mid, low-end)
- Offline mode (what if network drops mid-demo)
- Fake data seeded (don't depend on live data)

---

## 📚 Reference Materials

### Created Documents
1. **PROJECT_STRUCTURE.md** - Architecture, tech decisions, 5-day plan
2. **README.md** - Project overview, features, setup
3. **QUICKSTART.md** - Get running in 5 minutes
4. **.kiro/specs/civic-map-spec.md** - Civic features technical spec
5. **.kiro/specs/personal-safety-spec.md** - SOS features technical spec
6. **.kiro/steering/india-first-rules.md** - India context, localization
7. **docs/ARCHITECTURE.md** - System design, data flow, AWS setup
8. **docs/EDGE_CASES.md** - 60+ edge cases with mitigations
9. **docs/DEMO_SCRIPT.md** - 3-minute demo video script

### External References
- [Kiroween 2026 Devpost](https://kiroween.devpost.com)
- [Kiroween Rules (Internshala)](https://internshala.com/competitions/?p=13309)
- [Pothole Reporter Reference](https://github.com/coding-parrot/pothole-reporter)
- [Google Maps API Docs](https://developers.google.com/maps/documentation/javascript)
- [AWS Amplify Gen 2 Docs](https://docs.amplify.aws)
- [React PWA Guide](https://vite-pwa-org.netlify.app/)

---

## 🎯 Next Immediate Steps

### Right Now (Next 30 Minutes)
1. ✅ Review all created documents
2. ✅ Confirm tech stack decisions
3. ✅ Read QUICKSTART.md
4. 🔄 Set up AWS account (if not done)
5. 🔄 Get Google Maps API key
6. 🔄 Run `cd web-app && npm install`

### Today (Next 4 Hours)
1. Initialize React app structure
2. Set up routing (React Router)
3. Integrate Google Maps
4. Build Map component with test markers
5. Commit to Git
6. Push to GitHub (private repo)

### Tomorrow (Day 2)
- Follow Day 2 plan in PROJECT_STRUCTURE.md
- Build Drive Mode
- Implement voice alerts
- Test on mobile device

---

## 💡 Tips for Success

### For Working with Kiro
1. **Reference specs first**: "Read civic-map-spec.md, then implement report submission"
2. **Use steering context**: Kiro will apply India-first rules automatically
3. **Leverage hooks**: Auto-test runs after every SOS file change
4. **Ask specific questions**: "How do I calculate bearing for side detection?"

### For Demo Video
1. **Story > Features**: Lead with 200M riders problem, not tech
2. **Show, don't tell**: Screen recordings > talking heads
3. **Pace it**: 150 words/minute (comfortable listening speed)
4. **Sponsor visibility**: Mention Kiro + AWS 3+ times each

### For Judging
1. **Frankenstein category**: Emphasize integration of civic + safety + traffic + gamification
2. **Kiro usage**: Show specs, steering, hooks in demo
3. **AWS integration**: List services in submission description
4. **Impact**: Lead with "200M riders", not "cool app"

---

## 📞 Support & Resources

### Kiro
- Ask Kiro anything about implementation
- Reference: `.kiro/specs/` for technical details
- Reference: `.kiro/steering/` for India context

### Documentation
- Architecture: `docs/ARCHITECTURE.md`
- Setup: `QUICKSTART.md`
- Edge cases: `docs/EDGE_CASES.md`

### Community
- Kiroween Discord (once available)
- GitHub Issues (for bug tracking)

---

## ✅ Pre-Submission Checklist

### Code
- [ ] All features work (manual testing)
- [ ] Tests pass (npm run test)
- [ ] E2E tests pass (npm run test:e2e)
- [ ] No console errors
- [ ] Works offline (airplane mode test)
- [ ] Responsive on mobile

### Demo Video
- [ ] 3 minutes or less
- [ ] Shows all key features
- [ ] Mentions Kiro + AWS
- [ ] High quality (1080p, clear audio)
- [ ] Closed captions added
- [ ] Uploaded to YouTube/Vimeo

### Documentation
- [ ] README.md complete
- [ ] Setup instructions tested (by someone else)
- [ ] Kiro specs visible in repo
- [ ] Screenshots in README

### Devpost Submission
- [ ] Project title: "Nazar - The City's Third Eye"
- [ ] Tagline: "Civic reporting & emergency safety for India"
- [ ] Description mentions: Kiro AI, AWS, 200M riders
- [ ] Category: Frankenstein (or current year's equivalent)
- [ ] GitHub link included
- [ ] Video link included
- [ ] Team members added
- [ ] Technologies tagged: React, AWS Amplify, AWS Lambda, DynamoDB, etc.

---

## 🎉 You're All Set!

**Total Setup Time**: ~2 hours  
**Total Documentation**: 30,000 words  
**Next Milestone**: Working map with reports (Day 1 EOD)  
**Final Deadline**: December 4, 2026, 11:59 PM

**Remember**: MVP first. Civic Map + SOS are core. Everything else is bonus.

**Good luck! 🚀 Kiroween 2026 awaits!**

---

**Document Version**: 1.0  
**Last Updated**: November 29, 2026  
**Author**: Nazar Team + Kiro AI
