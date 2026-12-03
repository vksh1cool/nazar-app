# Nazar - demo video script (2:45)

Kiroween 2026. The rules say under 3 minutes; this script runs 2:45 so there is slack.
It shows only what the app does today (branch `claude/submission-2026-12-03`, 3 Dec 2026).
Everything marked "demo" in the app is simulated data and reaches nobody. Say so on camera.

## Before you record

- Profile -> Demo -> **Reset demo data**, then reload. Starts clean (no stacked test reports).
- Laptop: Chrome or Edge, window about 1280 x 800. Phone clip for SOS (the dialer and the
  SMS app only open on a phone). Test the `sms:` link on the phone you film; iPhone was not tested.
- Speakers on. The voice uses the best voice installed on the device (Indian English or Hindi
  first, Google / neural / "Enhanced" voices next). Edge on Windows and Chrome on Android sound best.
- Pick a map spot with rated roads before recording (demo data is thin: at street zoom only a
  few roads get a rating). Zoom 15 or closer.
- Do one run of each part once before the real take, then Reset demo data again.

## Script

### 0:00-0:12 Hook

**Screen:** the app opening on the street map.

> "Riders in Indian cities find potholes the hard way. Nazar is a free web app: riders mark
> potholes, the app rates each road, warns you out loud before a pothole, and gives you an SOS."

### 0:12-0:40 Map and road rating

**Screen:** pan the map, then tap a coloured road.

- The map is MapLibre on OpenFreeMap: open source, OpenStreetMap data, no API key.
- Pins: grey = not yet confirmed, red = confirmed by riders.
- Roads near reports are coloured in five bands: **Excellent, Good, Average, Poor, Very poor**.
- Tap a road: the card shows the band, a 0-100 Road Score, the reasons (for example "3 potholes in 400 m")
  and "Based on N reports". Tap an empty road: "Not rated. No reports in the last 90 days".

> "Each stretch of road gets a score from the potholes riders reported on it, per kilometre,
> the kind of road it is in OpenStreetMap, and whether it is paved. Five bands, from Excellent
> to Very poor. Roads with no reports are left plain, not guessed."

### 0:40-1:00 Report a pothole

**Screen:** tap the report button, pick Pothole, take or pick a photo, submit.

> "Reporting takes three taps: what it is, a photo, send. The photo is shrunk and its location
> data is stripped. A report turns red only after three riders confirm it."

The new pin shows grey. Mention it works offline: the report waits and syncs later.

### 1:00-1:40 Drive Mode with the calm voice

**Screen:** Profile -> Demo -> **Demo ride to the nearest pothole**. Drive Mode opens (dark
screen, map follows you, "Demo ride" chip, big Stop button).

- The simulated rider moves at 30 km/h. The "Ahead" list counts the metres down.
- At about 90-100 m: a soft chime, then one short line, for example "Pothole in 90 metres."
- The voice speaks only alerts. No chatter, no "AI assistant" voice.

> "In Drive Mode you don't look at the phone. You hear one short line, once, before the
> pothole. Hindi works too."

Optional (5 s): Profile -> Voice alerts -> हिन्दी, a sample line plays.

Then press **Stop**.

### 1:40-2:15 SOS (film on a phone)

**Screen:** press **SOS**. A 5 second countdown with a Cancel button.

- When it ends, the phone dialer opens with 112, a siren sounds, and the screen says
  "Call 112 and text your location."
- **Text my location** opens the SMS app with a Google Maps link to where you are, addressed
  to your saved SOS contacts if you added any. You press Send.
- "I'm safe, end SOS" stops it.

> "One press, five seconds to cancel. Then the phone dials 112 and your location is ready to
> text to your people. Nothing is sent behind your back: you press call, you press send."

Do not say the police are alerted or that an SMS is sent automatically. Neither happens.

### 2:15-2:35 Officer screen (demo)

**Screen:** Profile -> Demo -> **Simulate traffic jam** (8 demo riders brake 350 m ahead; a
toast says the jam was detected). Then Profile -> Mode -> **Traffic officer**, code **1120**.

- The officer home shows **Worst roads** (from the road ratings on the map) and the jam alert:
  rider count, average speed, coordinates, an **Open route** link (Google Maps) and Acknowledge.

> "For the city side: when five or more riders crawl under 10 km/h in one spot, it shows up
> here as a jam, next to the worst-rated roads. This screen is a demo: it reaches no real officer."

Switch back with **Citizen mode**.

### 2:35-2:45 Light and honest close

**Screen:** Profile -> Lite mode (Auto / On / Off), then the map again.

> "It's plain on purpose: a few calm colours, no web fonts, and a Lite mode that turns itself on
> for old or low-memory phones. Specs, steering rules and an SOS test hook live in the `.kiro`
> folder; much of the code was written with Claude Code, and the repo says which. Nazar."

## Words to avoid on camera

- "Alerts the police", "help is on the way", "SMS sent automatically", "live tracking",
  "recording starts": the app does none of these.
- Any AWS service: none is wired.
- "Built entirely with Kiro": git shows Claude Code co-wrote most commits
  (see `docs/HOW-WE-USED-KIRO.md`).
- Road width or lane counts: the rating uses the OpenStreetMap road class only.
