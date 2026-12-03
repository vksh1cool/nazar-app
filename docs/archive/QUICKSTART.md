# Nazar - Quick Start Guide

## 🚀 Get Running in 5 Minutes

### Prerequisites
- Node.js 18+ ([Download](https://nodejs.org))
- Git
- Google Maps API Key ([Get one](https://developers.google.com/maps/documentation/javascript/get-api-key))
- AWS Account ([Sign up](https://aws.amazon.com))

---

## Step 1: Clone & Install

```bash
# Clone the repository
git clone https://github.com/[username]/nazar-app.git
cd nazar-app

# Install web app dependencies
cd web-app
npm install

# Go back to root
cd ..
```

---

## Step 2: Configure Environment

```bash
# Copy environment template
cd web-app
cp .env.example .env

# Edit .env and add your keys
nano .env
```

**Minimum required for local development:**
```env
VITE_GOOGLE_MAPS_API_KEY=your_actual_google_maps_key
VITE_AWS_REGION=ap-south-1
VITE_COUNTRY=india
VITE_EMERGENCY_NUMBER=112
```

**Other values can stay as defaults for now.**

---

## Step 3: Run Locally (Without Backend)

```bash
# Start development server
npm run dev
```

App will open at `http://localhost:3000`

**What works without backend:**
✅ Map display  
✅ Local state management  
✅ Camera access  
✅ GPS location  
✅ Drive Mode UI  
✅ SOS countdown  

**What needs backend:**
❌ Report submission  
❌ Real-time updates  
❌ SMS sending  
❌ Leaderboard  

---

## Step 4: Set Up AWS Backend (Optional)

### 4.1 Install AWS CLI

```bash
# macOS
brew install awscli

# Linux
curl "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o "awscliv2.zip"
unzip awscliv2.zip
sudo ./aws/install

# Windows
# Download from https://aws.amazon.com/cli/
```

### 4.2 Configure AWS Credentials

```bash
aws configure
# AWS Access Key ID: [your key]
# AWS Secret Access Key: [your secret]
# Default region name: ap-south-1
# Default output format: json
```

### 4.3 Install Amplify CLI

```bash
npm install -g @aws-amplify/cli
```

### 4.4 Deploy Backend

```bash
cd backend

# Initialize Amplify (first time only)
npx ampx sandbox

# This will:
# - Create DynamoDB tables
# - Set up Lambda functions
# - Configure AppSync API
# - Create S3 buckets
# - Set up Cognito auth

# Wait 5-10 minutes for provisioning...
```

### 4.5 Update .env with Amplify Outputs

After deployment, Amplify will show output values:

```bash
# Copy these to your .env
VITE_AWS_USER_POOL_ID=ap-south-1_XXXXX
VITE_AWS_USER_POOL_WEB_CLIENT_ID=XXXXX
VITE_AWS_APPSYNC_ENDPOINT=https://XXXXX.appsync-api.ap-south-1.amazonaws.com/graphql
VITE_AWS_APPSYNC_API_KEY=da2-XXXXX
```

### 4.6 Restart Dev Server

```bash
cd ../web-app
npm run dev
```

**Now everything works! 🎉**

---

## Step 5: Seed Test Data

```bash
cd scripts

# Generate 50 fake reports
node seed-data.ts

# Generate 50 fake users for jam detection
node generate-fake-users.ts
```

**Check the map** - you should see markers!

---

## Step 6: Test Key Features

### Test Report Submission
1. Click the red **"+"** button
2. Choose "Pothole"
3. Allow camera access
4. Take a photo
5. Click "Submit"
6. See your report on the map (grey marker)

### Test Drive Mode
1. Click "Drive Mode" toggle
2. Grant location permission
3. Simulate movement (or actually drive)
4. When near a report, voice alert plays
5. Click "Still there?" to verify

### Test SOS
1. Click the red **SOS** button (bottom right)
2. Countdown starts: 5... 4... 3...
3. Click "CANCEL" to stop
4. If you let it complete:
   - SMS sent to contacts
   - Siren plays
   - 112 dialer opens
   - Tracking link created

---

## Common Issues

### Issue: Map not loading
**Cause**: Invalid Google Maps API key  
**Fix**: Check `.env` file, ensure key is correct and billing enabled

### Issue: "Cannot find module '@/components/...'"
**Cause**: Path aliases not resolved  
**Fix**: Restart TypeScript server in VS Code (Cmd+Shift+P → "Restart TS Server")

### Issue: Camera not working
**Cause**: HTTPS required for camera API  
**Fix**: Vite dev server uses HTTP by default. For production, deploy to HTTPS domain.

### Issue: GPS not accurate
**Cause**: Testing indoors  
**Fix**: Go outdoors or use browser's "Override geolocation" in DevTools

### Issue: AWS deployment fails
**Cause**: Insufficient IAM permissions  
**Fix**: Ensure AWS user has `AdministratorAccess` or specific Amplify permissions

---

## Project Structure (What to Know)

```
nazar-app/
├── .kiro/                    # Kiro AI integration
│   ├── steering/             # Context docs for AI
│   ├── specs/                # Technical specs
│   └── hooks/                # Auto-test hooks
├── web-app/                  # React PWA (START HERE)
│   ├── src/
│   │   ├── components/       # UI components
│   │   ├── services/         # API, location, camera
│   │   ├── store/            # Zustand state
│   │   └── App.tsx           # Main app
│   └── package.json
├── backend/                  # AWS Amplify
│   ├── amplify/              # Backend config
│   └── lambda/               # Serverless functions
├── docs/                     # Documentation
│   ├── ARCHITECTURE.md       # System design
│   ├── EDGE_CASES.md         # Edge case handling
│   └── DEMO_SCRIPT.md        # Demo video script
└── README.md                 # Main readme
```

**Focus on `web-app/src/` for feature development.**

---

## Development Workflow

### 1. Pick a Feature
See [5-day plan](./PROJECT_STRUCTURE.md#mvp-priority-5-day-plan)

### 2. Read the Spec
- Civic features: `.kiro/specs/civic-map-spec.md`
- Safety features: `.kiro/specs/personal-safety-spec.md`

### 3. Code with Kiro
```bash
# Kiro will read specs and steering docs automatically
# Ask: "Implement pothole report submission"
```

### 4. Test Locally
```bash
npm run dev
# Manual testing in browser
```

### 5. Run Automated Tests
```bash
npm run test         # Unit tests
npm run test:e2e     # E2E tests
npm run test:sos     # SOS flow tests (Kiro hook)
```

### 6. Commit
```bash
git add .
git commit -m "feat: add pothole report submission"
git push
```

---

## Useful Commands

```bash
# Development
npm run dev              # Start dev server
npm run build            # Build for production
npm run preview          # Preview production build

# Testing
npm run test             # Run unit tests
npm run test:ui          # Visual test UI
npm run test:e2e         # End-to-end tests
npm run test:sos         # SOS flow tests

# Code Quality
npm run lint             # ESLint
npm run format           # Prettier
npm run type-check       # TypeScript check

# Backend
cd backend
npx ampx sandbox         # Dev environment
npx ampx deploy          # Production deploy
```

---

## Next Steps

### For Hackathon (Priority Order)
1. ✅ Set up project (you just did this!)
2. 🏗️ Build civic map features (Day 1-2)
3. 🏗️ Build Drive Mode (Day 2)
4. 🏗️ Build SOS features (Day 3)
5. 🏗️ Polish & test (Day 4)
6. 🏗️ Record demo video (Day 5)

### Learning Resources
- [React Docs](https://react.dev)
- [Google Maps API](https://developers.google.com/maps/documentation/javascript)
- [AWS Amplify](https://docs.amplify.aws)
- [Kiro Documentation](https://kiro.dev)

---

## Get Help

### Kiro AI
Ask Kiro anything:
- "How do I implement voice alerts?"
- "Debug this GPS accuracy issue"
- "Write tests for SOS countdown"

### Documentation
- Architecture: `docs/ARCHITECTURE.md`
- Edge cases: `docs/EDGE_CASES.md`
- API design: `docs/API_DESIGN.md`

### Community
- GitHub Issues: [Report bugs](https://github.com/[username]/nazar-app/issues)
- Discussions: [Ask questions](https://github.com/[username]/nazar-app/discussions)
- Kiroween Discord: [Join chat](https://discord.gg/kiro)

---

## Success Checklist

Before demo/submission, verify:

- [ ] Map loads and shows markers
- [ ] Can submit a report (photo + location)
- [ ] Drive Mode activates and voice alert plays
- [ ] SOS countdown works
- [ ] SMS sent to test contact
- [ ] 112 dialer opens
- [ ] Siren plays audibly
- [ ] Leaderboard displays
- [ ] Works offline (queue reports)
- [ ] Runs on mobile (responsive)

---

**You're all set! Start building! 🚀**

For detailed technical specs, see `.kiro/specs/`  
For architectural decisions, see `docs/ARCHITECTURE.md`  
For demo script, see `docs/DEMO_SCRIPT.md`
