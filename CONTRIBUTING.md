# Contributing to Nazar

## 🤝 Welcome!

This is a **5-day hackathon project** for Kiroween 2026. We're building fast, but we're also building right.

---

## 🚀 Getting Started

### 1. Set Up Your Environment

```bash
# Fork & clone
git clone https://github.com/[your-username]/nazar-app.git
cd nazar-app

# Install dependencies
cd web-app
npm install

# Configure environment
cp .env.example .env
# Edit .env with your API keys

# Run locally
npm run dev
```

See [QUICKSTART.md](./QUICKSTART.md) for detailed setup.

---

## 📋 Development Workflow

### Branch Strategy (Simplified for Hackathon)

```
main (always deployable)
  ├── feature/civic-map
  ├── feature/drive-mode
  ├── feature/sos
  └── feature/officer-mode
```

**Rules**:
- `main` = production-ready code
- Create feature branches for each major feature
- Merge to `main` when feature is demo-ready

### Commit Messages

Use [Conventional Commits](https://www.conventionalcommits.org/):

```bash
feat: add pothole report submission
fix: GPS accuracy warning threshold
docs: update API endpoints in architecture doc
test: add E2E test for SOS flow
refactor: extract location service
style: format with Prettier
chore: update dependencies
```

**Examples**:
```bash
feat(civic): implement report verification flow
fix(sos): countdown not canceling properly
docs(readme): add AWS setup instructions
test(drive): voice alert timing test
```

---

## 🎨 Code Style

### TypeScript

```typescript
// ✅ Good: Named exports
export function calculateDistance(a: Coords, b: Coords): number {
  // ...
}

// ❌ Avoid: Default exports (harder to refactor)
export default function calculateDistance(a, b) {
  // ...
}

// ✅ Good: Explicit types
interface Report {
  id: string;
  type: 'pothole' | 'garbage' | 'jam';
  location: Coordinates;
}

// ❌ Avoid: Any types
const report: any = { ... };
```

### React Components

```typescript
// ✅ Good: Functional components with TypeScript
interface MapViewProps {
  reports: Report[];
  onReportClick: (id: string) => void;
}

export function MapView({ reports, onReportClick }: MapViewProps) {
  return (
    <div className="map-container">
      {/* ... */}
    </div>
  );
}

// ❌ Avoid: Class components (outdated)
class MapView extends React.Component {
  render() { ... }
}
```

### CSS (Tailwind)

```tsx
// ✅ Good: Tailwind utility classes
<button className="bg-primary-600 hover:bg-primary-700 text-white px-4 py-2 rounded-lg">
  Submit Report
</button>

// ✅ Good: Extract repeated patterns to components
<Button variant="primary" size="lg">Submit Report</Button>

// ❌ Avoid: Inline styles (use Tailwind)
<button style={{ backgroundColor: '#dc2626', padding: '8px 16px' }}>
  Submit Report
</button>
```

---

## 🧪 Testing

### Run Tests

```bash
# Unit tests
npm run test

# E2E tests
npm run test:e2e

# SOS flow (Kiro hook)
npm run test:sos

# All tests
npm run test && npm run test:e2e
```

### Writing Tests

**Unit Tests** (Vitest):

```typescript
// src/utils/geo.test.ts
import { describe, it, expect } from 'vitest';
import { calculateDistance } from './geo';

describe('calculateDistance', () => {
  it('should calculate correct distance between two points', () => {
    const a = { lat: 12.9716, lng: 77.5946 }; // Bangalore
    const b = { lat: 19.0760, lng: 72.8777 }; // Mumbai
    
    const distance = calculateDistance(a, b);
    
    expect(distance).toBeCloseTo(970000, -4); // ~970 km
  });
});
```

**E2E Tests** (Playwright):

```typescript
// tests/e2e/report-submission.spec.ts
import { test, expect } from '@playwright/test';

test('user can submit a pothole report', async ({ page }) => {
  await page.goto('http://localhost:3000');
  
  // Click report button
  await page.click('[data-testid="report-button"]');
  await page.click('text=Pothole');
  
  // Mock camera (bypass actual camera)
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      return new MediaStream();
    };
  });
  
  // Take photo
  await page.click('[data-testid="capture-button"]');
  
  // Submit
  await page.click('text=Submit');
  
  // Verify report appears on map
  await expect(page.locator('[data-testid="report-marker"]')).toBeVisible();
});
```

---

## 🗂️ File Organization

### Where to Put Files

```
src/
├── components/
│   ├── Map/
│   │   ├── MapView.tsx           # Main map component
│   │   ├── MapView.test.tsx      # Tests next to component
│   │   ├── Marker.tsx
│   │   └── index.ts              # Barrel export
│   ├── Report/
│   │   ├── ReportButton.tsx
│   │   ├── ReportForm.tsx
│   │   └── index.ts
│   └── SOS/
│       ├── SOSButton.tsx
│       ├── SOSCountdown.tsx
│       └── index.ts
├── services/
│   ├── location.service.ts       # Location logic
│   ├── camera.service.ts         # Camera logic
│   └── api.service.ts            # API calls
├── hooks/
│   ├── useLocation.ts            # Custom hooks
│   └── useSpeed.ts
├── store/
│   ├── mapStore.ts               # Zustand stores
│   └── userStore.ts
├── types/
│   ├── report.types.ts           # Shared types
│   └── user.types.ts
└── utils/
    ├── geo.utils.ts              # Pure utility functions
    └── constants.ts
```

### Barrel Exports

Use `index.ts` for clean imports:

```typescript
// components/Map/index.ts
export { MapView } from './MapView';
export { Marker } from './Marker';

// Usage in other files:
import { MapView, Marker } from '@/components/Map';
```

---

## 🔧 Working with Kiro AI

### Effective Prompts

✅ **Good**:
> "Read civic-map-spec.md, then implement report verification flow with 3+ confirmation threshold"

✅ **Good**:
> "Debug this GPS accuracy issue. See edge-cases.md section on 'Low GPS Accuracy'"

✅ **Good**:
> "Write tests for SOS countdown using the spec in personal-safety-spec.md"

❌ **Avoid**:
> "Build the app" (too vague)

❌ **Avoid**:
> "Make it work" (no context)

### Using Steering Docs

Kiro automatically reads `.kiro/steering/` files. You don't need to reference them explicitly.

**Example**: When you say "implement report submission", Kiro will:
1. Read `civic-map-spec.md` for technical details
2. Apply `india-first-rules.md` for India context
3. Generate code that follows both

---

## 📝 Documentation

### When to Update Docs

**Update immediately**:
- API endpoint changes → Update `docs/ARCHITECTURE.md`
- New edge case discovered → Add to `docs/EDGE_CASES.md`
- Feature scope change → Update spec files

**Update before demo**:
- README.md (accurate feature list)
- QUICKSTART.md (tested setup steps)
- Demo script (matches actual app)

### Documentation Style

- **Be specific**: "GPS accuracy < 50m" not "good accuracy"
- **Use examples**: Show code snippets, not just prose
- **Update dates**: Add "Last Updated: [date]" at bottom
- **Link related docs**: "See ARCHITECTURE.md section 3.2"

---

## 🐛 Debugging

### Common Issues

#### Issue: Map not loading
```bash
# Check console for API key error
# Verify .env file has VITE_GOOGLE_MAPS_API_KEY

# Test API key:
curl "https://maps.googleapis.com/maps/api/js?key=YOUR_KEY"
```

#### Issue: Voice alerts not playing
```typescript
// Check browser support:
if (!('speechSynthesis' in window)) {
  console.error('Speech synthesis not supported');
}

// Check voices loaded:
speechSynthesis.onvoiceschanged = () => {
  const voices = speechSynthesis.getVoices();
  console.log('Available voices:', voices);
};
```

#### Issue: GPS not working
```typescript
// Check permission state:
navigator.permissions.query({ name: 'geolocation' }).then((result) => {
  console.log('Geolocation permission:', result.state);
});

// Test position:
navigator.geolocation.getCurrentPosition(
  (pos) => console.log('Position:', pos.coords),
  (err) => console.error('GPS error:', err)
);
```

### Debug Mode

Enable debug logs:

```typescript
// .env
VITE_DEBUG_MODE=true

// Usage:
import { DEBUG } from '@/utils/constants';

if (DEBUG) {
  console.log('GPS accuracy:', position.coords.accuracy);
}
```

---

## 🚦 Review Checklist

Before creating a PR (or merging to main):

### Code Quality
- [ ] No `console.log` statements (use proper logging)
- [ ] No `any` types (use proper TypeScript types)
- [ ] No hardcoded values (use constants or config)
- [ ] No commented-out code (delete it)
- [ ] Proper error handling (try/catch, error boundaries)

### Functionality
- [ ] Feature works as specified
- [ ] No console errors
- [ ] Tested on Chrome, Safari, Firefox
- [ ] Tested on mobile (responsive)
- [ ] Works offline (if applicable)

### Testing
- [ ] Unit tests added (if new logic)
- [ ] E2E test passes
- [ ] Manual testing done

### Documentation
- [ ] Code comments for complex logic
- [ ] README updated (if public API changed)
- [ ] Spec updated (if behavior changed)

---

## 🎯 Hackathon-Specific Guidelines

### MVP First
Focus on **must-have** features:
1. Civic Map (report submission + verification)
2. Drive Mode (voice alerts)
3. SOS (countdown + SMS + 112)

Everything else is **nice-to-have**.

### Fake It When Needed
For demo purposes, it's OK to:
- ✅ Use fake jam detection (50 simulated users)
- ✅ Hardcode officer verification codes
- ✅ Use "Simulate Bump" button instead of accelerometer

But **always disclose** in demo: "In production, this would use real sensor data."

### Speed Over Perfection
- Use pre-built components (don't reinvent UI)
- Copy-paste similar code (refactor later if time)
- Skip animations if running out of time
- Prioritize working demo over clean code

### Document As You Go
- Update specs when you change behavior
- Add edge cases when you encounter them
- Keep demo script synced with actual features

---

## 🤔 Decision-Making

### When Stuck, Ask:
1. **Does this help the demo?** (If no, skip it)
2. **Is this in the MVP?** (If no, defer it)
3. **Can I fake it for now?** (If yes, do that)
4. **What would Kiro suggest?** (Ask Kiro!)

### Architecture Decisions
For small changes: Just do it.  
For big changes (affects multiple components): Discuss with team first.

**Example**:
- Small: "Change button color" → Just do it
- Big: "Switch from Google Maps to Mapbox" → Discuss first

---

## 📞 Getting Help

### Ask Kiro
Kiro has full context of the project. Use it!

**Examples**:
- "How do I implement this edge case?"
- "Debug this error: [paste error]"
- "Write tests for this component"
- "Suggest better architecture for this feature"

### Team Communication
- **Blockers**: Share immediately (don't wait hours)
- **Decisions**: Document in PR or commit message
- **Ideas**: Write down, evaluate after MVP done

---

## ✅ Final Submission Checklist

### 48 Hours Before Deadline
- [ ] All MVP features working
- [ ] No critical bugs
- [ ] Seed data generated (50+ reports, fake users)
- [ ] Demo video script finalized

### 24 Hours Before Deadline
- [ ] Record demo video
- [ ] Edit demo video
- [ ] Upload to YouTube/Vimeo
- [ ] Write Devpost submission

### 6 Hours Before Deadline
- [ ] Final testing on 3 devices
- [ ] Fix any critical bugs found
- [ ] Finalize README
- [ ] Submit to Devpost

### Buffer Time
Always assume submission system will have issues. Submit **1 hour early**.

---

## 🎉 After Submission

### Post-Hackathon
- Merge all feature branches to `main`
- Tag release: `git tag v1.0-kiroween-2026`
- Write retrospective: What worked? What didn't?
- Decide: Continue building or archive?

### If We Win
- Write blog post about experience
- Share on Twitter, LinkedIn
- Thank Kiro team and AWS

### If We Don't Win
- Still a great learning experience!
- Portfolio project (put on resume)
- Reference for future hackathons

---

## 📜 Code of Conduct

### Be Kind
- Assume good intent
- Give constructive feedback
- Help teammates debug
- Celebrate small wins

### Be Transparent
- Share blockers early
- Document decisions
- Admit when stuck
- Ask for help

### Be Pragmatic
- MVP over perfection
- Ship over polish
- Done over perfect
- Working over elegant

---

## 🙏 Thank You!

You're contributing to something that could help 200M+ two-wheeler riders and improve women's safety in India. That's amazing!

**Let's build something great in 5 days! 🚀**

---

**Questions?**  
- Read [QUICKSTART.md](./QUICKSTART.md) for setup help
- Read [PROJECT_STRUCTURE.md](./PROJECT_STRUCTURE.md) for architecture
- Ask Kiro for code help
- Create a GitHub Discussion for general questions

**Last Updated**: November 29, 2026  
**Hackathon**: Kiroween 2026  
**Team**: Nazar
