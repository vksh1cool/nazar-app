// Map state management with Zustand

import { create } from 'zustand';
import type { Report, Coordinates } from '../types';
import { generateId, formatTimestamp } from '../utils/helpers';
import { MAP_CONFIG } from '../utils/constants';

interface MapState {
  // State
  center: Coordinates;
  zoom: number;
  reports: Report[];
  selectedReport: Report | null;
  driveMode: boolean;
  userLocation: Coordinates | null;

  // Actions
  setCenter: (center: Coordinates) => void;
  setZoom: (zoom: number) => void;
  addReport: (report: Omit<Report, 'id' | 'timestamp' | 'confirmations' | 'confirmedBy'>) => void;
  updateReport: (id: string, updates: Partial<Report>) => void;
  deleteReport: (id: string) => void;
  setSelectedReport: (report: Report | null) => void;
  setDriveMode: (enabled: boolean) => void;
  setUserLocation: (location: Coordinates | null) => void;
  verifyReport: (id: string, userId: string) => void;
  loadMockReports: () => void;
}

export const useMapStore = create<MapState>((set, get) => ({
  // Initial state
  center: MAP_CONFIG.defaultCenter,
  zoom: MAP_CONFIG.defaultZoom,
  reports: [],
  selectedReport: null,
  driveMode: false,
  userLocation: null,

  // Actions
  setCenter: (center) => set({ center }),

  setZoom: (zoom) => set({ zoom }),

  addReport: (reportData) => {
    const report: Report = {
      ...reportData,
      id: generateId(),
      timestamp: Date.now(),
      confirmations: 0,
      confirmedBy: [],
    };

    set((state) => ({
      reports: [...state.reports, report],
    }));
  },

  updateReport: (id, updates) => {
    set((state) => ({
      reports: state.reports.map((r) => (r.id === id ? { ...r, ...updates } : r)),
    }));
  },

  deleteReport: (id) => {
    set((state) => ({
      reports: state.reports.filter((r) => r.id !== id),
      selectedReport: state.selectedReport?.id === id ? null : state.selectedReport,
    }));
  },

  setSelectedReport: (report) => set({ selectedReport: report }),

  setDriveMode: (enabled) => set({ driveMode: enabled }),

  setUserLocation: (location) => set({ userLocation: location }),

  verifyReport: (id, userId) => {
    set((state) => ({
      reports: state.reports.map((r) => {
        if (r.id === id && !r.confirmedBy.includes(userId)) {
          const confirmations = r.confirmations + 1;
          const status = confirmations >= 3 ? 'verified' : 'unverified';
          
          return {
            ...r,
            confirmations,
            confirmedBy: [...r.confirmedBy, userId],
            status,
          };
        }
        return r;
      }),
    }));
  },

  loadMockReports: () => {
    // Generate mock reports for demo
    const mockReports: Report[] = [
      // Bangalore potholes
      {
        id: generateId(),
        type: 'pothole',
        location: { lat: 12.9716, lng: 77.5946, accuracy: 15 },
        imageUrl: '/mock/pothole1.jpg',
        imageHash: 'mock-hash-1',
        status: 'verified',
        confirmations: 5,
        confirmedBy: ['user1', 'user2', 'user3', 'user4', 'user5'],
        reportedBy: 'user1',
        timestamp: Date.now() - 86400000 * 2, // 2 days ago
        ward: 'Ward 23',
        municipalBody: 'BBMP',
      },
      {
        id: generateId(),
        type: 'pothole',
        location: { lat: 12.9352, lng: 77.6245, accuracy: 20 },
        imageUrl: '/mock/pothole2.jpg',
        imageHash: 'mock-hash-2',
        status: 'unverified',
        confirmations: 1,
        confirmedBy: ['user2'],
        reportedBy: 'user2',
        timestamp: Date.now() - 3600000, // 1 hour ago
        ward: 'Ward 24',
        municipalBody: 'BBMP',
      },
      // Garbage reports
      {
        id: generateId(),
        type: 'garbage',
        location: { lat: 12.9850, lng: 77.5990, accuracy: 18 },
        imageUrl: '/mock/garbage1.jpg',
        imageHash: 'mock-hash-3',
        status: 'verified',
        confirmations: 4,
        confirmedBy: ['user3', 'user4', 'user5', 'user6'],
        reportedBy: 'user3',
        timestamp: Date.now() - 86400000, // 1 day ago
        ward: 'Ward 22',
        municipalBody: 'BBMP',
      },
      {
        id: generateId(),
        type: 'garbage',
        location: { lat: 12.9279, lng: 77.6271, accuracy: 25 },
        imageUrl: '/mock/garbage2.jpg',
        imageHash: 'mock-hash-4',
        status: 'unverified',
        confirmations: 2,
        confirmedBy: ['user4', 'user5'],
        reportedBy: 'user4',
        timestamp: Date.now() - 7200000, // 2 hours ago
        ward: 'Ward 25',
        municipalBody: 'BBMP',
      },
      // Traffic jam
      {
        id: generateId(),
        type: 'jam',
        location: { lat: 12.9698, lng: 77.7500, accuracy: 30 },
        imageUrl: '/mock/jam1.jpg',
        imageHash: 'mock-hash-5',
        status: 'verified',
        confirmations: 10,
        confirmedBy: Array.from({ length: 10 }, (_, i) => `user${i + 1}`),
        reportedBy: 'user5',
        timestamp: Date.now() - 1800000, // 30 minutes ago
        ward: 'Ward 26',
        municipalBody: 'BBMP',
      },
    ];

    set({ reports: mockReports });
  },
}));
