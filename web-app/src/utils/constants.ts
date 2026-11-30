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
  defaultZoom: 13,
  minZoom: 3,
  maxZoom: 20,
  clusterRadius: 50,
};

export const REPORT_CONFIG = {
  maxImageSize: 500 * 1024, // 500KB
  imageQuality: 0.8,
  maxDescriptionLength: 500,
  rateLimit: {
    maxReports: 5,
    perHours: 1,
  },
  verificationThreshold: 3,
  autoResolveAfterDays: 90,
};

export const DRIVE_MODE_CONFIG = {
  activationSpeed: 15, // km/h
  activationDuration: 10, // seconds
  alertDistance: 100, // meters
  alertRepeatDistance: 50, // meters
  voiceVolume: 1.0,
};

export const SOS_CONFIG = {
  countdownSeconds: 5,
  sirenDuration: 60, // seconds
  sirenFrequency: 1000, // Hz
  locationUpdateInterval: 30, // seconds
  sessionDuration: 60 * 60, // 1 hour
};

export const POINTS = {
  reportSubmitted: 10,
  reportVerified: 20,
  verifiedOthers: 5,
  reportResolved: 50,
};

export const COLORS = {
  pothole: {
    light: '#fca5a5',
    default: '#dc2626',
    dark: '#991b1b',
  },
  garbage: {
    light: '#fcd34d',
    default: '#f59e0b',
    dark: '#b45309',
  },
  jam: {
    light: '#fdba74',
    default: '#ea580c',
    dark: '#c2410c',
  },
  status: {
    unverified: '#9ca3af',
    verified: '#22c55e',
    inProgress: '#3b82f6',
    resolved: '#6b7280',
  },
};

export const VOICE_TEMPLATES = {
  en: {
    pothole: 'Pothole {side} in {distance} meters. Slow down.',
    garbage: 'Garbage pile {side} in {distance} meters.',
    jam: 'Traffic jam ahead in {distance} meters. Consider an alternate route.',
    stillThere: 'Is this still there?',
  },
  hi: {
    pothole: '{distance} meter aage, {side} pothole hai. Dhire chalayen.',
    garbage: '{distance} meter aage, {side} kachra hai.',
    jam: 'Aage traffic jam hai. Dusra raasta istemal karein.',
    stillThere: 'Kya yeh abhi bhi hai?',
  },
};

export const VOICE_SIDE_PHRASES = {
  en: { left: 'on the left', right: 'on the right', center: 'straight ahead' },
  hi: { left: 'left side', right: 'right side', center: 'saamne' },
} as const;

/** 'mock' (default) uses the in-browser demo backend; 'http' talks to API_BASE_URL. */
export const DATA_SOURCE: 'mock' | 'http' = import.meta.env.VITE_DATA_SOURCE === 'http' ? 'http' : 'mock';
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '';
export const DEBUG = import.meta.env.VITE_DEBUG_MODE === 'true';
