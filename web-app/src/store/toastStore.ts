// Non-blocking notifications (replaces window.alert, which froze the UI and
// was easy to miss on mobile).

import { create } from 'zustand';
import { generateId } from '../utils/helpers';

export type ToastTone = 'success' | 'error' | 'info' | 'warning';

export interface Toast {
  id: string;
  tone: ToastTone;
  title: string;
  description?: string;
}

interface ToastState {
  toasts: Toast[];
  push: (toast: Omit<Toast, 'id'>, durationMs?: number) => string;
  dismiss: (id: string) => void;
}

const MAX_VISIBLE = 3;

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],
  push: (toast, durationMs = toast.tone === 'error' ? 7000 : 4000) => {
    const id = generateId();
    set({ toasts: [...get().toasts, { ...toast, id }].slice(-MAX_VISIBLE) });
    if (durationMs > 0) setTimeout(() => get().dismiss(id), durationMs);
    return id;
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}));

const push = (tone: ToastTone) => (title: string, description?: string) =>
  useToastStore.getState().push({ tone, title, description });

export const toast = {
  success: push('success'),
  error: push('error'),
  info: push('info'),
  warning: push('warning'),
};
