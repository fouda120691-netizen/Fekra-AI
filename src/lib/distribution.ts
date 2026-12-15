/**
 * Distribution channel flags, set at build time.
 *
 * - Direct APK / web build (default): offline preview autostart stays on and
 *   the manual-payment subscription screen (InstaPay / Vodafone Cash / bank)
 *   is shown as before.
 * - Google Play build (VITE_FORMA_PLAY_BUILD=true, set by the AAB workflow):
 *   no preview autostart (real sign-in gate, incl. account deletion), and the
 *   subscription screen is consumption-only — current plan status only, no
 *   prices, payment details, or purchase calls to action, per Google Play's
 *   payments policy. Plans activated by the admin still work in this build.
 */
export const IS_PLAY_BUILD = import.meta.env.VITE_FORMA_PLAY_BUILD === 'true';

/**
 * Backend origin for the AI coach API. Defaults to the live Vercel
 * deployment so the Capacitor APK (served from https://localhost) and any
 * static web copy reach the backend; on the Vercel domain itself the
 * absolute URL is same-origin in effect. VITE_FORMA_API_BASE_URL overrides
 * when set at build time — set it to an empty string for same-origin
 * relative calls (e.g. local dev against a local server).
 * Note: forma-server.vercel.app belongs to someone else; ours is -five.
 */
const DEFAULT_API_BASE_URL = 'https://forma-server-five.vercel.app';

export const API_BASE_URL = (
  (import.meta.env.VITE_FORMA_API_BASE_URL as string | undefined) ??
  DEFAULT_API_BASE_URL
).replace(/\/+$/, '');

/** Prefix same-origin /api paths with the configured backend origin, if any. */
export function resolveApiUrl(url: string): string {
  if (!API_BASE_URL || !url.startsWith('/api/')) return url;
  return `${API_BASE_URL}${url}`;
}
