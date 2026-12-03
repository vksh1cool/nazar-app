// Core type definitions for Nazar

export type ReportType = 'pothole' | 'garbage' | 'jam';
export type ReportStatus = 'unverified' | 'verified' | 'in-progress' | 'resolved';
export type UserRole = 'citizen' | 'officer' | 'worker' | 'admin';

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface Location extends Coordinates {
  accuracy: number;
  address?: string;
}

/** A GPS fix enriched with motion data derived from consecutive readings. */
export interface LocationFix extends Location {
  timestamp: number;
  /** km/h. Derived from consecutive fixes when the device does not report it. */
  speedKmh: number | null;
  /** Degrees clockwise from north. Derived from movement when not reported. */
  heading: number | null;
  /** Implausible jump from the previous fix, not yet confirmed by a second fix: position is the previous one. */
  jump?: boolean;
}

export interface Report {
  id: string;
  type: ReportType;
  location: Location;
  imageUrl: string;
  imageHash: string;
  description?: string;
  status: ReportStatus;
  confirmations: number;
  confirmedBy: string[];
  reportedBy: string;
  timestamp: number;
  ward?: string;
  municipalBody?: string;
  /** Local-only: 'pending' while the write sits in the offline outbox. */
  syncState?: 'pending' | 'synced';
}

/** Geographic bounding box used for area queries. */
export interface Bounds {
  minLat: number;
  minLng: number;
  maxLat: number;
  maxLng: number;
}

export interface User {
  id: string;
  role: UserRole;
  name?: string;
  phone?: string;
  trustedContacts: TrustedContact[];
  points: number;
  ward?: string;
  verificationCode?: string;
}

export interface TrustedContact {
  id: string;
  name: string;
  phone: string;
  priority: number;
  verified: boolean;
  addedAt: number;
}

export interface SOSEvent {
  id: string;
  triggeredAt: number;
  triggeredBy: 'button' | 'widget' | 'shake';
  canceled: boolean;
  canceledAt?: number;
  location: Location;
  contactsNotified: string[];
  liveSessionId?: string;
}

export interface LiveSession {
  id: string;
  userId: string;
  startedAt: number;
  expiresAt: number;
  active: boolean;
  locations: Array<{
    lat: number;
    lng: number;
    accuracy: number;
    timestamp: number;
    battery: number;
  }>;
}

export interface JamData {
  id: string;
  location: Location;
  affectedUsers: number;
  avgSpeed: number;
  severity: 'low' | 'medium' | 'high';
  detectedAt: number;
  estimatedClearTime?: number;
}

export interface LeaderboardEntry {
  rank: number;
  username: string;
  points: number;
  reportsCount: number;
}

export interface VoiceAlert {
  distance: number;
  /** 'unknown' when the heading is unknown: the side is then left out, never guessed. */
  side: 'left' | 'right' | 'center' | 'unknown';
  type: ReportType;
  text: string;
}
