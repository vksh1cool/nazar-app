# Nazar - The City's Third Eye

An India-first civic reporting and personal safety PWA. Report potholes, garbage and traffic jams, get spoken hazard alerts while riding, and trigger an SOS that calls 112 in one tap.

Built for the Kiroween 2026 hackathon with Kiro AI.

## Features

- **Civic map** - report potholes, garbage and jams with a photo and GPS location. Reports become verified after 3 community confirmations.
- **Drive Mode** - voice alerts in English or Hindi for verified hazards ahead ("Pothole on the left in 80 meters").
- **SOS** - 5-second cancellable countdown, then calls 112, sounds a siren and shares your location with trusted contacts.
- **Street map** - MapLibre GL + OpenFreeMap (keyless, OpenStreetMap data): street names, road classes, one-way arrows, flyovers. Clustered pins: grey unverified, red confirmed. Day and night styles; falls back to a simple radar view if the map cannot load.
- **Offline-first** - reports are cached, and new reports queue while offline and sync automatically.

## Quick start

Requires Node.js 18+.

```bash
cd web-app
npm install
cp .env.example .env   # optional, defaults work out of the box
npm run dev            # http://localhost:3000
```

By default the app uses an in-browser mock backend that seeds demo reports around your location, so no API keys are needed.

| Script              | Purpose                    |
| ------------------- | -------------------------- |
| `npm run dev`       | Start the dev server       |
| `npm run build`     | Type-check and build       |
| `npx vitest run`    | Run unit tests             |
| `npm run lint`      | Lint                       |

## Configuration

Set in `web-app/.env` (see `.env.example`):

| Variable            | Default | Description                                      |
| ------------------- | ------- | ------------------------------------------------ |
| `VITE_DATA_SOURCE`  | `mock`  | `mock` for the demo backend, `http` for a real API |
| `VITE_API_BASE_URL` | -       | REST API base URL, used when `VITE_DATA_SOURCE=http` |

Region-specific values (emergency number, voice templates, map defaults) live in `web-app/src/utils/constants.ts`.

## Project structure

```
web-app/src/
  components/   UI: Map, Report, DriveMode, SOS, Layout, ui (primitives)
  hooks/        useDriveAlerts, useReportsInView, useOnlineStatus
  lib/cache/    Memory, persistent and stale-while-revalidate query caches
  lib/geo/      Spatial grid index for nearby lookups
  services/     Reports repository, API client, location, geocoding, speech, siren
  store/        Zustand stores (map, user, SOS, toasts)
docs/           Architecture, demo script, edge cases
.kiro/          Kiro specs, steering rules and hooks
```

## Architecture

```
UI -> mapStore -> ReportsRepository -> ReportsDataSource (mock | HTTP)
                        |
                 QueryCache (memory + localStorage)   Outbox (offline writes)
```

- Reads are cached per ~5 km area: fresh for 2 minutes, then served stale while refreshing in the background, and persisted for instant reloads.
- Writes go to a persisted outbox first, are shown immediately, and sync in order when online. The HTTP client sends `Idempotency-Key` headers so retries never duplicate reports.
- Nearby queries (Drive Mode, duplicate detection) use a spatial grid index instead of scanning every report.

See [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) for the planned AWS backend.

## Privacy

Photos are resized and stripped of EXIF metadata (including GPS) before upload. Reporter identities are never shown publicly.

## License

MIT
