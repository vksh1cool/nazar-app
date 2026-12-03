/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_DATA_SOURCE?: 'mock' | 'http';
  readonly VITE_DEBUG_MODE?: string;
  readonly VITE_EMERGENCY_NUMBER?: string;
  readonly VITE_DEFAULT_LAT?: string;
  readonly VITE_DEFAULT_LNG?: string;
  readonly VITE_MAP_STYLE_DAY?: string;
  readonly VITE_MAP_STYLE_NIGHT?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
