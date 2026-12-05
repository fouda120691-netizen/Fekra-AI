/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface NotificationSettings {
  enabled: boolean;
  soundEnabled: boolean;
  // Meals Timing
  mealsEnabled: boolean;
  breakfastTime: string; // "08:30"
  lunchTime: string;     // "14:00"
  dinnerTime: string;    // "20:30"
  snackTime: string;     // "17:00"
  // Water Drinking
  waterEnabled: boolean;
  waterIntervalMinutes: number; // 60, 90, 120
  waterStartTime: string; // "08:00"
  waterEndTime: string;   // "22:00"
  // Workout Reminder
  workoutEnabled: boolean;
  workoutTime: string;    // "18:00"
}

export interface InAppAlert {
  id: string;
  type: 'meal' | 'water' | 'workout' | 'test';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  actionType?: 'drink_water' | 'view_diet' | 'view_gym';
}

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabled: true,
  soundEnabled: true,
  mealsEnabled: true,
  breakfastTime: '08:30',
  lunchTime: '14:00',
  dinnerTime: '20:30',
  snackTime: '17:00',
  waterEnabled: true,
  waterIntervalMinutes: 60,
  waterStartTime: '08:00',
  waterEndTime: '22:00',
  workoutEnabled: true,
  workoutTime: '17:30',
};

const STORAGE_KEY_SETTINGS = 'fekra_notifications_settings_v1';
const STORAGE_KEY_HISTORY = 'fekra_notifications_history_v1';

export function loadNotificationSettings(): NotificationSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SETTINGS);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...DEFAULT_NOTIFICATION_SETTINGS, ...parsed };
    }
  } catch (e) {
    console.warn('Failed to load notification settings:', e);
  }
  return DEFAULT_NOTIFICATION_SETTINGS;
}

export function saveNotificationSettings(settings: NotificationSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings));
  } catch (e) {
    console.warn('Failed to save notification settings:', e);
  }
}

export function loadNotificationHistory(): InAppAlert[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_HISTORY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.slice(0, 30);
    }
  } catch (e) {
    console.warn('Failed to load notification history:', e);
  }
  return [];
}

export function saveNotificationHistory(history: InAppAlert[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(history.slice(0, 30)));
  } catch (e) {
    console.warn('Failed to save notification history:', e);
  }
}

/**
 * Plays a pleasant modern melodic chime using the Web Audio API.
 */
export function playNotificationChime(type: 'meal' | 'water' | 'workout' | 'test' = 'test') {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;

    const ctx = new AudioContextClass();
    const now = ctx.currentTime;

    // Frequencies tailored to type
    let freq1 = 587.33; // D5
    let freq2 = 880.0;  // A5
    let freq3 = 1174.66; // D6

    if (type === 'water') {
      freq1 = 523.25; // C5
      freq2 = 659.25; // E5
      freq3 = 783.99; // G5
    } else if (type === 'workout') {
      freq1 = 440.0;  // A4
      freq2 = 659.25; // E5
      freq3 = 880.0;  // A5
    }

    const playTone = (freq: number, start: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.25, start + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc.stop(start + duration);
    };

    playTone(freq1, now, 0.4);
    playTone(freq2, now + 0.12, 0.45);
    playTone(freq3, now + 0.24, 0.6);
  } catch (e) {
    console.warn('Could not play notification audio:', e);
  }
}

/**
 * Requests native browser notification permission.
 */
export async function requestBrowserNotificationPermission(): Promise<NotificationPermission> {
  if (!('Notification' in window)) {
    return 'denied';
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch (e) {
    console.warn('Notification permission request failed:', e);
    return 'denied';
  }
}

/**
 * Shows browser native notification if permitted.
 */
export function showBrowserNotification(title: string, body: string, icon = '💧') {
  if (!('Notification' in window)) return;
  if (Notification.permission === 'granted') {
    try {
      new Notification(title, {
        body,
        icon: 'https://cdn-icons-png.flaticon.com/512/2966/2966486.png',
      });
    } catch (e) {
      console.warn('Native notification failed:', e);
    }
  }
}
