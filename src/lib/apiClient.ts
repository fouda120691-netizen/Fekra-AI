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

export interface StreamChatResult {
  reply: string;
  domain?: string;
  topic?: string;
  source?: string;
}

/**
 * POST a chat message and consume the SSE stream, invoking onChunk with
 * the accumulated text as it arrives (perceived speed). Resolves with the
 * final reply, or null if streaming failed before any text arrived so the
 * caller can fall back to the plain JSON request.
 */
export async function streamChat(
  url: string,
  payload: Record<string, any>,
  onChunk: (accumulated: string) => void,
  signal?: AbortSignal
): Promise<StreamChatResult | null> {
  try {
    const authHeader = await getOptionalAuthHeader();
    const res = await fetch(resolveApiUrl(url), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeader },
      body: JSON.stringify({ ...payload, stream: true }),
      signal,
    });
    if (!res.ok || !res.body) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('text/event-stream')) {
      // Server answered plain JSON (older backend): use it directly.
      const json = await res.json().catch(() => null);
      if (json?.reply) return { reply: json.reply, domain: json.domain, topic: json.topic, source: json.source };
      return null;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let accumulated = '';
    let final: StreamChatResult | null = null;

    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const events = buffer.split('\n\n');
      buffer = events.pop() || '';
      for (const event of events) {
        const line = event.split('\n').find((l) => l.startsWith('data:'));
        if (!line) continue;
        try {
          const data = JSON.parse(line.slice(5).trim());
          if (data.type === 'chunk' && typeof data.text === 'string') {
            accumulated += data.text;
            onChunk(accumulated);
          } else if (data.type === 'done') {
            final = {
              reply: data.reply || accumulated,
              domain: data.domain,
              topic: data.topic,
              source: data.source,
            };
            if (final.reply && final.reply !== accumulated) onChunk(final.reply);
          }
        } catch {
          // Ignore malformed SSE event; keep reading.
        }
      }
    }
    if (final?.reply) return final;
    if (accumulated.trim()) return { reply: accumulated };
    return null;
  } catch {
    return null;
  }
}
