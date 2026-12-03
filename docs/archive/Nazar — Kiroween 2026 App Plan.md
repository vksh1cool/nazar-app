# Nazar — Kiroween 2026 App Plan

Nov 29, 2026 · @Launch Pixel

## Deadline first

Submissions close on December 4, 2026, which leaves about 5 days, so the most important decision is what to cut. Kiro credit requests close on December 1, 2026 ([Internshala listing](https://internshala.com/competitions/?p=13309)).

Kiroween 2026 is an international, online, Halloween-themed hackathon run by Kiro and sponsored by AWS. Judging runs from December 16, 2026 to January 29, 2027.

## India or world

Go India-first and build it so other countries can be added later. Swachh Bharat, the 112 emergency number, Indian traffic police, potholes and two-wheeler riders are all Indian problems, and that makes the story concrete.

Judges remember "this fixes a real problem for 200 million two-wheeler riders" more than a generic "global safety app". Keep the emergency number, map region and civic body as settings, and in the pitch say it works anywhere.

## Ideas organised

Everything fits into two parts:

- **A. Civic Map.** You report a problem, other people confirm it, the app warns those affected, and an authority fixes it. Potholes, garbage and traffic jams all follow these same steps.
- **B. Personal Safety.** This is just for you: SOS and anti-theft.

| Feature | What it does | Who it helps | Reality check |
| --- | --- | --- | --- |
| Pothole alerts | Spoken warning ("Pothole in 100 m, left side") before you reach it | Two-wheeler riders | Very doable. This is the hero feature |
| Pothole reporting | One tap plus a photo. The motion sensor can also detect hard jolts automatically | Everyone | Use both: human reports are fast, sensor data confirms them |
| Traffic jam to officer | Finds jams from slow-moving app users and sends the nearest on-duty officer a route to the jam | Traffic police | Needs a separate officer mode. Simulate it in the demo |
| Swachh Bharat | Photo report of garbage, sent to the city ward, closed with before/after proof | Citizens, the city | Easy. It reuses the pothole reporting flow |
| Women's SOS | Shares live location with trusted contacts, calls 112, plays a loud siren | Women, everyone | Doable. See Reality checks |
| Snatch-cam | Takes a front-camera photo plus location when someone enters the wrong PIN | Phone owners | Android only. iOS doesn't allow it |

## The app: Nazar

*Nazar* means "watchful eye", which fits India and fits Halloween. Tagline: "The city's third eye." Keep it simple: one map, one button, one SOS.

1. **Home is the map.** Potholes, garbage and jams appear as colour-coded pins. Grey means unverified. Red means at least 3 people or sensor hits have confirmed it.
2. **One "+" button** opens 3 big icons: Pothole, Garbage, Jam. You take a photo and you're done, in under 5 seconds. Location is filled in automatically.
3. **Drive Mode turns on by itself** above about 15 km/h. The screen gets simpler, alerts are spoken, and you never touch anything while riding. As you pass a reported pothole it asks "Still there?", so fixed potholes disappear from the map on their own.
4. **SOS is always one gesture away:** a red button, a home-screen widget or a shake. A 5-second countdown cancels false alarms. Then it:
   - texts 3 to 5 trusted contacts a live-location link that updates every 30 seconds
   - calls 112
   - plays a siren at full volume, even if the phone is on silent
   - starts recording audio
5. **Anti-theft mode:** after 2 wrong PIN attempts it silently takes a front-camera photo and sends it with the location to your contacts.

**Roles:** Citizen is the default. Traffic Officer and Municipal Worker are modes you switch on with a verification code, so it's still one app.

**Gamification for Swachh Bharat:** points for reports that get confirmed, plus a leaderboard for each ward. This is what keeps people sending reports.

## Reality checks before pitching

- **"High frequency buzz":** use a loud audible siren, not a high-pitched or ultrasonic one. Very high frequencies are hard for adults to hear and phone speakers can't play them well. What you need is loud.
- **"SOS to police":** no public police system exists that an app can send alerts into directly. Auto-calling 112 and sharing your location is the honest version. The 112 India system already exists, so present the app as the quickest way to reach it.
- **Snatch-cam:** say how the photos are used, because the app photographs another person. Frame it as "only on your own device, after wrong PIN attempts, sent only to you".
- **Traffic data:** Google doesn't give out raw traffic data. Work out jams from your own users' speeds, and in the demo use about 50 fake users you create yourself.

## 5-day hackathon plan

| Priority | Scope |
| --- | --- |
| Must actually work | The map, the report flow for potholes and garbage, the Drive Mode spoken alert, and SOS (SMS with location, siren, 112) |
| Fake it believably | Jam detection, with fake users and an officer screen getting the alert. Replace sensor-based pothole detection with a "simulate bump" button |
| Stretch goal | Snatch-cam on Android |

**Suggested stack:** Flutter or React Native, Firebase or AWS Amplify for the backend and live updates, and Google Maps or Mapbox. AWS is the sponsor, so AWS Location Service is a nice touch.

**Use Kiro visibly, because the judging looks at it.** Entries must be a working app built with Kiro: vibe coding, agent hooks, steering docs, MCP or specs ([Kiroween on Devpost](https://kiroween.devpost.com)). Write a spec for each of the two parts, keep steering docs for the "India-first" rules, and add a hook that auto-tests the SOS flow. Show all of this in the demo video.

**Which category:** the 2026 categories aren't confirmed yet. In 2025 they included Resurrection (revive an obsolete technology) and Frankenstein, about stitching different technologies together into one app, which this all-in-one app fits well ([Decoding Kiroween](https://dev.to/brian_mk/decoding-kiroween-4nm)). Check the official rules page for this year's list before you submit.

## Sources

- [Kiroween 2026: Kiro Hackathon, Internshala](https://internshala.com/competitions/?p=13309)
- [Welcome to Kiroween, Devpost](https://kiroween.devpost.com)
- [Decoding Kiroween, DEV Community](https://dev.to/brian_mk/decoding-kiroween-4nm)
