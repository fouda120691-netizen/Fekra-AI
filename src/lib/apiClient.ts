/**
 * Resilient & Authenticated API Client Helper
 * - Automatically attaches Firebase Auth ID token (Bearer) when signed in.
 * - Prevents "SyntaxError: Unexpected token '<', "<!doctype "... is not valid JSON"
 *   by validating Content-Type and gracefully handling HTML fallbacks, network drops,
 *   and malformed responses.
 */

import { auth } from './firebase';
import { resolveApiUrl } from './distribution';

export interface SafeFetchResult<T> {
  ok: boolean;
  data: T;
  error?: string;
  source?: string;
  status?: number;
}

async function getOptionalAuthHeader(): Promise<Record<string, string>> {
  try {
    const currentUser = auth.currentUser;
    if (!currentUser) return {};
    const tokenPromise = currentUser.getIdToken();
    const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500));
    const token = await Promise.race([tokenPromise, timeoutPromise]);
    if (token && typeof token === 'string') {
      return { Authorization: `Bearer ${token}` };
    }
  } catch {
    // Non-fatal: continue gracefully if token refresh fails offline
  }
  return {};
}

export async function safeFetchJson<T = any>(
  url: string,
  options?: RequestInit,
  fallbackData?: T
): Promise<SafeFetchResult<T>> {
  try {
    const authHeader = await getOptionalAuthHeader();
    const mergedHeaders = new Headers(options?.headers || {});
    if (authHeader.Authorization && !mergedHeaders.has('Authorization')) {
      mergedHeaders.set('Authorization', authHeader.Authorization);
    }

    const res = await fetch(resolveApiUrl(url), {
      ...options,
      headers: mergedHeaders,
    });
    const contentType = res.headers.get('content-type') || '';

    // Check if the response is actually JSON
    if (!contentType.includes('application/json')) {
      const textPreview = await res.text().catch(() => '');
      console.warn(
        `[safeFetchJson] Warning: Expected application/json from ${url} but got '${contentType}'. Body preview:`,
        textPreview.slice(0, 100)
      );

      return {
        ok: false,
        status: res.status,
        data: fallbackData as T,
        error: `استجابة الخادم غير متوافقة (${res.status}). جاري استخدام البيانات المحلية.`,
      };
    }

    // Parse JSON safely
    try {
      const json = await res.json();
      return {
        ok: res.ok && json?.success !== false,
        status: res.status,
        data: json ?? fallbackData,
        error: res.ok ? undefined : (json?.error || `HTTP ${res.status}`),
        source: json?.source,
      };
    } catch (parseError: any) {
      console.warn(`[safeFetchJson] JSON parse exception on ${url}:`, parseError.message);
      return {
        ok: false,
        status: res.status,
        data: fallbackData as T,
        error: 'تعذر قراءة استجابة الخادم كـ JSON.',
      };
    }
  } catch (networkError: any) {
    console.warn(`[safeFetchJson] Network connection failure on ${url}:`, networkError.message);
    return {
      ok: false,
      data: fallbackData as T,
      error: networkError?.message || 'تعذر الاتصال بالخادم.',
    };
  }
}
