# Nazar - The City's Third Eye

An India-first civic reporting and personal safety PWA. Riders report potholes, garbage and traffic jams, the app rates each road, speaks short alerts before a hazard, and has an SOS that dials 112.

**Live app:** https://nazar-app-6ko.pages.dev (works on phones and laptops; on a laptop, start the Demo ride from the header menu).

Built for the Kiroween 2026 hackathon. Kiro specs, steering and hooks are in `.kiro/`; [docs/HOW-WE-USED-KIRO.md](./docs/HOW-WE-USED-KIRO.md) says what else was used.

## Features

- **Street map** - MapLibre GL on OpenFreeMap (open source, OpenStreetMap data, no API key). Grey pins are unverified, red pins are confirmed. Light and dark; a simple radar view if the map cannot load.
- **Road rating** - each stretch of road gets a 0-100 Road Score from rider pothole reports per km, the OpenStreetMap road class and the surface, shown in five bands: Excellent, Good, Average, Poor, Very poor. Tap a road for the reasons. Roads with no reports stay unrated.
- **Report** - pothole, garbage or jam with a photo and GPS. Verified after 3 confirmations. Photos are resized and EXIF-stripped.
- **Drive Mode** - a soft chime and one short line before a verified hazard ahead ("Pothole in 90 metres."), English or Hindi, using the most natural voice on the device. It speaks alerts only. A demo ride shows it on a laptop.
- **SOS** - 5-second cancellable countdown, then opens the dialer with 112, sounds a siren and prepares an SMS with your location to your SOS contacts. You press call and send; nothing is sent automatically.
- **Officer screen (demo)** - worst-rated roads and simulated jam alerts. Demo data only; it reaches no real officer.
- **Light** - plain UI, no web fonts, Lite mode (auto on low-spec phones), offline queue that syncs later.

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
