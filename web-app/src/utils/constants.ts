// Configuration constants for Nazar

export const REGION_CONFIG = {
  country: 'india',
  emergencyNumber: '112',
  emergencyName: 'India Emergency Response',
  mapCenter: { lat: 20.5937, lng: 78.9629 }, // India center
  mapZoom: 5,
  languages: ['en', 'hi'],
  primaryLanguage: 'en',
};

export const MAP_CONFIG = {
  defaultCenter: REGION_CONFIG.mapCenter,
  /** Selectable radii (metres) for the proximity map, closest first. */
  viewRadii: [500, 1000, 2000, 5000],
  defaultViewRadius: 2000,
  /** OpenFreeMap public instance: free, no key, no cookies. Override per env. */
  styleUrls: {
    day: import.meta.env.VITE_MAP_STYLE_DAY ?? 'https://tiles.openfreemap.org/styles/liberty',
    night: import.meta.env.VITE_MAP_STYLE_NIGHT ?? 'https://tiles.openfreemap.org/styles/dark',
  },
  styleTimeoutMs: 8000,
  /** Retry the street map this often while the radar fallback is showing. */
  styleRetryMs: 30_000,
  minZoom: 9,
  maxZoom: 19,
  /** India overview until we have a GPS fix. */
  noLocationZoom: REGION_CONFIG.mapZoom,
  /** Local device clock; India is one time zone. */
  nightFromHour: 19,
  nightToHour: 6,
  drive: { pitch: 55, resumeFollowMs: 8000, zoomSlow: 17, zoomMid: 16, zoomFast: 15 },
};

export const REPORT_CONFIG = {
  // Kept small: images travel through the persisted offline outbox (localStorage).
  maxImageSize: 200 * 1024, // 200KB
  maxImageDimension: 1280, // px, longest edge
  maxDescriptionLength: 500,
  rateLimit: {
    maxReports: 5,
    perHours: 1,
  },
  verificationThreshold: 3,
  autoResolveAfterDays: 90,
};

export const SOS_CONFIG = {
  countdownSeconds: 5,
  sirenDuration: 60, // seconds
  sirenFrequency: 1000, // Hz
  locationUpdateInterval: 30, // seconds
  sessionDuration: 60 * 60, // 1 hour
};

export const ROLE_CONFIG = {
  /** Demo gate for officer mode. Shown under the input: this is a demo, not security. */
  demoOfficerCode: '1120',
};

export const POINTS = {
  reportSubmitted: 10,
  reportVerified: 20,
  verifiedOthers: 5,
  reportResolved: 50,
};

/** Drive Mode voice: spacing, merging and tone thresholds (docs/specs-2026-12-03/VOICE-SPEC.md, section 4). */
export const VOICE_CONFIG = {
  leadSeconds: 8, // speak ~8 s before reaching the hazard
  minAlertM: 90, // window floor
  maxAlertM: 150, // window ceiling (potholes, garbage)
  jamAlertM: 300, // jams need more time
  tooCloseM: 20, // never start a line closer than this
  cooldownMs: 6000, // gap between hazard lines
  mergeGapM: 60, // hazards within 60 m of each other become one line
  staleMs: 4000, // a queued line older than this is re-planned
  rearmAfterM: 300, // a spoken hazard can speak again only after you are this far away...
  rearmAfterMs: 10 * 60_000, // ...and this much time has passed
  busyCount: 3,
  busyWindowMs: 60_000,
  majorConfirmations: 5,
  repeatRides: 2,
  nightStartHour: 19,
  nightEndHour: 6,
  gpsLostMs: 15_000,
  chime: true,
} as const;

/** 'mock' (default) uses the in-browser demo backend; 'http' talks to API_BASE_URL. */
export const DATA_SOURCE: 'mock' | 'http' = import.meta.env.VITE_DATA_SOURCE === 'http' ? 'http' : 'mock';
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '';
export const DEBUG = import.meta.env.VITE_DEBUG_MODE === 'true';

/**
 * Road rating: 0-100 Road Score per stretch of road, from rider reports
 * (docs/specs-2026-12-03/ROAD-QUALITY-SPEC.md, sections 3 and 4.1). All thresholds live here.
 * "Size" is the OSM road class from the map tiles; width and lanes are not in the data.
 */
export const ROAD_CONFIG = {
  matchRadiusM: 18,
  tieBreakM: 3,
  maxReportAccuracyM: 50,
  chunkM: 400,
  minChunkM: 60,
  minLengthForDensityM: 200,
  maxAgeDays: 90, // same as REPORT_CONFIG.autoResolveAfterDays
  fullWeightDays: 30,
  oldWeight: 0.4,
  unverifiedWeight: 0.5,
  extraPerConfirmation: 0.1,
  maxTrust: 1.5,
  potholePenalty: 8, // per weighted pothole per km, times k
  potholeCap: 80,
  unpavedPenalty: 20,
  trackPenalty: 10,
  garbagePenalty: 5,
  garbageCap: 10,
  openIssueCap: 84,
  bandFloors: [85, 70, 50, 30] as const, // Excellent, Good, Average, Poor; below = Very poor
  /**
   * The only colours the rating adds: 5 muted band swatches, used on road lines and the legend
   * only. Index 0 Excellent ... 4 Very poor. Blue (good) to rust (bad) stays apart for
   * red-green colour blindness; on dark, worse = brighter.
   */
  bandColors: {
    day: ['#4e86a3', '#93b5c6', '#b59a5f', '#d4884a', '#9a4519'],
    night: ['#4a6b7c', '#5a8296', '#9d8c66', '#d68650', '#f0a674'], // L* 43 52 59 63 74
  } as const,
  minExtractZoom: 14, // tiles carry stable way ids only at z14
  minShowZoom: 12, // hide the lines on the city overview: calmer map
  computeEveryMs: 1000,
  computeEveryMsLowEnd: 2500,
  driveComputeEveryMs: 5000,
  maxCachedSegments: 4000,
  demoSnapM: 300,
  ahead: { lookM: 2000, coneDeg: 40, minSpeedKmh: 15, minPotholes: 2, rearmM: 1000, rearmMs: 10 * 60_000 },
} as const;
