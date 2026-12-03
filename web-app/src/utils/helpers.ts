// General helper functions


const hex = (bytes: Uint8Array) => [...bytes].map((x) => x.toString(16).padStart(2, '0')).join('');

/** Random v4 UUID. Platform crypto, no uuid package (UI-DIET-SPEC 7). */
export function generateId(): string {
  const c = globalThis.crypto;
  if (typeof c.randomUUID === 'function') return c.randomUUID(); // missing on old browsers and plain http
  const b = c.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = hex(b);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/**
 * SHA-256 hex of data via crypto.subtle (no hash.js). crypto.subtle exists only in a secure
 * context (https, localhost); on plain http (a phone on the LAN during a demo) it falls back
 * to a 64-bit FNV-1a, which is enough for the photo de-duplication this is used for.
 */
export async function calculateHash(data: string | Uint8Array): Promise<string> {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(bytes))));
  }
  let h = 0xcbf29ce484222325n;
  for (const x of bytes) h = BigInt.asUintN(64, (h ^ BigInt(x)) * 0x100000001b3n);
  return h.toString(16).padStart(16, '0');
}

export interface CompressOptions {
  /** Longest edge in pixels. */
  maxDimension?: number;
  /** Target upper bound for the encoded JPEG. */
  maxBytes?: number;
  initialQuality?: number;
  minQuality?: number;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not read that image'));
    img.src = src;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Image encoding failed'))),
      'image/jpeg',
      quality
    )
  );
}

/**
 * Downscale and re-encode a photo as JPEG.
 *
 * Re-encoding through a canvas also strips all EXIF metadata (including the
 * GPS position and device details embedded by phone cameras). The image is
 * decoded once and only the encode step is repeated while lowering quality.
 */
export async function compressImage(file: Blob, options: CompressOptions = {}): Promise<Blob> {
  const { maxDimension = 1280, maxBytes = 200 * 1024, initialQuality = 0.82, minQuality = 0.4 } = options;
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas is not supported');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    let quality = initialQuality;
    let blob = await canvasToBlob(canvas, quality);
    while (blob.size > maxBytes && quality - 0.1 >= minQuality) {
      quality -= 0.1;
      blob = await canvasToBlob(canvas, quality);
    }
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Could not read image data'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Format timestamp for display
 */
export function formatTimestamp(timestamp: number): string {
  const date = new Date(timestamp);
  const now = Date.now();
  const diff = now - timestamp;

  // Less than 1 minute
  if (diff < 60000) return 'Just now';

  // Less than 1 hour
  if (diff < 3600000) {
    const minutes = Math.floor(diff / 60000);
    return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ago`;
  }

  // Less than 24 hours
  if (diff < 86400000) {
    const hours = Math.floor(diff / 3600000);
    return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  }

  // Less than 7 days
  if (diff < 604800000) {
    const days = Math.floor(diff / 86400000);
    return `${days} ${days === 1 ? 'day' : 'days'} ago`;
  }

  // Show date
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Debounce function
 */
export function debounce<T extends (...args: never[]) => unknown>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: ReturnType<typeof setTimeout>;

  return function executedFunction(...args: Parameters<T>) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };

    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

/**
 * Throttle function
 */
export function throttle<T extends (...args: never[]) => unknown>(
  func: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle: boolean;

  return function executedFunction(...args: Parameters<T>) {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => (inThrottle = false), limit);
    }
  };
}

/**
 * Check if browser supports required features
 */
export function checkBrowserSupport(): {
  supported: boolean;
  missing: string[];
} {
  const missing: string[] = [];

  // Photo capture uses <input type="file" capture>, which needs no extra API.
  if (!('geolocation' in navigator)) missing.push('Location');
  if (!('speechSynthesis' in window)) missing.push('Voice alerts');
  if (!('serviceWorker' in navigator)) missing.push('Offline mode');

  return {
    supported: missing.length === 0,
    missing,
  };
}

/**
 * Request notification permission
 */
export async function requestNotificationPermission(): Promise<boolean> {
  if (!('Notification' in window)) return false;

  if (Notification.permission === 'granted') return true;

  if (Notification.permission !== 'denied') {
    const permission = await Notification.requestPermission();
    return permission === 'granted';
  }

  return false;
}

/**
 * Get battery level (if available)
 */
export async function getBatteryLevel(): Promise<number> {
  const nav = navigator as Navigator & { getBattery?: () => Promise<{ level: number }> };
  if (typeof nav.getBattery === 'function') {
    try {
      const battery = await nav.getBattery();
      return Math.round(battery.level * 100);
    } catch {
      return 100; // Assume full if unavailable
    }
  }
  return 100;
}
