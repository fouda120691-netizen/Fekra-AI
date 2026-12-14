/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Ramadan fasting mode (prototype): an opt-in, off-by-default preference
 * that retimes nutrition around suhoor/iftar and shifts training guidance
 * to fasting-friendly hours. Persisted locally only; when off, the app's
 * normal nutrition and training presentation is unchanged.
 */

import { useCallback, useEffect, useState } from 'react';

export const RAMADAN_MODE_STORAGE_KEY = 'fekra_ramadan_mode';
const RAMADAN_MODE_EVENT = 'fekra:ramadan-mode-change';

export function getRamadanMode(): boolean {
  try {
    return localStorage.getItem(RAMADAN_MODE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setRamadanMode(enabled: boolean): void {
  try {
    if (enabled) {
      localStorage.setItem(RAMADAN_MODE_STORAGE_KEY, '1');
    } else {
      localStorage.removeItem(RAMADAN_MODE_STORAGE_KEY);
    }
  } catch {
    // Storage unavailable (private mode etc.) — mode simply won't persist.
  }
  try {
    window.dispatchEvent(new CustomEvent(RAMADAN_MODE_EVENT, { detail: enabled }));
  } catch {
    // Non-browser environment; nothing to notify.
  }
}

/** Shared hook so every page/toggle stays in sync within the session. */
export function useRamadanMode(): [boolean, (enabled: boolean) => void] {
  const [enabled, setEnabled] = useState<boolean>(() => getRamadanMode());

  useEffect(() => {
    const sync = () => setEnabled(getRamadanMode());
    window.addEventListener(RAMADAN_MODE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(RAMADAN_MODE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const update = useCallback((next: boolean) => {
    setEnabled(next);
    setRamadanMode(next);
  }, []);

  return [enabled, update];
}
