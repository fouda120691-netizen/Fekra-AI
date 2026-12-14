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
 * Optional backend origin for the AI coach API (e.g. the Cloud Run URL).
 * Empty = same-origin relative calls, as on the web deployment.
 */
export const API_BASE_URL = (
  (import.meta.env.VITE_FORMA_API_BASE_URL as string | undefined) || ''
).replace(/\/+$/, '');

/** Prefix same-origin /api paths with the configured backend origin, if any. */
export function resolveApiUrl(url: string): string {
  if (!API_BASE_URL || !url.startsWith('/api/')) return url;
  return `${API_BASE_URL}${url}`;
}
