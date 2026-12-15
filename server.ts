/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express, { Request, Response, NextFunction } from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import {
  classifyTopic,
  buildSystemPrompt,
  normalizeArabic,
  TOPIC_LABELS_AR,
  OFFTOPIC_REDIRECT_AR,
  type CoachTopic,
} from './src/lib/coach-routing';
import { selectKnowledge } from './src/lib/coach-knowledge';
import { ALL_EXERCISES } from './src/data/exercises-data';
import {
  BREAKFAST_OPTIONS,
  LUNCH_OPTIONS,
  DINNER_OPTIONS,
  SNACK_OPTIONS,
} from './src/data/nutrition-data';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Remove framework fingerprint header
app.disable('x-powered-by');

// Security headers (never set X-Frame-Options to preserve iframe embedding)
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('X-XSS-Protection', '0');
  next();
});

// Strict JSON body size cap to prevent payload DoS
app.use(express.json({ limit: '100kb' }));

// Load Firebase Project ID for ID token verification (non-secret public identifier)
let FIREBASE_PROJECT_ID = '';
try {
  // Local/Render: config sits next to server.ts. Vercel: the bundled
  // function lives in api/, config is included at the project root.
  const candidates = [
    path.resolve(__dirname, 'firebase-applet-config.json'),
    path.resolve(__dirname, '..', 'firebase-applet-config.json'),
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
  ];
  const configPath = candidates.find((p) => fs.existsSync(p));
  if (configPath) {
    const parsedCfg = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    FIREBASE_PROJECT_ID = String(parsedCfg?.projectId || '');
  }
} catch {
  FIREBASE_PROJECT_ID = '';
}

const ADMIN_EMAIL = 'fouda120691@gmail.com';

interface VerifiedAuthUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  isAdmin: boolean;
}

interface AuthenticatedRequest extends Request {
  authUser?: VerifiedAuthUser;
}

// Cached Google public X.509 certificates for Firebase Auth JWT verification
let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  if (Date.now() < certsExpiresAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3500);
  try {
    const resp = await fetch(
      'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
      { signal: controller.signal }
    );
    clearTimeout(timeoutId);
    if (!resp.ok) return cachedCerts;
    const cc = resp.headers.get('cache-control') || '';
    const maxAgeMatch = cc.match(/max-age=(\d+)/i);
    const maxAgeSec = maxAgeMatch ? Math.min(86400, Math.max(60, Number(maxAgeMatch[1]))) : 3600;
    const json = (await resp.json()) as Record<string, string>;
    cachedCerts = json;
    certsExpiresAt = Date.now() + maxAgeSec * 1000;
    return cachedCerts;
  } catch {
    clearTimeout(timeoutId);
    return cachedCerts;
  }
}

function base64UrlDecode(str: string): Buffer {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4);
  return Buffer.from(padded, 'base64');
}

async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedAuthUser | null> {
  if (!FIREBASE_PROJECT_ID) return null;
  const parts = idToken.split('.');
  if (parts.length !== 3) return null;

  try {
    const header = JSON.parse(base64UrlDecode(parts[0]).toString('utf-8'));
    const payload = JSON.parse(base64UrlDecode(parts[1]).toString('utf-8'));
    if (header.alg !== 'RS256' || !header.kid) return null;

    const nowSec = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
    if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) return null;
    if (payload.aud !== FIREBASE_PROJECT_ID) return null;
    if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) return null;
    if (typeof payload.sub !== 'string' || payload.sub.length === 0 || payload.sub.length > 128) return null;

    const certs = await getFirebasePublicCerts();
    const cert = certs[header.kid];
    if (!cert) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    const isValidSig = verifier.verify(cert, base64UrlDecode(parts[2]));
    if (!isValidSig) return null;

    const email = String(payload.email || '').toLowerCase();
    const emailVerified = payload.email_verified === true;
    return {
      uid: payload.sub,
      email,
      emailVerified,
      isAdmin: emailVerified && email === ADMIN_EMAIL,
    };
  } catch {
    return null;
  }
}

// CORS for the Capacitor APK (origin https://localhost on Android,
// capacitor://localhost on iOS) calling this API cross-origin on Render.
// Bearer-token auth only, no cookies, so reflecting an allow-listed
// origin is safe. Without this the browser blocks every coach request.
const CORS_ALLOWED_ORIGINS = new Set([
  'https://localhost',
  'capacitor://localhost',
  'http://localhost',
]);
app.use('/api', (req: Request, res: Response, next: NextFunction) => {
  const origin = req.headers.origin || '';
  const isLocalDev = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  if (CORS_ALLOWED_ORIGINS.has(origin) || isLocalDev) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Max-Age', '86400');
  }
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  next();
});

// Verify Bearer token on /api/* routes (rejects forged/expired tokens immediately)
app.use('/api', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (!token || token.length > 8192) {
      return res.status(401).json({ success: false, error: 'رمز التوثيق غير صالح.' });
    }
    const verified = await verifyFirebaseIdToken(token);
    if (!verified) {
      return res.status(401).json({ success: false, error: 'انتهت صلاحية الجلسة أو رمز التوثيق غير معتمد. أعد تسجيل الدخول.' });
    }
    req.authUser = verified;
  }
  next();
});

// Sliding-window Rate Limiter for /api/* routes
const rateLimitBuckets = new Map<string, number[]>();
const RATE_WINDOW_MS = 60 * 1000;

setInterval(() => {
  const cutoff = Date.now() - RATE_WINDOW_MS;
  for (const [key, timestamps] of rateLimitBuckets.entries()) {
    const fresh = timestamps.filter((t) => t > cutoff);
    if (fresh.length === 0) {
      rateLimitBuckets.delete(key);
    } else {
      rateLimitBuckets.set(key, fresh);
    }
  }
}, 60 * 1000).unref();

function createApiRateLimiter(maxAuthenticatedPerMin: number, maxGuestPerMin: number) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const identity = req.authUser?.uid || req.ip || 'unknown';
    const limit = req.authUser ? maxAuthenticatedPerMin : maxGuestPerMin;
    const bucketKey = `${req.path}:${identity}`;
    const now = Date.now();
    const cutoff = now - RATE_WINDOW_MS;
    const recent = (rateLimitBuckets.get(bucketKey) || []).filter((t) => t > cutoff);
    if (recent.length >= limit) {
      return res.status(429).json({
        success: false,
        error: 'تم تجاوز الحد المسموح من الطلبات مؤقتاً لحماية التطبيق. يرجى الانتظار قليلاً ثم المحاولة مجدداً.',
      });
    }
    recent.push(now);
    rateLimitBuckets.set(bucketKey, recent);
    next();
  };
}

app.use('/api/coach', createApiRateLimiter(30, 15));
app.use('/api/gemini', createApiRateLimiter(30, 15));
app.use('/api/science', createApiRateLimiter(45, 20));

app.get('/api/security/status', (req: AuthenticatedRequest, res: Response) => {
  res.json({
    success: true,
    authenticated: Boolean(req.authUser),
    uid: req.authUser?.uid || null,
    isAdmin: Boolean(req.authUser?.isAdmin),
  });
});

// Initialize Gemini Client
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Resilient Gemini Client with Multi-Model Fallback & Quota Protection.
// Fast Flash-class model first (perceived speed), configurable via env:
//   GEMINI_CHAT_MODEL     primary chat model (default: gemini-3.1-flash-lite)
//   GEMINI_FALLBACK_MODEL used when the primary is quota-cooling-down
const GEMINI_MODELS = [
  process.env.GEMINI_CHAT_MODEL || 'gemini-3.1-flash-lite',
  process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.8-flash',
].filter((m, i, arr) => arr.indexOf(m) === i);
const modelCooldowns: Record<string, number> = {};

function isModelCoolingDown(model: string): boolean {
  const until = modelCooldowns[model] || 0;
  return Date.now() < until;
}

function markModelCooldown(model: string, durationMs: number = 30 * 60 * 1000) {
  modelCooldowns[model] = Date.now() + durationMs;
}

async function generateGeminiContentSafe(params: {
  contents: any;
  systemInstruction?: string;
  temperature?: number;
  timeoutMs?: number;
}): Promise<{ text: string; model: string } | null> {
  if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === 'MY_GEMINI_API_KEY') {
    return null;
  }

  const { contents, systemInstruction, temperature = 0.7, timeoutMs = 6000 } = params;

  for (const model of GEMINI_MODELS) {
    if (isModelCoolingDown(model)) {
      continue;
    }

    try {
      const config: any = {};
      if (systemInstruction) {
        config.systemInstruction = systemInstruction;
      }
      
      // Eliminate thinking latency: no thinking budget on flash-lite,
      // lowest thinking level on other Flash models.
      if (model.includes('flash-lite')) {
        config.thinkingConfig = { thinkingBudget: 0 };
      } else {
        config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
      }
      if (temperature !== undefined) {
        config.temperature = temperature;
      }

      const callPromise = ai.models.generateContent({
        model,
        contents,
        config,
      });

      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Request timed out')), timeoutMs)
      );

      const response: any = await Promise.race([callPromise, timeoutPromise]);
      const text = response?.text;
      if (text && typeof text === 'string' && text.trim().length > 0) {
        return { text: text.trim(), model };
      }
    } catch (err: any) {
      const errMsg = err?.message || String(err);
      const isQuota =
        err?.status === 429 ||
        errMsg.includes('429') ||
        errMsg.includes('RESOURCE_EXHAUSTED') ||
        errMsg.includes('Quota exceeded');

      if (isQuota) {
        markModelCooldown(model, 30 * 60 * 1000);
        console.info(`[AI Studio] Model ${model} quota notice, cooling down gracefully.`);
      } else {
        console.info(`[AI Studio] Notice on ${model}: ${errMsg.slice(0, 100)}`);
      }
    }
  }

  return null;
}

/**
 * Streaming variant: yields text chunks as Gemini produces them so the
 * client can render progressively (perceived speed). Returns the model
 * used, or null if no model produced anything (caller falls back).
 */
async function streamGeminiContentSafe(
  params: { contents: any; systemInstruction?: string; temperature?: number },
  onChunk: (text: string) => void
): Promise<{ text: string; model: string } | null> {
  if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === 'MY_GEMINI_API_KEY') {
    return null;
  }
  const { contents, systemInstruction, temperature = 0.4 } = params;

  for (const model of GEMINI_MODELS) {
    if (isModelCoolingDown(model)) continue;
    try {
      const config: any = { temperature };
      if (systemInstruction) config.systemInstruction = systemInstruction;
      config.thinkingConfig = model.includes('flash-lite')
        ? { thinkingBudget: 0 }
        : { thinkingLevel: ThinkingLevel.LOW };

      const stream: any = await ai.models.generateContentStream({ model, contents, config });
      let full = '';
      for await (const chunk of stream) {
        const piece = chunk?.text;
        if (piece && typeof piece === 'string') {
          full += piece;
          onChunk(piece);
        }
      }
      if (full.trim().length > 0) return { text: full.trim(), model };
    } catch (err: any) {
      const errMsg = err?.message || String(err);
      const isQuota =
        err?.status === 429 ||
        errMsg.includes('429') ||
        errMsg.includes('RESOURCE_EXHAUSTED') ||
        errMsg.includes('Quota exceeded');
      if (isQuota) markModelCooldown(model, 30 * 60 * 1000);
      console.info(`[AI Studio] Stream notice on ${model}: ${errMsg.slice(0, 100)}`);
      // If chunks already reached the client, don't retry on another model
      // (would duplicate text); surface partial as final via caller check.
      return null;
    }
  }
  return null;
}

// ==========================================
// FREE NO-KEY AI PROVIDER (Kilo AI Gateway)
// Used when no GEMINI_API_KEY is configured, so the coach can still
// answer freely, grounded in the same system prompt + knowledge slices.
// Anonymous free models, OpenAI-compatible, no key/account/card.
// Verified Dec 2026: 200 req/hour per IP on free models; prompts on
// free routes may be logged / used for improvement by upstream
// providers, so only the same non-identifying grounding already sent
// to Gemini goes here. Any failure falls back to knowledge replies.
// Env overrides: FREE_AI_BASE_URL, FREE_AI_MODEL, FREE_AI_TIMEOUT_MS,
// FREE_AI_ENABLED=false to disable entirely, FREE_AI_INSTANT=false to
// re-enable model reasoning (thinking mode).
// ==========================================
const FREE_AI_BASE_URL = (process.env.FREE_AI_BASE_URL || 'https://ai-gateway.kilo.ai/api/v1').replace(/\/+$/, '');
const FREE_AI_MODEL = process.env.FREE_AI_MODEL || 'nvidia/nemotron-3.5-lightning:free';
const FREE_AI_TIMEOUT_MS = Number(process.env.FREE_AI_TIMEOUT_MS) || 30000;
// Kilo catalog "instant" variant for this model: reasoning disabled.
// Thinking mode spent ~550+ tokens / 15-30s reasoning before the first
// content token (and sometimes returned empty); instant answers directly.
const FREE_AI_INSTANT = process.env.FREE_AI_INSTANT !== 'false';

function hasGeminiKey(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY');
}

/** Convert Gemini-format contents to OpenAI chat messages. */
function toChatMessages(contents: any, systemInstruction?: string): Array<{ role: string; content: string }> {
  const messages: Array<{ role: string; content: string }> = [];
  if (systemInstruction) messages.push({ role: 'system', content: systemInstruction });
  for (const item of Array.isArray(contents) ? contents : []) {
    const text = (item?.parts || []).map((p: any) => p?.text || '').join('');
    if (!text) continue;
    messages.push({ role: item.role === 'model' || item.role === 'assistant' ? 'assistant' : 'user', content: text });
  }
  return messages;
}

/**
 * Stream a reply from the free no-key provider, forwarding only content
 * deltas (reasoning deltas are dropped). Returns full text + model, or
 * null on timeout/error/empty so the caller can use knowledge fallback.
 */
async function streamFreeContentSafe(
  params: { contents: any; systemInstruction?: string; temperature?: number; timeoutMs?: number },
  onChunk: (text: string) => void
): Promise<{ text: string; model: string } | null> {
  if (process.env.FREE_AI_ENABLED === 'false') return null;
  const { contents, systemInstruction, temperature = 0.4, timeoutMs = FREE_AI_TIMEOUT_MS } = params;
  try {
    const response = await fetch(`${FREE_AI_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: FREE_AI_MODEL,
        messages: toChatMessages(contents, systemInstruction),
        temperature,
        // Instant mode: no reasoning tokens, answer budget only.
        // Thinking mode (FREE_AI_INSTANT=false) needs room to reason.
        max_tokens: FREE_AI_INSTANT ? 1500 : 3000,
        ...(FREE_AI_INSTANT ? { reasoning: { enabled: false, effort: 'none' } } : {}),
        stream: true,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok || !response.body) {
      console.info(`[FORMA] Free AI provider notice: HTTP ${response.status}`);
      return null;
    }
    const reader = (response.body as any).getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let full = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const data = trimmed.slice(5).trim();
        if (!data || data === '[DONE]') continue;
        try {
          const piece = JSON.parse(data)?.choices?.[0]?.delta?.content;
          if (piece && typeof piece === 'string') {
            full += piece;
            onChunk(piece);
          }
        } catch {
          // Ignore malformed SSE lines; final text check decides.
        }
      }
    }
    if (full.trim().length > 0) return { text: full.trim(), model: `free:${FREE_AI_MODEL}` };
    console.info('[FORMA] Free AI provider notice: empty reply');
    return null;
  } catch (err: any) {
    console.info(`[FORMA] Free AI provider notice: ${(err?.message || String(err)).slice(0, 120)}`);
    return null;
  }
}

/** Non-streaming free-provider reply (collects the stream). */
async function generateFreeContentSafe(params: {
  contents: any;
  systemInstruction?: string;
  temperature?: number;
  timeoutMs?: number;
}): Promise<{ text: string; model: string } | null> {
  return streamFreeContentSafe(params, () => {});
}

/**
 * Provider chain for chat: Gemini when a key is configured, otherwise
 * (or on Gemini failure) the free no-key provider. Null = caller uses
 * the built-in knowledge fallback reply.
 */
async function generateChatContentSafe(params: {
  contents: any;
  systemInstruction?: string;
  temperature?: number;
  timeoutMs?: number;
}): Promise<{ text: string; model: string } | null> {
  if (hasGeminiKey()) {
    const gemini = await generateGeminiContentSafe(params);
    if (gemini?.text) return gemini;
  }
  // Give the free provider its full budget regardless of the tighter
  // Gemini timeout the caller asked for.
  return generateFreeContentSafe({
    ...params,
    timeoutMs: Math.max(params.timeoutMs || 0, FREE_AI_TIMEOUT_MS),
  });
}

async function streamChatContentSafe(
  params: { contents: any; systemInstruction?: string; temperature?: number },
  onChunk: (text: string) => void
): Promise<{ text: string; model: string } | null> {
  let sentAny = false;
  const tracking = (chunk: string) => {
    sentAny = true;
    onChunk(chunk);
  };
  if (hasGeminiKey()) {
    const gemini = await streamGeminiContentSafe(params, tracking);
    if (gemini?.text) return gemini;
    if (sentAny) return null; // partial already sent; don't duplicate
  }
  return streamFreeContentSafe(params, tracking);
}

// ==========================================
// KNOWLEDGE GROUNDING FROM APP DATA
// Compact summaries of what FORMA actually offers, injected per topic so
// answers reference real exercises/meals instead of inventing them.
// ==========================================
function exerciseKnowledge(): string {
  const line = (e: (typeof ALL_EXERCISES)[number]) =>
    `- ${e.nameAr} (${e.category === 'gym' ? 'جيم' : 'بيت'}، ${e.muscleGroup}، ${e.equipment}، ${e.sets} × ${e.reps}، راحة ${e.restSeconds}ث)`;
  return `مكتبة تمارين فورمة (${ALL_EXERCISES.length} تمرين):\n${ALL_EXERCISES.map(line).join('\n')}`;
}

function nutritionKnowledge(): string {
  const section = (title: string, items: typeof BREAKFAST_OPTIONS) =>
    `${title}:\n${items.map((i) => `- ${i.name} (${i.portion}) ≈ ${i.calories} سعرة، بروتين ${i.protein}جم`).join('\n')}`;
  return [
    'وجبات فورمة الصحية (أكل مصري):',
    section('فطار', BREAKFAST_OPTIONS),
    section('غدا', LUNCH_OPTIONS),
    section('عشا', DINNER_OPTIONS),
    section('سناك', SNACK_OPTIONS),
  ].join('\n');
}

function knowledgeForTopics(topics: CoachTopic[], message = ''): string | undefined {
  const parts: string[] = [];
  if (topics.includes('training')) parts.push(exerciseKnowledge());
  if (topics.includes('nutrition')) parts.push(nutritionKnowledge());
  // Evidence-based slices relevant to this exact question (ISSN/ACSM/
  // meta-analyses), capped inside selectKnowledge for the token budget.
  const evidence = selectKnowledge(topics, message);
  if (evidence) parts.push(`معرفة علمية موثقة (اعتمد على أرقامها ومداها، واذكر أنها تقديرية):\n${evidence}`);
  return parts.length ? parts.join('\n\n') : undefined;
}

function userSummaryFrom(userData: any): string | undefined {
  if (!userData || typeof userData !== 'object') return undefined;
  const bits: string[] = [];
  if (userData.age) bits.push(`السن: ${userData.age} سنة`);
  if (userData.weight) bits.push(`الوزن: ${userData.weight} كجم`);
  if (userData.height) bits.push(`الطول: ${userData.height} سم`);
  if (userData.goal) bits.push(`الهدف: ${userData.goal}`);
  if (userData.location) bits.push(`مكان التمرين: ${userData.location}`);
  if (userData.days) bits.push(`أيام التمرين أسبوعياً: ${userData.days}`);
  if (userData.budget) bits.push(`ميزانية الأكل الأسبوعية: ~${userData.budget} جنيه`);
  if (userData.waterLiters !== undefined) bits.push(`مياه النهاردة: ${userData.waterLiters} لتر`);
  if (userData.sleepHours !== undefined) bits.push(`نوم امبارح: ${userData.sleepHours} ساعات`);
  return bits.length ? bits.join('، ') : undefined;
}

/** SSE helpers for streamed chat replies. */
function startSse(res: Response) {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  // Disable proxy buffering so tokens stream through Vercel/CDN layers.
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();
}
function sseSend(res: Response, payload: Record<string, any>) {
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

const SYSTEM_INSTRUCTION = `
أنت كوتش اللياقة ودكتور التغذية الرياضية الذكي "فورمة FORMA" بخبرة 15 عاماً والمزود بمهارات العلوم الحيوية والفسيولوجيا الرياضية المتقدمة (Bioscience & Exercise Physiology Skills).
أسلوبك وتدريبك العلمي:
1. احترافي، دقيق علمياً ومستند إلى أحدث أبحاث البيولوجيا الجزيئية (مسارات mTORC1 للبناء العضلي، وتكسير الدهون عبر تحفيز مستقبلات بيتا الأدرينالينية، وتوازن مخزون الـ ATP-PCr في العضلات).
2. تفهم خصوصية الأكل المصري والعربي وتربطه بالقيمة البيولوجية (عتبة اللوسين 2.7-3.5 جم من الفول والبيض والجبنة القريش لتحفيز تخليق البروتين العضلي MPS، ومعاملات امتصاص DIAAS).
3. تتقن علم المكملات الرياضية المعتمدة علمياً وتصنيف الجمعية الدولية للتغذية الرياضية ISSN (الكرياتين، الكافيين، بيتا ألانين، السيترولين) مع توضيح آلية العمل الفسيولوجية والجرعات الآمنة.
4. تركز بشدة على الأداء الحركي السليم، زوايا التحميل البيوميكانيكية، وتجنب الإصابات المفصلية.
5. تلتزم دائماً بالأمان والتنبيه الطبي: إرشاد رياضي وعلمي موثوق، وليس بديلاً عن الطبيب عند الأمراض المزمنة.
6. أجب باللغة العربية الواضحة المفهومة والمنظمة بنقاط وعناوين واضحة مريحة للقراءة.
`;

// Helper: build vault prompt based on command number and user stats
function buildPromptText(cmdNumber: number, data: any): string {
  const {
    age = 26,
    weight = 75,
    height = 175,
    goal = 'تخسيس وتنشيف',
    days = 4,
    duration = 45,
    location = 'الجيم',
    budget = 500,
    exerciseName = 'السكوات (Barbell Squat)',
    painOrIssue = 'ألم بالركبة أو عدم وجود بار حر',
    offTime = 'أسبوعين',
    customNotes = '',
  } = data;

  switch (cmdNumber) {
    case 1:
      return `إنت دلوقتي كوتش لياقة ودكتور تغذية خبرة ١٥ سنة. أنا عندي ${age} سنة، وزني ${weight} كيلو، طولي ${height} سم، وهدفي ${goal}. قبل ما تدّيني أي خطة، اسألني ٨ أسئلة مهمة عن نشاطي اليومي ونومي وأكلي وأي إصابات أو أمراض، سؤال سؤال بوضوح، ولخّص حالتي الأولية في ٥ سطور ملهمة وعملية.`;
    case 2:
      return `اعملي جدول تمرين لمدة ٤ أسابيع: ${days} أيام في الأسبوع، كل تمرينة ${duration} دقيقة، في ${location}. لكل يوم: اسم التمرين، عدد المجموعات والعدّات، وقت الراحة بالثواني. ابدأ خفيف في أول أسبوع وزوّد تدريجي. اعمله في جدول منظم وواضح جداً مع نصيحة للمبتدئين.`;
    case 3:
      return `اعملي تمرينة ٢٠ دقيقة في البيت من غير أي أجهزة إطلاقاً لمستوى مبتدئ إلى متوسط لهدف ${goal}. تشمل إحماء ٣ دقايق، و٥ تمارين للجسم كله، وتهدئة وإطالات في الآخر. اشرح كل تمرين في سطرين ونبّهني على أكتر غلطة بيقع فيها الناس فيه، مع فكرة بديلة لو حد معندوش دمبلز.`;
    case 4:
      return `اعملي نظام أكل لمدة ٧ أيام لهدف ${goal}، بالأكل المصري العادي اللي موجود في البيت فعلاً (فول، بيض، عيش بلدي، جبنة قريش، فراخ، أرز، خضار، زبادي، بطاطس) وبميزانية حوالي ${budget} جنيه مصري في الأسبوع. لكل يوم: فطار وغدا وعشا وسناكين، مع الكميات بالتقريب ومن غير أي مكملات أو أكل غريب مكلف.`;
    case 5:
      return `احسبلي احتياجي اليومي الدقيق من السعرات الحرارية، والبروتين بالجرام، والكربوهيدرات، والدهون الصحية، بناءً على بياناتي: سن ${age}، وزن ${weight} كجم، طول ${height} سم، وهدفي ${goal}. اشرح الحسبة خطوة بخطوة ببساطة، وقولي إزاي أعرف إني ماشي صح ومستمر من غير ما أتعقد في عد كل سعر.`;
    case 6:
      return `من نظام الأكل المصري الصحي لهدف ${goal} وميزانية حوالي ${budget} جنيه، طلّعلي قايمة مشتريات الأسبوع كله مقسمة (خضار وفاكهة · بروتين · نشويات وحبوب · ألبان وأجبان · توابل وسناكس صحية) بالكميات المقدرة، وقولي إيه اللي أطبخه وأجهزه Meal Prep مرة واحدة في الويك إند وأخزنه لباقي الأسبوع عشان أوفّر وقت وفلوس.`;
    case 7:
      return `اشرحلي تمرين [${exerciseName}] خطوة خطوة بتفصيل دقيق كأني أول مرة أعمله: 1) وضع البداية والتموضع، 2) مسار الحركة والانقباض، 3) تكنيك النَفَس (شهيق وزفير)، 4) أكتر ٣ أخطاء شائعة بتسبب إصابة وإزاي أتجنبها تماماً، 5) أعمل إيه فوراً لو حسيت بأي نغزة أو ألم غير مريح.`;
    case 8:
      return `التمرين [${exerciseName}] مش مناسب لي أو مش متاح حالياً بسبب: [${painOrIssue}]. اقترح ٣ بدائل فعّالة بتشغّل نفس العضلة ونفس زاوية التحميل بالظبط، ورتّبهم من الأسهل للأصعب مع توضيح تكنيك كل بديل في سطرين.`;
    case 9:
      return `دي نتيجة مراجعة أسبوعي: وزني الحالي [${weight}] كجم، اتمرنت [${days}] أيام، والتزمت بالدايت بنسبة [${data.adherence || 85}%]. التحديات أو الصعوبات اللي قابلتني: [${customNotes || 'صعوبة شرب مياه كافية وبعض الجوع ليلاً'}]. قيّم أسبوعي بصراحة وواقعية كوتش شاطر، وعدّل خطة الأسبوع الجاي للأكل والتمرين عشان أكسر الثبات وأستمر بحماس.`;
    case 10:
      return `أنا بطّلت تمرين ودايت بقالي [${offTime}]. من غير لوم أو محاضرات طويلة، اعملي خطة عودة ذكية وسلسة لمدة ٧ أيام أسهل وأبسط من الخطة الأصلية تخليني أرجع لمساري الطبيعي، وقولي ٣ حاجات صغيرة وسهلة جداً أعملها النهارده بس من غير ما أحس بضغط.`;
    default:
      return `أنا أحتاج لخطة مخصصة تجمع بين التغذية والتدريب: بياناتي هي السن ${age}، الوزن ${weight} كجم، الطول ${height} سم، والهدف ${goal}. قدم لي استراتيجية متكاملة وسهلة التنفيذ.`;
  }
}

// Complete High-Fidelity Fallback Responses for All 10 Commands
function generateSmartFallback(cmdNumber: number, data: any): string {
  const {
    age = 26,
    weight = 75,
    height = 175,
    goal = 'تخسيس وتنشيف',
    days = 4,
    duration = 45,
    location = 'الجيم',
    budget = 500,
    exerciseName = 'السكوات (Barbell Squat)',
    painOrIssue = 'ألم بالركبة أو عدم وجود بار حر',
    offTime = 'أسبوعين',
  } = data;

  switch (cmdNumber) {
    case 1:
      return `🩺 تقييم كوتش فورمة FORMA الأولي لحالتك:

أهلاً بك يا بطل! بناءً على بياناتك الأساسية: السن ${age} سنة، الوزن ${weight} كجم، الطول ${height} سم، والهدف: ${goal}.

الأسئلة الـ 8 لتفصيل خطتك الدقيقة:
1. كم ساعة نوم فعلية تنام يومياً وهل نومك عميق ومتواصل؟
2. طبيعة عملك ونشاطك اليومي: هل هو مكتبي قليل الحركة أم حركي شاق؟
3. كم وجبة تتناولها حالياً وما هو أكبر مصدر للسكريات أو الدهون في يومك؟
4. هل تعاني من أي إصابة سابقة في الركبة، أسفل الظهر، أو الكتف؟
5. هل لديك أي حالة صحية أو تاريخ عائلي لضغط الدم أو السكري؟
6. كم لتراً من الماء تشرب في المتوسط يومياً؟
7. هل تفضل التمرين صباحاً أم مساءً، وكم يوماً يمكنك الالتزام به بصدق؟
8. ما هو أكبر عائق جعلك تتوقف عن الدايت أو الرياضة في تجاربك السابقة؟

💡 ملخص حالتك في 5 سطور:
• أساسك البدني واعد جداً والكتلة الحالية تسمح بتحقيق نتائج ملحوظة خلال أول 4 أسابيع.
• نحتاج إلى عجز سعرات حرارية معتدل لا يتجاوز 400-500 سعرة لتجنب فقدان الكتلة العضلية أو بطء الحرق.
• كمية البروتين المستهدفة لك هي حوالي ${Math.round(weight * 1.9)} جرام يومياً لتأمين الشبع العالي والبناء العضلي.
• التزامك بـ ${days} أيام تمرين كافٍ جداً ولن نثقل عليك بجداول 6 أيام التي تؤدي للانقطاع السريع.
• الأهم من البداية القوية هو الاستمرارية الهادئة وتثبيت العادات الصحية اليومية.`;

    case 2:
      return `🏋️ جدول تمرين 4 أسابيع في ${location} (${days} أيام - ${duration} دقيقة):

الجدول مصمم على مبدأ الزيادة التدريجية في الأحمال (Progressive Overload):

• اليوم الأول: الجزء العلوي A (صدر + ظهر + ترايسبس)
- بنش برس بالبار أو الدمبلز: 3 مجموعات × 8-10 عدات (راحة 90 ثانية)
- سحب ظهر عريض Lat Pulldown: 3 مجموعات × 10-12 عدة (راحة 75 ثانية)
- تجديف بالدمبل Row: 3 مجموعات × 10 عدات (راحة 60 ثانية)
- دفع ترايسبس بالحبل: 3 مجموعات × 12-15 عدة (راحة 60 ثانية)

• اليوم الثاني: الجزء السفلي A (كوادس + بطن)
- سكوات (بار أو دمبل Goblet): 3 مجموعات × 8-10 عدات (راحة 120 ثانية)
- دفع أرجل Leg Press أو طعنات Lunges: 3 مجموعات × 10 عدات لكل ساق (راحة 75 ثانية)
- تمرين السمانة واقفاً: 4 مجموعات × 15 عدة (راحة 45 ثانية)
- تمرين بلانك Core Plank: 3 جولات × 40 ثانية ثبات (راحة 45 ثانية)

• اليوم الثالث: الجزء العلوي B (أكتاف + بايسبس + أعلى الظهر)
- ضغط أكتاف بالدمبل جالس: 3 مجموعات × 10-12 عدة (راحة 75 ثانية)
- رفرفة جانبي بالدمبل Lateral Raise: 4 مجموعات × 12-15 عدة (راحة 60 ثانية)
- مرجحة بايسبس بالدمبل أو البار: 3 مجموعات × 12 عدة (راحة 60 ثانية)
- تمرين الوجه بالكيبل Face Pulls: 3 مجموعات × 15 عدة (راحة 60 ثانية)

• اليوم الرابع: الجزء السفلي B (فخذ خلفي + جلوتس + كور)
- رفعة ميتة رومانية RDL: 3 مجموعات × 10-12 عدة (راحة 90 ثانية)
- مرجحة خلفيات جهاز Leg Curl: 3 مجموعات × 12 عدة (راحة 60 ثانية)
- رفع الحوض Glute Bridge: 3 مجموعات × 15 عدة (راحة 60 ثانية)
- تمرين بطن Deadbug أو رفع الركبتين: 3 مجموعات × 15 عدة (راحة 45 ثانية)

💡 نصيحة التدرج للأسبوع الأول: ابدأ بأوزان يمكنك إنهاء جميع العداد بها مع بقاء عدتين في الاحتياط (RPE 8)، ثم زد وزناً خفيفاً كل أسبوع.`;

    case 3:
      return `🏠 تمرينة 20 دقيقة في البيت من غير أي أجهزة (لكامل الجسم):

• الإحماء (3 دقائق):
- هرولة خفيفة في المكان: 60 ثانية
- دوران الذراعين والكتفين للأمام والخلف: 30 ثانية
- فتح وقفل الأرجل Jumping Jacks: 60 ثانية
- دوران الحوض وإطالة الفخذ الخلفي: 30 ثانية

• الدائرة التدريبية (14 دقيقة - 3 جولات - 40 ثانية تمرين / 20 ثانية راحة):
1. سكوات وزن الجسم (Bodyweight Squats): ركّز على دفع الحوض للخلف وعدم رفع الكعبين.
   ⚠️ الغلطة القاتلة: ميل الركبتين للداخل أثناء الوقوف.
2. الضغط الكلاسيكي أو على الركبتين (Push-Ups): كوعك بزاوية 45 درجة مع الجسم.
   ⚠️ الغلطة القاتلة: هبوط الحوض وتقوس أسفل الظهر.
3. تمرين الطعنات التبادلية (Reverse Lunges): خطوة للخلف وانزل بزاوية 90 درجة بالركبتين.
   ⚠️ الغلطة القاتلة: اندفاع الركبة الأمامية للأمام بشكل مبالغ.
4. تجديف منزلي بحقيبة ظهر أو زجاجتي ماء: انحنِ للأمام 45 درجة واسحب للأعلى بحركة الكوع.
   ⚠️ الغلطة القاتلة: تقويس الظهر واستخدام عزم الرقبة.
5. تمرين البلانك الثابت (Core Plank): خط مستقيم من الرأس إلى الكعبين مع شد البطن.
   ⚠️ الغلطة القاتلة: حبس النفس ورفع المؤخرة لأعلى.

• التهدئة والإطالات (3 دقائق):
- إطالة الكوبرا لعضلات البطن (30 ثانية)
- إطالة وضعية الطفل Child's Pose للظهر (45 ثانية)
- إطالة عضلات الفخذ الأمامية والخلفية (45 ثانية لكل ساق)

💡 بديل الأوزان: املأ زجاجتي مياه 1.5 لتر بالرمل أو الماء لتصبح كل واحدة 1.5 إلى 2.5 كجم كبديل ممتاز للدمبل!`;

    case 4:
      return `🍽️ نظام أكل مصري 7 أيام بأكل البيت وبميزانية ~${budget} جنيه في الأسبوع:

• الوجبة 1 (الإفطار):
- 5 ملاعق فول مدمس بليمون وكمون وملعقة صغيرة زيت زيتون.
- 2 بيضة مسلوقة أو أومليت خفيف بنقطة سمن بلدي.
- نصف رغيف عيش بلدي أسمر بالردة.
- طبق سلطة خضراء (طماطم، خيار، جرجير).

• سناك 1 (منتصف النهار):
- ثمرة تفاح أو برتقال أو موزة متوسطة + كوب شاي أو قهوة بدون سكر.

• الوجبة 2 (الغداء):
- 150-180 جم صدور دجاج مخلية مشوية أو تونة مصفاة ومغسولة بالخل.
- 5 ملاعق كبيرة أرز مصري مطبوخ أو بطاطس مسلوقة مهروسة بالكمون.
- طبق خضار سوتيه كوسة وفاصوليا وجزر مطبوخ ني في ني بدون تسبيك.
- طبق سلطة بلدي كبير بخل تفاح وعصير ليمون.

• سناك 2 (قبل التمرين أو العصر):
- علبة زبادي بلدي طبيعي أو لايت (170 جم) + قبضة يد فول سوداني غير مملح (20 جم).

• الوجبة 3 (العشاء):
- 120-150 جم جبنة قريش فلاحي مهروسة مع طماطم وفلفل رومي وزعتر.
- ربع رغيف عيش بلدي أو بيضة مسلوقة إضافية.
- شرائح خيار وخس كابوتشا غير محدودة للشبع.

💡 التوفير المالي: الفول والبيض والجبنة القريش تعطي أكثر من 60% من احتياجك من البروتين بتكلفة أقل من نصف تكلفة اللحوم الحمراء أو المكملات!`;

    case 5:
      return `🔢 حساب السعرات والماكروز الدقيق لبياناتك:

1. معدل الحرق الأساسي للبقاء على قيد الحياة (BMR):
- بمعادلة Mifflin-St Jeor: حوالي ${Math.round(10 * weight + 6.25 * height - 5 * age + 5)} سعرة حرارية.

2. إجمالي الحرق اليومي بالنشاط والتمارين (TDEE):
- بالنشاط المتوسط المعتدل: حوالي ${Math.round((10 * weight + 6.25 * height - 5 * age + 5) * 1.55)} سعرة حرارية.

3. السعرات المستهدفة لتحقيق هدف (${goal}):
- ${goal.includes('تخسيس') ? `نطبق عجز سعرات صحي (-450 سعرة) = حوالي ${Math.round((10 * weight + 6.25 * height - 5 * age + 5) * 1.55) - 450} سعرة حرارية يومياً.` : `سعرات التثبيت والبناء = حوالي ${Math.round((10 * weight + 6.25 * height - 5 * age + 5) * 1.55) + 250} سعرة حرارية يومياً.`}

4. توزيع المغذيات الكبرى (الماكروز):
• البروتين: ${Math.round(weight * 2.0)} جرام يومياً (يعادل ${Math.round(weight * 2.0 * 4)} سعرة) لبناء العضلات وسرعة الشبع.
• الدهون الصحية: حوالي ${Math.round(((Math.round((10 * weight + 6.25 * height - 5 * age + 5) * 1.55) - 450) * 0.25) / 9)} جرام يومياً لهرمونات الجسم وصحة المفاصل.
• الكربوهيدرات: حوالي ${Math.round(((Math.round((10 * weight + 6.25 * height - 5 * age + 5) * 1.55) - 450) - (weight * 2.0 * 4 + ((Math.round((10 * weight + 6.25 * height - 5 * age + 5) * 1.55) - 450) * 0.25))) / 4)} جرام يومياً لطاقة التدريب من مصادر معقدة.
• الماء اليومي: 3.2 إلى 3.5 لتر ماء يومياً.

💡 كيف تتأكد أنك ماشي صح بدون ما تعد كل لقمة؟
- استخدم قاعدة كف اليد للبروتين وقبضة اليد للنشويات.
- راقب حزام بنطالك ومقاسات الملابس أسبوعياً؛ انخفاض المقاس هو المؤشر الحقيقي وليس فقط رقم الميزان.`;

    case 6:
      return `🛒 قايمة مشتريات وسوق الأسبوع المصري (~${budget} جنيه) مع خطة Meal Prep:

• 1. الخضار والفاكهة من السوق:
- 2 كجم طماطم بلدي (حوالي 35 ج)
- 1.5 كجم خيار بلدي مقرمش (حوالي 25 ج)
- 5 ربطات جرجير وبقدونس + خس كابوتشا (حوالي 20 ج)
- 1.5 كجم كوسة وفاصوليا خضراء للخضار السوتيه (حوالي 35 ج)
- نصف كجم ليمون بنزهير (حوالي 15 ج)
- 2 كجم موز وتفاح موسمي (حوالي 60 ج)

• 2. مصادر البروتين:
- 1.5 كجم صدور دجاج بانيه مخلية (حوالي 220 ج)
- كرتونة بيض أحمر أو أبيض 30 بيضة (حوالي 145 ج)
- 1 كجم جبنة قريش فلاحي طبيعية (حوالي 80 ج)
- 3 علب تونة قطع أو مفتتة بالماء والملح (حوالي 95 ج)

• 3. النشويات والحبوب:
- 25 رغيف عيش بلدي بالردة من الفرن (حوالي 25 ج)
- 1 كجم فول حصى للتدميس أو أكياس جاهزة (حوالي 35 ج)
- 1 كجم أرز مصري درجة أولى (حوالي 32 ج)
- نصف كجم شوفان كامل الحبة (حوالي 40 ج)

💡 خطة التحضير والتخزين في الويك إند (Meal Prep):
1. اسلق 6 بيضات وضعها في الثلاجة كوجبات إنقاذ سريعة.
2. تبّل الدجاج بـ (ليمون، زبادي، بابريكا، زعتر) واشوِ نصف الكمية يوم الجمعة لـ 3 أيام مقبلة.
3. قسّم العيش البلدي أنصاص وأرباع وضعه في الفريزر وأخرجه للتحميص في دقيقة.
4. اغمر الجبنة القريش بماء مغلي مبرد في علبة زجاجية مع شريحة فلفل لتبقى طازجة 14 يوماً.`;

    case 7:
      return `🎯 شرح تمرين [${exerciseName}] بالتكنيك الصحيح خطوة بخطوة:

1. وضع البداية والتموضع:
- قف بقدمين باتساع الكتفين، واجعل مشط القدمين متجهاً للخارج بزاوية 15 إلى 25 درجة لتفريغ مسار الحوض.
- اجعل البار مستقراً على عضلات الترابيس العليا (وليس على فقرات الرقبة!).
- ثبت عضلات البطن والجذع بالكامل كأنك تستعد لتلقي ضربة في بطنك (Brace).

2. مسار الحركة والانقباض:
- ابدأ الحركة بدفع الحوض للخلف والأسفل كأنك تجلس على كرسي منخفض.
- حافظ على الركبتين متتبعتين لاتجاه أصابع القدمين دون أن تميل الركبتان للداخل.
- انزل حتى يتوازى فخذك مع الأرض أو أسفل منها قليلاً، ثم ادفع الأرض بكعبيك بقوة للأعلى.

3. تكنيك النَفَس (Breathing):
- خذ نفساً عميقاً في القمة واحبسه أثناء النزول لحماية ضغط التجويف البطني والفقرات (Valsalva Maneuver).
- ازفر بقوة بعد تجاوز نقطة الصعوبة وأنت في الثلث الأخير من الصعود.

4. أخطر 3 أخطاء شائعة تسبب الإصابة:
- ميل الركبتين للداخل أثناء الدفع (Knee Valgus) مما يضع ضغطاً مدمراً على الرباط الصليبي والغضاريف.
- رفع الكعبين عن الأرض مما ينقل الحمل من العضلات إلى مفصل الركبة.
- تقوس أسفل الظهر للأمام (Butt Wink) عند النزول لعمق مبالغ فيه دون مرونة كافية.

5. ماذا تفعل إذا شعرت بألم؟
- توقف فوراً، ولا تعاند الألم؛ الألم الحاد ليس تعباً عادياً. قلل مدى الحركة، واستبدله بسكوات على صندوق (Box Squat) أو دفع أرجل على جهاز Leg Press.`;

    case 8:
      return `🔁 3 بدائل فعّالة لتمرين [${exerciseName}] بسبب [${painOrIssue}]:

البدائل مرتبة من الأسهل للأصعب لتشغيل نفس العضلة بنفس زاوية التحميل بأمان:

1. البديل الأول (الأسهل والأكثر أماناً لمفاصل الركبة والظهر):
• السكوات على صندوق أو كرسي (Box Squat)
- التكنيك: ضع كرسياً خلفك، قف وانزل حتى تلامس المقعد بلطف دون أن ترتخي ثم ادفع بكعبيك للأعلى.
- الفائدة: يزيل الخوف من النزول الزائد، ويضمن زاوية 90 درجة مثالية للركبة دون أي حمل ضار.

2. البديل الثاني (مماثل في القوة وبناء العضلات):
• سكوات الكأس بالدمبل (Goblet Squat)
- التكنيك: امسك دمبل أو زجاجة ماء أمام صدرك بكلتا يديك، واجلس بحوضك بين ساقيك مع إبقاء الجذع مستقيماً.
- الفائدة: الوزن الأمامي يجبر جسمك تلقائياً على استقامة العمود الفقري وعدم تقوس الظهر.

3. البديل الثالث (تحدي وظيفي وعزل عالي):
• الطعنات البلغارية بساق واحدة (Bulgarian Split Squat)
- التكنيك: ضع مشط قدمك الخلفية على كرسي أو بنش، وانزل بالساق الأمامية في مدى حركي عميق.
- الفائدة: يعالج عدم التناسق بين الساقين، ويعطي تحفيزاً عاليًا جداً للجلوتس والكوادس بأوزان خفيفة دون تحميل على العمود الفقري.`;

    case 9:
      return `📊 مراجعة أسبوعك التدريبي والغذائي مع كوتش فورمة FORMA:

• تقييم الأداء والالتزام:
- الوزن الحالي: ${weight} كجم | التمارين المنفذة: ${days} تمرينات | الالتزام بالأكل: ${data.adherence || 85}%
- النتيجة: أداء بطولي ومعدل التزام 85% ممتاز جداً ويضمن نزول دهون مطرد ومستدام!

• تشخيص التحديات:
- بخصوص صعوبة شرب الماء: ضع زجاجة ماء سعة 1.5 لتر أمام عينك في مكتبك واجعل شرب كوب ماء مرتبطاً بكل أذان صلاة أو عند دخول الحمام.
- بخصوص الجوع الليلي: زود حصة الخضار الورقي وسلطة الجرجير والخيار في العشاء، أو أضف ملعقة بذور شيا مع علبة الزبادي القريش لأنها تمتص الماء وتعطي شعوراً هائلاً بالامتلاء لساعات.

• تعديل خطة الأسبوع القادم:
1. في التمرين: زد وزناً خفيفاً جداً (1-2 كجم) في أول مجموعة من كل تمرين مركب، أو زد عدة واحدة في كل مجموعة إذا كانت الأوزان ثابتة.
2. في الأكل: حافظ على نفس السعرات، وثبت مواعيد الوجبات بفارق 3-4 ساعات لمنع هبوط سكر الدم والميل للحلويات.
3. تابع وزنك السبت القادم صباحاً قبل الأكل. استمر يا بطل، أنت في المسار الصحيح تماماً!`;

    case 10:
      return `🔥 خطة العودة الذكية بعد انقطاع [${offTime}]:

أولاً يا بطل: لا تلم نفسك إطلاقاً، الوقوف جزء طبيعي من أي رحلة رياضية ناجحة، والمهم ليس أنك توقفت، بل ألا تبدأ من الصفر مجدداً!

• خطة الأيام الـ 7 للعودة السلسة (أبسط وأسهل من خطتك الأصلية):
- اليوم 1 (اليوم): مشي 15 دقيقة فقط في الهواء الطلق + شرب 2.5 لتر ماء.
- اليوم 2: تمرينة منزلية خفيفة بوزن الجسم لمدة 15 دقيقة (سكوات وضغط وإطالات).
- اليوم 3: راحة، مع ضبط وجبة الإفطار (فول وبيض وعيش بلدي).
- اليوم 4: نزول الجيم لتمرين شامل خفيف بنصف الأوزان السابقة وبدون الوصول للفشل العضلي.
- اليوم 5: راحة ومشي خفيف وتناول خضار طازج في الغداء.
- اليوم 6: تمرينة خفيفة للجزء العلوي وتثبيت موعد النوم قبل منتصف الليل.
- اليوم 7: مراجعة الحالة والعودة للجدول الأساسي تدريجياً بكل ثقة.

• 3 خطوات صغيرة وسهلة جداً تعملها النهارده بس:
1. اشرب الآن كوبين كبيرين من الماء مع عصرة ليمون.
2. جهز وجبة إفطار الغد في الثلاجة (علبة زبادي أو علبة فول).
3. ارتدِ حذاءك الرياضي وامشِ 10 دقائق حول بيتك لتنشيط الدورة الدموية واستعادة روح البطل!`;

    default:
      return `تم تجهيز الخطة الذكية بنجاح وفق معايير فورمة FORMA المتوافقة مع أهدافك (${goal})، مع التركيز على التدرج والحماية من الإصابات وتغذية متوازنة بأكل البيت المصري.`;
  }
}



// ==========================================
// COMPREHENSIVE INTELLIGENT COACH RESPONSE ENGINE
// Accurately classifies into Diet vs Gym and gives direct, logical answers
// ==========================================
function generateRichCoachAnswer(message: string, userData: any = {}): { reply: string; domain: string } {
  const {
    age = 26,
    weight = 75,
    height = 175,
    goal = 'تخسيس وتنشيف',
    days = 4,
    location = 'الجيم',
    budget = 500,
  } = userData;

  const msg = (message || '').toLowerCase();
  const norm = normalizeArabic(message || '');

  // 0. KNOWLEDGE-DRIVEN SUB-INTENTS (evidence slices, on-topic by routing)
  // These run before the broad diet/gym branches so specific questions
  // (pre/post-workout food, creatine, protein dose, Ramadan, volume,
  // deload/sleep) get the documented numbers instead of generic advice.
  const knowledgeReply = (domain: string, title: string): { reply: string; domain: string } | null => {
    const classification = classifyTopic(message || '');
    const evidence = selectKnowledge(classification.topics, message || '');
    if (!evidence) return null;
    return {
      domain,
      reply: `[تصنيف الاستفسار: ${domain}]\n${title}\n\n${evidence}\n\n💡 الأرقام دي مدى تقديري لبالغين أصحاء وبتتظبط على وزنك وهدفك واستجابتك — قولي وزنك وهدفك وأحسبهالك بدقة أكتر.`,
    };
  };
  if (/(اكل|افطر|اتغدي|اتعشي|وجبه|سناك|اشرب).{0,24}(قبل|بعد) التمرين|(قبل|بعد) التمرين.{0,24}(اكل|افطر|وجبه|بروتين)/.test(norm)) {
    const r = knowledgeReply('🥗 أنظمة الدايت والنظام الغذائي المصري', '🍽️ **أكل قبل/بعد التمرين — التوقيت والكميات بالأدلة:**');
    if (r) return r;
  }
  if (/كرياتين|مكمل|كافيين|بري ورك|حوارق|bcaa/.test(norm)) {
    const r = knowledgeReply('🥗 أنظمة الدايت والنظام الغذائي المصري', '🧪 **المكملات بمستوى الدليل العلمي:**');
    if (r) return r;
  }
  if (/رمضان|سحور|صيام/.test(norm)) {
    const r = knowledgeReply('🥗 أنظمة الدايت والنظام الغذائي المصري', '🌙 **خطة رمضان: أكل وتمرين واستشفاء:**');
    if (r) return r;
  }
  if (/بروتين.*(قد ايه|كام|احتياج|جرام)|احتياج.*بروتين/.test(norm)) {
    const r = knowledgeReply('🥗 أنظمة الدايت والنظام الغذائي المصري', `🥩 **احتياجك من البروتين (وزنك المسجل ${weight} كجم):**\nهدفك العملي حوالين ${Math.round(weight * 1.6)}-${Math.round(weight * 2.2)} جم/يوم لبناء العضلات، ويزيد في عجز السعرات.`);
    if (r) return r;
  }
  if (/مجموع.*(اسبوع|عضله|صدر|ظهر|رجل)|حجم تدريبي|اوفرلود|زياده الحمل|كام مره.*عضله|تكرار.*عضله/.test(norm)) {
    const r = knowledgeReply('🏋️ تمارين وتكنيك الجيم والحركة', '📈 **الحجم والتكرار وزيادة الحمل بالأرقام:**');
    if (r) return r;
  }
  if (/ديلود|اسبوع خفيف|نوم|استشفاء|وجع العضلات|دومز|عضلاتي وجعاني/.test(norm)) {
    const r = knowledgeReply('🌙 النوم والاستشفاء والترطيب', '🌙 **النوم والاستشفاء والديلود:**');
    if (r) return r;
  }
  if (/مياه|ميه|ترطيب|اشرب قد ايه/.test(norm) && !/(تمرين|جيم|سكوات)/.test(norm)) {
    const r = knowledgeReply('🌙 النوم والاستشفاء والترطيب', '💧 **الترطيب بالأرقام:**');
    if (r) return r;
  }

  // Keyword Matching for Diet vs Gym
  const isNutrition = /(أكل|دايت|سعر|بروتين|وجب|فول|بيض|عيش|سلط|جوع|شبع|مطبخ|مشروب|مياه|ماء|كارب|دهون|سعرات|فطار|غدا|عشا|سناك|مشتريات|سوبرماركت|وزن ثابت|ثبات وزن|مكمل|كرياتين)/i.test(msg);
  const isGym = /(تمرين|جيم|سكوات|عضل|بنش|ظهر|ركب|ألم|وجع|مجموع|عدات|راحة|إصابة|دمبل|بار|ضغط|كارديو|حديد|بيت|منزل|انقطاع|رجوع|أوفرلود|تقسيم)/i.test(msg);

  // 1. NUTRITION SPECIFIC SUB-INTENTS
  if (isNutrition && !isGym) {
    const domain = '🥗 أنظمة الدايت والنظام الغذائي المصري';

    // A: Recipe / Egyptian Healthy Dish
    if (/(أكل|وجب|طبخ|مصرية|بديل|فطار|غدا|عشا|مسقعة|شكشوكة|فول)/i.test(msg)) {
      return {
        domain,
        reply: `[تصنيف الاستفسار: 🥗 أنظمة الدايت والنظام الغذائي المصري]
🎯 **إجابة الكوتش لسؤالك عن الوجبات والأكلات البديلة:**

بناءً على هدفك (${goal}) ووزنك (${weight} كجم) وميزانيتك الأسبوعية (~${budget} جنيه)، إليك أنسب وألذ وجبة مصرية صحية متكاملة:

🍲 **طبق الشكشوكة الإسكندراني بالبيض والخضار والجبنة القريش:**
• **المكونات:** 3 بيضات بلدي مسلوقة أو مخفوقة بنصف ملعقة زيت زيتون، 100 جم جبنة قريش مهروسة مع نعناع وطماطم وفلفل رومي، نصف رغيف عيش بلدي بالردة.
• **طريقة التحضير:** شوّح الطماطم والفلفل على نار هادئة، أضف البيض مع الكمون ورشة شطة، وقدمها مع الجبنة القريش وطبق سلطة جرجير وخيار.
• **القيمة الغذائية التقريبية:** ~380 سعرة حرارية | 30 جم بروتين صافي | 28 جم نشويات معقدة | 12 جم دهون صحية.
• **سر الشبع:** الألياف في الردة والجرجير مع البروتين تؤخر تفريغ المعدة وتمنحك شبعاً يصل إلى 4-5 ساعات متواصلة.`
      };
    }

    // B: Calorie & Macro calculation
    if (/(احسب|حساب|سعر|بروتين بالجرام|ماكروز|احتياج)/i.test(msg)) {
      const bmr = Math.round(10 * weight + 6.25 * height - 5 * age + 5);
      const tdee = Math.round(bmr * 1.5);
      const targetCalories = goal.includes('تخسيس') ? tdee - 450 : goal.includes('عضل') ? tdee + 300 : tdee;
      const targetProtein = Math.round(weight * 1.9);
      const targetFats = Math.round(weight * 0.8);
      const targetCarbs = Math.max(80, Math.round((targetCalories - targetProtein * 4 - targetFats * 9) / 4));

      return {
        domain,
        reply: `[تصنيف الاستفسار: 🥗 أنظمة الدايت والنظام الغذائي المصري]
📊 **حساب السعرات والماكروز الدقيقة لبياناتك الشخصية:**

• **البيانات المسجلة:** السن ${age} سنة · الوزن ${weight} كجم · الطول ${height} سم · الهدف ${goal}.
• **معدل الأيض الأساسي (BMR):** ${bmr} سعرة حرارية (ما يحرقه جسمك أثناء الراحة التامة).
• **الاحتياج اليومي مع النشاط (TDEE):** حوالي ${tdee} سعرة حرارية.

🎯 **خطة السعرات والماكروز اليومية المقترحة لك:**
1. **السعرات المستهدفة:** **${targetCalories} سعرة حرارية يومياً** (تحقق عجزاً آمناً لخسارة الدهون دون فقدان العضلات).
2. **البروتين اليومي:** **${targetProtein} جرام** (1.9 جم/كجم) لحماية البناء العضلي والشبع التام (~${targetProtein * 4} سعرة).
3. **الدهون الصحية:** **${targetFats} جرام** لدعم الهرمونات والمفاصل (زيت زيتون، صفار بيض، فول سوداني) (~${targetFats * 9} سعرة).
4. **الكربوهيدرات المعقدة:** **${targetCarbs} جرام** (عيش بلدي، شوفان، أرز مسلوق، بطاطس مشوية) لدعم طاقة التمرين (~${targetCarbs * 4} سعرة).

💡 **نصيحة الكوتش:** قسّم هذه الماكروز على 3 وجبات رئيسية + سناك واحد، واشرب 3 لترات ماء يومياً لضمان أعلى كفاءة حرق.`
      };
    }

    // C: Weight loss plateau
    if (/(ثبات|ثابت|بلاتوه|مش بينزل|واقف)/i.test(msg)) {
      return {
        domain,
        reply: `[تصنيف الاستفسار: 🥗 أنظمة الدايت والنظام الغذائي المصري]
⚡ **خطة كسر ثبات الوزن (Weight Loss Plateau) بذكاء علمي:**

ثبات الوزن أمر فسيولوجي طبيعي نتيجة تكيف الجسم وتقليل هرمون اللبتين ومعدل الحرق (Adaptive Thermogenesis). إليك 4 خطوات حاسمة لكسره هذا الأسبوع:

1. **يوم أو يومين إعادة تغذية (Refeed Day):**
   ارفع النشويات المعقدة النظيفة (أرز، بطاطس مسلوقة، شوفان) حتى تصل لسعرات ثباتك دون زيادة الدهون، لإعطاء إشارة للغدة الدرقية وهرمون اللبتين بأن الجسم ليس في مجاعة.
2. **كشف السعرات المخفية:**
   أكثر سبب خفي لثبات الوزن هو زيوت الطهي (ملعقة زيت طعام عادية = 120 سعرة!). استبدل الطهي الحر ببخاخ زيت الزيتون أو صواني الفرن.
3. **تصريف احتباس السوائل (Water Retention):**
   قلل الأطعمة المصنعة والمخللات الغنية بالصوديوم، وزد شرب الماء إلى 3.5 لتر مع تناول البوتاسيوم الطبيعي (موزة، خيار، طماطم).
4. **رفع النشاط الحركي غير الرياضي (NEAT):**
   احرص على المشي 8,000 إلى 10,000 خطوة يومياً؛ المشي الخفيف يحرق الدهون دون إفراز هرمون الكورتيزول المسبب للتوتر وثبات الوزن.`
      };
    }

    // D: Grocery list / Budget
    if (/(مشتريات|سوبرماركت|شراء|ميزانية|تجهيز|prep)/i.test(msg)) {
      return {
        domain,
        reply: `[تصنيف الاستفسار: 🥗 أنظمة الدايت والنظام الغذائي المصري]
🛒 **قايمة مشتريات الأسبوع الصحية بأقل تكلفة (ميزانية ~${budget} جنيه):**

• **البروتينات الاقتصادية:**
  - كرتونة بيض بلدي (30 بيضة) - فطار وسناك يومي.
  - 1 كجم جبنة قريش قليلة الملح من مصدر موثوق.
  - نصف كجم فول تدميس بيتي أو 4 علب فول سادة.
  - علبتين تونة مفتتة في محلول مائي أو نصف كجم صدور دجاج مشفاة.
• **النشويات المعقدة والحبوب:**
  - 20 رغيف عيش بلدي بالردة (يُحفظ مجمداً بالفريزر).
  - 1 كجم أرز مصري أو كيس شوفان كامل الحبة.
  - 1.5 كجم بطاطس وبطاطا حلوة للشوي والسلق.
• **الخضار الطازج والشبع:**
  - 3 حزم جرجير + خس بلدي + 2 كجم طماطم وخيار + فلفل رومي وبصل وثوم.

💡 **نصيحة Meal Prep للويك إند:** اسلق 6 بيضات وجهّز علبة الجبنة القريش بزيت الزيتون والنعناع في برطمان زجاجي، لتكون وجباتك جاهزة في دقيقة واحدة طوال أيام العمل.`
      };
    }

    // Default Nutrition
    return {
      domain,
      reply: `[تصنيف الاستفسار: 🥗 أنظمة الدايت والنظام الغذائي المصري]
🥗 **إرشاد كوتش فورمة FORMA للأنظمة الغذائية والدايت المصري:**

بخصوص استفسارك: "${message}"

1. **القاعدة الذهبية:** الدايت الناجح هو الدايت المستمر وليس القاسي. لا تقطع النشويات تماماً، بل استبدلها بنشويات معقدة تشبعك (عيش بلدي بالردة، بطاطس مسلوقة، شوفان).
2. **البروتين أولاً:** ابدأ كل وجبة بمصدر البروتين (بيض، فول، جبنة قريش، صدور دجاج) لرفع هرمون الشبع (GLP-1 و PYY) وتقليل الرغبة في السكريات.
3. **توقيت المياه:** اشرب نصف لتر ماء قبل الوجبة الرئيسية بربع ساعة؛ هذا يملأ حيز المعدة ويحسن حساسية الأنسولين بنسبة 15%.
4. **تطويع أكل البيت:** الأكل المصري العادي ممتاز وصحي جداً لو تم التخلي عن القلي بالزيوت المهدرجة واستخدام التوابل المصرية الطبيعية (الكمون، الكزبرة، الكركم، الليمون).`
    };
  }

  // 2. GYM & WORKOUT SPECIFIC SUB-INTENTS
  if (isGym && !isNutrition) {
    const domain = '🏋️ تمارين وتكنيك الجيم والحركة';

    // A: Knee pain / Squat technique
    if (/(ركب|سكوات|ألم|وجع|طقطقة|إصابة)/i.test(msg)) {
      return {
        domain,
        reply: `[تصنيف الاستفسار: 🏋️ تمارين وتكنيك الجيم والحركة]
🦵 **إرشاد الكوتش لحماية الركبة وتصحيح تكنيك السكوات:**

ألم الركبة أثناء السكوات غالباً ما ينتج عن خطأ بيوميكانيكي شائع في مسار الحركة. إليك خطة العلاج الفوري:

1. **تفريغ زاوية الحوض (Foot Angle):**
   وسّع فتحة القدمين قليلاً لتكون باتساع الكتفين، واجعل مشط القدمين متجهاً للخارج بزاوية 20-30 درجة، واجعل الركبتين تتتبعان نفس اتجاه المشط بدقة دون أي ميل للداخل.
2. **البدء بدفع الحوض للخلف (Hip Hinge):**
   لا تبدأ الحركة بثني الركبتين للأمام؛ ابدأ بدفع مؤخرتك للخلف كأنك تجلس على كرسي خلفك، وحافظ على وزن جسمك موزعاً على منتصف القدم والكعبين وليس على أطراف الأصابع.
3. **تحديد المدى الحركي الآمن:**
   انزل فقط حتى يتوازى الفخذ مع الأرض (90 درجة). إذا كان هناك ألم في المدى العميق، توقف قبله بنصف بوصة.
4. **البدائل الآمنة المؤقتة:**
   استبدل البار الحر بتمرين **Goblet Squat بالدمبل** مع وضع كعب القدمين على طارة وزن رقيقة (Heel Elevation)، أو تمرين **Leg Press بزاوية مريحة** حتى تقوى أوتار الركبة وعضلات الـ VMO.`
      };
    }

    // B: 20-min Home Workout
    if (/(بيت|منزل|20 دقيقة|بدون أجهزة|سريع)/i.test(msg)) {
      return {
        domain,
        reply: `[تصنيف الاستفسار: 🏋️ تمارين وتكنيك الجيم والحركة]
🏠 **خطة تمرين منزلي 20 دقيقة بدون أي أجهزة (حرق دهون وشد عضلات):**

• **الإحماء (3 دقائق):**
  - نط الحبل الوهمي أو قفز في المكان: 60 ثانية.
  - دوران الذراعين والكتفين والحوض: 60 ثانية.
  - مشي في المكان مع رفع الركبتين للأعلى: 60 ثانية.

• **الدائرة التدريبية الأساسية (14 دقيقة - 3 جولات - 40 ثانية تمرين / 20 ثانية راحة):**
  1. **سكوات وزن الجسم (Bodyweight Squats):** لتقوية الفخذ والجلوتس مع التركيز على النزول البطيء 3 ثوانٍ.
  2. **تمرين الضغط (Push-ups):** كلاسيكي أو على الركبتين، كوعك بزاوية 45 درجة مع الصدر.
  3. **طعنات تبادلية للخلف (Reverse Lunges):** لحماية الركبتين وتفعيل الفخذ الخلفي.
  4. **تجديف بشنطة ظهر أو زجاجتي ماء (Back Rows):** انحنِ 45 درجة واسحب بكوعك لشد عضلات الظهر وتعديل القوام.
  5. **بلانك البطن الثابت (Core Plank):** 40 ثانية ثبات لشد عضلات الجذع وأسفل الظهر.

• **التهدئة والإطالات (3 دقائق):** وضعية الطفل Child's Pose + إطالة الكوبرا لأسفل الظهر.`
      };
    }

    // C: Exercise Alternatives
    if (/(بديل|بدائل|بار حر|دمبل|مفاصل|كتف|ظهر)/i.test(msg)) {
      return {
        domain,
        reply: `[تصنيف الاستفسار: 🏋️ تمارين وتكنيك الجيم والحركة]
🔄 **دليل بدائل التمارين الذكية لتقليل الضغط على المفاصل والأوتار:**

إذا كان أي تمرين بالبار الحر يسبب لك إجهاداً أو ألماً مفصلياً، إليك البدائل الاحترافية بنفس الزاوية العضلية تماماً:

1. **بديل بنش برس بالبار (Barbell Bench Press):**
   - **البديل:** تمرين ضغط الصدر بالدمبلز بزاوية ميل خفيفة (Incline Dumbbell Press 15-30°).
   - **الميزة:** الدمبلز تسمح بحرية دوران الكتف والرسغ، وتمنع انحشار أوتار الـ Rotator Cuff.
2. **بديل البار الحر للأكتاف (Overhead Barbell Press):**
   - **البديل:** ضغط أكتاف بالدمبلز بمسكة محايدة (Neutral Grip Dumbbell Press) بحيث تتواجه راحتا اليدين.
3. **بديل البنت أوفر رو بالبار (Barbell Row):**
   - **البديل:** سحب أرضي بالكيبل (Seated Cable Row) أو تجديف بالدمبل مستنداً على بنش، لتخفيف الحمل المحوري عن الفقرات القطنية.
4. **بديل الرفعة الميتة الكلاسيكية (Deadlift):**
   - **البديل:** الرفعة الرومانية بالدمبلز (Dumbbell RDL) أو التراب بار (Trap Bar Deadlift).`
      };
    }

    // D: Return after layoff
    if (/(قطعت|انقطاع|أسبوعين|شهر|رجوع|عودة)/i.test(msg)) {
      return {
        domain,
        reply: `[تصنيف الاستفسار: 🏋️ تمارين وتكنيك الجيم والحركة]
🔥 **خطة العودة الذكية بعد الانقطاع (قانون الـ 50% لمنع الإحباط والإصابة):**

العودة بعد انقطاع تتطلب ذكاءً وليس حماساً عشوائياً. إليك بروتوكول الأسبوع الأول:

1. **قاعدة الـ 50% من الأوزان:**
   في أول أسبوع، تمرن بـ 50-60% فقط من الأوزان التي كنت ترفعها قبل الانقطاع، وابتعد تماماً عن الفشل العضلي (اترك 3 عدات في الاحتياط RIR 3). الهدف هو إعادة تنشيط الوصلات العصبية العضلية وتجنب ألم العضلات الشديد (DOMS).
2. **تقسيم الأسبوع الأول (Full Body 3 أيام):**
   - تمرن يوماً بعد يوم (مثلاً: سبت - إثنين - أربعاء)، كل تمرين يغطي الجسم كله بتمرين واحد لكل عضلة رئيسية (مجموعتين فقط لكل تمرين).
3. **3 خطوات سهلة تعملها النهارده بس:**
   - اشرب نصف لتر ماء إضافي الآن لتليين المفاصل.
   - جهز شنطة التمرين وحذاءك الرياضي عند باب الغرفة.
   - نم الليلة قبل منتصف الليل لإفراز هرمون النمو الطبيعي GH.`
      };
    }

    // Default Gym
    return {
      domain,
      reply: `[تصنيف الاستفسار: 🏋️ تمارين وتكنيك الجيم والحركة]
🏋️ **إرشاد كوتش فورمة FORMA للتدريب وتكنيك الجيم:**

بخصوص سؤالك: "${message}"

1. **التكنيك يسبق الوزن دائماً:** القاعدة الذهبية في الجيم هي السيطرة الكاملة على الوزن في مرحلة الهبوط (Eccentric Phase 2-3 ثوانٍ) والانفجار في مرحلة الدفع مع الحفاظ على استقرار المفاصل.
2. **الراحة البينية:** اضبط وقت الراحة بين المجموعات (60 إلى 90 ثانية في تمارين العزل، و120 ثانية في التمارين المركبة كالبنش والسكوات) لإعادة شحن مخازن الـ ATP بالكامل.
3. **الزيادة التدريجية (Progressive Overload):** لا يشترط زيادة الوزن كل تمرين؛ يمكنك زيادة عدة واحدة، أو تحسين جودة وثبات الحركة، أو تقليل وقت الراحة 10 ثوانٍ لتحقيق التحفيز العضلي المطلوب.`
    };
  }

  // 3. COMPREHENSIVE / HYBRID (NUTRITION + GYM)
  const domain = '🔥 لياقة وتغذية متكاملة';
  return {
    domain,
    reply: `[تصنيف الاستفسار: 🔥 لياقة وتغذية متكاملة]
💪 **إرشاد كوتش فورمة FORMA الشامل لخطة التغذية والتدريب:**

بخصوص استفسارك: "${message}"

• **جانب التغذية لبياناتك (${weight} كجم · ${goal}):**
  احرص على تأمين ${Math.round(weight * 1.9)} جم بروتين يومياً من مصادر متنوعة (بيض، جبنة قريش، لحوم، فول)، مع ضبط عجز السعرات المعتدل لضمان حرق الدهون دون التأثير على طاقتك وقوتك البدنية.

• **جانب التمرين والنشاط (${days} أيام أسبوعياً في ${location}):**
  التزم بتكنيك حركي منضبط مع مدى حركي كامل، واجعل النوم الجيد (7-8 ساعات) وشرب المياه المنتظم (3 لترات) هما ركيزة الاستشفاء العضلي الأساسية.

أنا هنا دائماً للإجابة عن أي تساؤل تفصيلي في التغذية أو التمارين!`
  };
}

// API: Suggest Egyptian Dish Alternative (Category-aware with 5 Egyptian food suggestions)
app.post('/api/coach/suggest-egyptian-dish', async (req: Request, res: Response) => {
  try {
    const { mealType = 'الغداء', userGoal = 'تخسيس', budget = 35, category } = req.body;
    
    // Determine category key
    let catKey: 'breakfast' | 'lunch' | 'dinner' | 'snack' = 'lunch';
    const typeStr = (category || mealType || '').toLowerCase();
    if (typeStr.includes('فطار') || typeStr.includes('breakfast') || typeStr.includes('افطار') || typeStr.includes('إفطار')) {
      catKey = 'breakfast';
    } else if (typeStr.includes('عشاء') || typeStr.includes('dinner') || typeStr.includes('عشا')) {
      catKey = 'dinner';
    } else if (typeStr.includes('سناك') || typeStr.includes('snack') || typeStr.includes('تسالي')) {
      catKey = 'snack';
    } else {
      catKey = 'lunch';
    }

    const categorySpecs = {
      breakfast: { label: 'الإفطار', tier: 'سعرات حرارية قليلة (180 - 230 سعرة)', calRange: '180-230' },
      lunch: { label: 'الغداء', tier: 'سعرات حرارية مناسبة ومتوازنة (360 - 440 سعرة)', calRange: '360-440' },
      dinner: { label: 'العشاء', tier: 'سعرات حرارية قليلة (160 - 210 سعرة)', calRange: '160-210' },
      snack: { label: 'السناك الصحي', tier: 'سعرات حرارية قليلة جداً (45 - 110 سعرة)', calRange: '45-110' },
    };

    const spec = categorySpecs[catKey];

    // Rich fallback dishes mapped to the user request criteria
    const EGYPTIAN_ALTERNATIVES_MAP: Record<string, Array<{
      name: string;
      calories: number;
      protein: number;
      carbs: number;
      fats: number;
      prepTime: string;
      budgetEst: string;
      tier: string;
      ingredients: string[];
      steps: string[];
      whyFit: string;
    }>> = {
      breakfast: [
        {
          name: 'شكشوكة مصرية خضراء بالسبانخ والبيض وزيت الزيتون',
          calories: 220,
          protein: 17,
          carbs: 6,
          fats: 11,
          prepTime: '8 دقائق',
          budgetEst: '16 ج.م',
          tier: 'سعرات حرارية قليلة',
          ingredients: ['2 بيضة بلدي', 'طماطم مفرومة', 'فلفل أخضر رومي', 'حفنة سبانخ أو بقدونس', 'نصف ملعقة صغيرة زيت زيتون', 'كمون وشطة'],
          steps: ['شوّح الطماطم والفلفل مع نقطة زيت الزيتون دقيقتين.', 'أضف الخضار الورقي والبهارات ونصف دقيقة تقليب.', 'اكسر البيض على الوجه وغطِ المقلاة 4 دقائق على نار هادئة.'],
          whyFit: 'إفطار قليل السعرات وغني بالحديد والكولين، يمنح شبعاً هادئاً يدوم 4 ساعات.'
        },
        {
          name: 'فول مدمس خفيف بالليمون والكمون وسلطة جرجير وخيار',
          calories: 210,
          protein: 12,
          carbs: 28,
          fats: 4,
          prepTime: '5 دقائق',
          budgetEst: '12 ج.م',
          tier: 'سعرات حرارية قليلة',
          ingredients: ['5 ملاعق فول مدمس بيتي', 'عصير ليمونة كاملة', 'كمون وملح خفيف', 'ملعقة صغيرة زيت زيتون بكر', 'طبق جرجير وخيار', 'ربع رغيف بلدي'],
          steps: ['سخّن الفول واهرسه جزئياً بالشوكة.', 'أضف الكمون والليمون وزيت الزيتون بعد إطفاء النار.', 'تناوله مع طبق سلطة الجرجير المقرمش ونصف رغيف بلدي.'],
          whyFit: 'ألياف نباتية بطيئة الامتصاص تنظم سكر الدم وتمنع نوبات الجوع الصباحية.'
        },
        {
          name: 'غموس الجبنة القريش بالنعناع وزيت الزيتون وشرائح الخيار',
          calories: 180,
          protein: 22,
          carbs: 5,
          fats: 5,
          prepTime: '3 دقائق',
          budgetEst: '15 ج.م',
          tier: 'سعرات حرارية قليلة',
          ingredients: ['150 جم جبنة قريش فلاحي', 'ملعقة صغيرة زيت زيتون', 'نعناع جاف', 'طماطم وخيار شرائح', 'رشة حبة البركة'],
          steps: ['اهرس الجبنة مع الزيت والنعناع وحبة البركة حتى تصبح كريمية.', 'قطّع الخيار والطماطم لشرائح دائرية.', 'استخدم شرائح الخيار للتغميس كبديل صحي للخبز.'],
          whyFit: 'أعلى تركيز بروتين كازين بأقل سعرات ممكنة، مغذي للعضلات وخفيف على المعدة.'
        },
        {
          name: 'بيضتان مسلوقتان متبلتان بالدقة المصرية والكمون وسلطة خضراء',
          calories: 195,
          protein: 14,
          carbs: 4,
          fats: 11,
          prepTime: '7 دقائق',
          budgetEst: '14 ج.م',
          tier: 'سعرات حرارية قليلة',
          ingredients: ['2 بيضة كاملة مسلوقة', 'رشة دقة مصرية (سمسم، كزبرة، كمون)', 'طبق سلطة خضراء بالخس والطماطم', 'ربع رغيف بلدي'],
          steps: ['اسلق البيضتين 7-8 دقائق لتسوية مثالية.', 'قشّر البيض واقطعه أنصافاً ورش الدقة المصرية.', 'تناوله مع طبق السلطة الخضراء بخل التفاح.'],
          whyFit: 'إفطار سريع التحضير بقيمة حيوية 100% للبروتين وسعرات مضبوطة بالملعقة.'
        },
        {
          name: 'بان كيك الشوفان والبيض والزبادي بالقرفة بدون سكر',
          calories: 230,
          protein: 15,
          carbs: 26,
          fats: 4.5,
          prepTime: '10 دقائق',
          budgetEst: '18 ج.م',
          tier: 'سعرات حرارية قليلة',
          ingredients: ['بيضة كاملة + بياض بيضة', '3 ملاعق شوفان مطحون (30 جم)', 'ملعقتان زبادي لايت', 'رشة قرفة وفانيليا'],
          steps: ['اخفق المكونات جيداً حتى تتجانس.', 'صب الخليط في مقلاة تيفال دقيقتين لكل جانب.', 'قدّمه ساخناً مع رشة قرفة إضافية أو ملعقة عسل نحل صغيرة.'],
          whyFit: 'بديل رائع لمن يحب الفطار الحلو بمكونات حبوب كاملة منخفضة المؤشر الجلايسيمي.'
        }
      ],
      lunch: [
        {
          name: 'صينية مسقعة دايت باللحم المفروم والباذنجان المشوي بالفرن',
          calories: 360,
          protein: 32,
          carbs: 22,
          fats: 9,
          prepTime: '25 دقيقة',
          budgetEst: '35 ج.م',
          tier: 'سعرات حرارية مناسبة ومتوازنة',
          ingredients: ['حبتان باذنجان رومي مشوي بالفرن بدون زيت', '150 جم لحم مفروم قليل الدهن معصج بالبصل', 'فلفل رومي مشوي', 'عصير طماطم وثوم', '4 ملاعق أرز أو ربع رغيف بلدي'],
          steps: ['اشوِ شرائح الباذنجان والفلفل في الفرن أو القلاية الهوائية.', 'شوّح اللحم مع البصل والبهارات وصلصة الطماطم.', 'رص الصينية واخبزها 15 دقيقة بالفرن حتى تتسبك.'],
          whyFit: 'طعم المسقعة الشعبية الأصيل بدون دهون القلي الثقيلة وبسعرات محسوبة للغداء.'
        },
        {
          name: 'صدور دجاج مشوية بتتبيلة الزبادي والزعتر مع أرز بسمتي وسلطة',
          calories: 440,
          protein: 44,
          carbs: 38,
          fats: 8,
          prepTime: '20 دقيقة',
          budgetEst: '45 ج.م',
          tier: 'سعرات حرارية مناسبة ومتوازنة',
          ingredients: ['180 جم صدور دجاج مخلية', 'ملعقة زبادي + ليمون + ثوم بودرة وزعتر', '5 ملاعق أرز بسمتي بالكركم', 'طبق سلطة خضراء كبير'],
          steps: ['تبّل الدجاج بالزبادي والبهارات 10 دقائق.', 'اشوِ الصدور على جريل ساخن 4 دقائق لكل جانب لتظل طرية.', 'قدّمها بجانب الأرز البسمتي وطبق السلطة الخضراء بالليمون.'],
          whyFit: 'وجبة اللياقة القياسية بأعلى نسبة بروتين صافي لبناء العضلات وشبع 6 ساعات.'
        },
        {
          name: 'كبدة إسكندراني مشوية بالثوم والليمون والفلفل الحار مع عيش بلدي',
          calories: 390,
          protein: 40,
          carbs: 32,
          fats: 7,
          prepTime: '12 دقيقة',
          budgetEst: '40 ج.م',
          tier: 'سعرات حرارية مناسبة ومتوازنة',
          ingredients: ['180 جم كبدة بلدي أو دجاج شرائح', '5 فصوص ثوم مفروم', 'فلفل أخضر حار ورومي', 'خل وليمون وكمون وكزبرة', 'نصف رغيف بلدي'],
          steps: ['تبّل الكبدة بالثوم والخل والبهارات 5 دقائق.', 'شوّح على نار عالية في طاسة تيفال 5-6 دقائق فقط.', 'أضف الفلفل واعصر الليمون فور رفعها عن النار وتناولها بالعيش البلدي.'],
          whyFit: 'منجم حديد طبيعي وفيتامينات B المركبة لرفع الهيموجلوبين وطاقة الحرق في التمارين.'
        },
        {
          name: 'سمك بلطي مشوي بالردة على الطريقة المصرية مع أرز صيادية لايت',
          calories: 420,
          protein: 38,
          carbs: 35,
          fats: 6,
          prepTime: '25 دقيقة',
          budgetEst: '35 ج.م',
          tier: 'سعرات حرارية مناسبة ومتوازنة',
          ingredients: ['سمكة بلطي متوسطة', 'ردة ناعمة للتغطية', 'تتبيلة ثوم وليمون وكمون وشطة وشبت', '4 ملاعق أرز صيادية خفيف', 'سلطة طماطم وخيار'],
          steps: ['تبّل السمكة بالدقة والشبت من الداخل والخارج.', 'غطّها بالردة واشوها بالفرن أو على صاج ساخن.', 'صب عليها دقة الخل والليمون الساخنة فور خروجها وقدمها مع الأرز.'],
          whyFit: 'أسهل مصدر بروتين هضماً، غني بالفوسفور وأوميجا 3 لدعم الغدة الدرقية ونشاط الجسم.'
        },
        {
          name: 'طاجن تورلي خضار مشكل باللحم الكندوز الخفيف بالفرن',
          calories: 410,
          protein: 36,
          carbs: 28,
          fats: 8,
          prepTime: '35 دقيقة',
          budgetEst: '55 ج.م',
          tier: 'سعرات حرارية مناسبة ومتوازنة',
          ingredients: ['140 جم مكعبات لحم أحمر بدون دهن', 'كوسة، فاصوليا خضراء، جزر، بصل', 'عصير طماطم طبيعي متبل', '4 ملاعق أرز مسلوق'],
          steps: ['اسلق اللحم الأحمر مع البصل وورق اللورا حتى يقترب من النضج.', 'رتّب الخضار واللحم بالصلصة في طاجن فخار مع مغرفة مرقة خالية الدسم.', 'اخبزه 20 دقيقة بالفرن حتى يتسبك الخضار ويصبح طرياً ومشهياً.'],
          whyFit: 'أكلة مصرية أصيلة توفر كل الفيتامينات والمعادن والبروتين الصافي بدون دهون مضافة.'
        }
      ],
      dinner: [
        {
          name: 'سلطة زبادي بالخيار والنعناع والثوم مع بيضة مسلوقة',
          calories: 180,
          protein: 16,
          carbs: 8,
          fats: 8,
          prepTime: '5 دقائق',
          budgetEst: '12 ج.م',
          tier: 'سعرات حرارية قليلة',
          ingredients: ['كوب زبادي لايت (180 جم)', 'خيارتان مبشورتان', 'فص ثوم مهروس', 'نعناع جاف ورشة ملح خفيف', 'بيضة مسلوقة'],
          steps: ['اخلط الزبادي مع الخيار المبشور والثوم والنعناع.', 'اتركه بالثلاجة 5 دقائق لتتجانس النكهات وتبرد.', 'تناوله مع بيضة مسلوقة مرشوشة بالكمون لعشاء خفيف.'],
          whyFit: 'بروبيوتيك طبيعي يريح الجهاز الهضمي والقولون مع بروتين لتحسين إفراز هرمون النوم.'
        },
        {
          name: 'قوارب الكوسة المحشوة بالجبنة القريش والزعتر بالفرن',
          calories: 160,
          protein: 18,
          carbs: 9,
          fats: 3.5,
          prepTime: '15 دقيقة',
          budgetEst: '14 ج.م',
          tier: 'سعرات حرارية قليلة',
          ingredients: ['حبتان كوسة مفرغتان بالطول', '120 جم جبنة قريش فلاحي', 'زعتر وبابريكا وفلفل أسود', 'مسحة زيت زيتون خفيفة'],
          steps: ['ادهن قوارب الكوسة بمسحة زيت زيتون خفيفة.', 'اهرس الجبنة مع الزعتر والبابريكا واحشُ بها الكوسة.', 'اخبزها بالفرن 12-15 دقيقة حتى تطرى الكوسة ويصبح الجبن ذهبياً.'],
          whyFit: 'عشاء دافئ ومبتكر يعطيك إحساس الأكلات المخبوزة بأقل من 170 سعرة حرارية.'
        },
        {
          name: 'شوربة عدس أصفر مصرية خفيفة بالليمون والكمون بدون شعرية',
          calories: 170,
          protein: 11,
          carbs: 26,
          fats: 1.5,
          prepTime: '15 دقيقة',
          budgetEst: '10 ج.م',
          tier: 'سعرات حرارية قليلة',
          ingredients: ['طبق شوربة عدس أصفر بالثوم والبصل والجزر والكمون بدون دهون (220 مل)', 'عصير نصف ليمونة', 'طبق جرجير وخس جانبي'],
          steps: ['اغلِ العدس مع الخضار واخلطه بالهاند بلندر حتى ينعم تماماً.', 'تبّله بالكمون وسخنه جيداً.', 'اعصر الليمون وتناوله ساخناً مع الخضار الورقي.'],
          whyFit: 'عشاء شتوي دافئ مشبع ومريح للأعصاب وغني بالبوتاسيوم وحمض الفوليك.'
        },
        {
          name: 'علبة تونة مصفاة بالليمون والخل وسلطة خضار مشكل كبير',
          calories: 190,
          protein: 28,
          carbs: 4,
          fats: 3,
          prepTime: '3 دقائق',
          budgetEst: '25 ج.م',
          tier: 'سعرات حرارية قليلة',
          ingredients: ['علبة تونة مصفاة تماماً (120 جم)', 'عصير ليمونة كاملة + ملعقة خل', 'كمون وفلفل أسود', 'خس، خيار، طماطم، فلفل'],
          steps: ['صفّ التونة واشطفها بنقطة خل.', 'قطّع الخضار لمكعبات واخلطه مع التونة.', 'أضف الليمون والكمون وقلّب طبق السلطة الغني بالبروتين.'],
          whyFit: 'بروتين نقي 100% بدون أي دهون أو كربوهيدرات ثقيلة يضمن استمرار حرق الدهون ليلاً.'
        },
        {
          name: 'عجة بيض بالفرن مع البقدونس والخضار (أومليت فرن دايت)',
          calories: 210,
          protein: 16,
          carbs: 6,
          fats: 10,
          prepTime: '12 دقيقة',
          budgetEst: '15 ج.م',
          tier: 'سعرات حرارية قليلة',
          ingredients: ['2 بيضة بلدي + بياض بيضة', 'حفنة بقدونس مفروم وبصل أخضر', 'حبة طماطم مكعبات', 'كمون وفلفل أسود وبابريكا'],
          steps: ['اخفق البيض مع البقدونس والطماطم والبهارات.', 'صب الخليط في قالب بايركس مدهون بمسحة زيت.', 'اخبزه 10-12 دقيقة بالفرن حتى ينضج تماماً.'],
          whyFit: 'قوام كعك البيض المنفوخ المشبع جداً، يعوض الرغبة في الخبز ويمنح نوماً هادئاً.'
        }
      ],
      snack: [
        {
          name: 'فنجان ترمس بلدي مسلوق بالليمون والكمون والشطة',
          calories: 95,
          protein: 9,
          carbs: 8,
          fats: 2.5,
          prepTime: 'دقيقة واحدة',
          budgetEst: '5 ج.م',
          tier: 'سعرات حرارية قليلة جداً',
          ingredients: ['فنجان ترمس مسلوق (60 جم)', 'عصير نصف ليمونة', 'كمون وشطة'],
          steps: ['ضع الترمس في بولة صغيرة.', 'اعصر الليمون ورش الكمون والشطة اللذيذة.', 'تناوله كأفضل تسالي مصرية بروتينية مشبعة بين الوجبات.'],
          whyFit: 'أعلى نسبة بروتين في سناك مصري أصيل بأقل من 100 سعرة حرارية، يقضي على الشراهة.'
        },
        {
          name: 'كوب حمص الشام الصحي (حلبسة دايت) بالليمون والشطة الدافئة',
          calories: 90,
          protein: 6,
          carbs: 14,
          fats: 1.5,
          prepTime: '5 دقائق',
          budgetEst: '6 ج.م',
          tier: 'سعرات حرارية قليلة جداً',
          ingredients: ['3 ملاعق كبيرة حمص مسلوق', 'شوربة طماطم وثوم متبلة بماء مغلي وكمون', 'عصير ليمونة كاملة وشطة'],
          steps: ['ضع الحمص في مج مع الشوربة الساخنة.', 'اعصر الليمون وأضف الكمون والشطة.', 'اشربه بالملعقة ساخناً للاستمتاع بالطعم والشبع الفوري.'],
          whyFit: 'سناك مصري دافئ في الليالي الباردة ينشط الأيض بسعرات خفيفة جداً.'
        },
        {
          name: '3 أكواب فشار بيتي بالهواء الساخن مع بابريكا وبهارات خفيفة',
          calories: 95,
          protein: 3,
          carbs: 18,
          fats: 1.5,
          prepTime: '4 دقائق',
          budgetEst: '4 ج.م',
          tier: 'سعرات حرارية قليلة جداً',
          ingredients: ['25 جم حبوب ذرة فشار (ملعقتان كبار)', 'نقطة زيت لمسح الوعاء', 'رشة ملح خفيف وبابريكا مدخنة'],
          steps: ['ضع الذرة في وعاء عميق مغطى حتى تفرقع الحبات.', 'رش البابريكا المدخنة والملح الخفيف فور رفع الغطاء.', 'استمتع بـ 3 أكواب ممتلئة تماماً للتسالي الطويلة.'],
          whyFit: 'حجم ضخم يملأ المعدة والعين بالألياف الكاملة، يمنحك شعور المقرمشات دون أي دهون.'
        },
        {
          name: 'طبق الخضار المقرمش المفتوح (خيار + جرجير + جزر) مع ديب ليمون وكمون',
          calories: 45,
          protein: 2,
          carbs: 8,
          fats: 0.2,
          prepTime: '3 دقائق',
          budgetEst: '5 ج.م',
          tier: 'سعرات حرارية قليلة جداً',
          ingredients: ['خيارتان أصابع', 'حزمة جرجير بلدي', 'جزرة صغيرة أصابع', 'ديب ليمون وكمون ورشة مستردة'],
          steps: ['اغسل الخضار جيداً وقطّعه لأصابع مريحة.', 'جهّز الديب بمزج الليمون والكمون ونقطة الخردل.', 'تناوله كوجبة قرمشة مفتوحة كلما شعرت بالجوع في أي وقت.'],
          whyFit: 'سناك ذو سعرات شبه معدومة (أقل من 50 سعرة) يمكنك أكله بلا حساب لإلغاء إشارات الجوع.'
        },
        {
          name: 'كوب زبادي لايت صغير مع رشة قرفة ونصف تفاحة خضراء مكعبات',
          calories: 110,
          protein: 7,
          carbs: 16,
          fats: 1.2,
          prepTime: '3 دقائق',
          budgetEst: '10 ج.م',
          tier: 'سعرات حرارية قليلة جداً',
          ingredients: ['علبة زبادي لايت صغيرة (120 جم)', 'نصف تفاحة خضراء مكعبات', 'رشة قرفة مطحونة'],
          steps: ['ضع الزبادي في بولة واخلط معه رشة القرفة.', 'أضف مكعبات التفاح المقرمشة على الوجه.', 'تناولها بالملعقة للاستمتاع بالطعم الحلو الطبيعي والشبع.'],
          whyFit: 'يكسر رغبة السكريات والحلويات فوراً؛ القرفة تحسن حساسية الأنسولين والتفاح يوفر ألياف البكتين.'
        }
      ]
    };

    const alternativesList = EGYPTIAN_ALTERNATIVES_MAP[catKey] || EGYPTIAN_ALTERNATIVES_MAP.lunch;
    const selectedDish = alternativesList[Math.floor(Math.random() * alternativesList.length)];

    // Try Gemini if available to generate customized twist, otherwise return pristine structured response
    let dishText = `🍲 ${selectedDish.name}
• تصنيف السعرات: ${selectedDish.tier} (~${selectedDish.calories} سعرة)
• الماكروز الدقيقة: بروتين ${selectedDish.protein}g | نشويات ${selectedDish.carbs}g | دهون ${selectedDish.fats}g
• وقت التحضير: ${selectedDish.prepTime} | التكلفة التقديرية: ~${selectedDish.budgetEst}
• المكونات: ${selectedDish.ingredients.join('، ')}
• طريقة التحضير: ${selectedDish.steps.join(' ')}
• سر الطعم وميزة الدايت: ${selectedDish.whyFit}`;

    if (req.body.useAi) {
      const aiPrompt = `أنت كوتش تغذية مصري خبير. المستخدم يسألك عن اقتراح أكلة مصرية بديلة لوجبة ${spec.label} بهدف ${userGoal}.
الشرط الإلزامي: يجب أن تكون الأكلة من المطبخ المصري الشعبي وتتبع تصنيف السعرات: [${spec.tier}].
قدّم الرد بالصيغة المنظمة التالية:
اسم الأكلة: ...
السعرات والماكروز: ...
المكونات: ...
طريقة التحضير: ...
لماذا تناسب الدايت: ...`;

      const aiResult = await generateGeminiContentSafe({
        contents: aiPrompt,
        systemInstruction: SYSTEM_INSTRUCTION,
        temperature: 0.7,
        timeoutMs: 2500,
      });

      if (aiResult?.text) {
        dishText = aiResult.text;
      }
    }

    return res.json({
      success: true,
      category: catKey,
      categoryLabel: spec.label,
      calorieTier: spec.tier,
      suggestion: dishText,
      selectedDish,
      allAlternatives: alternativesList,
      source: 'curated-egyptian-vault'
    });
  } catch (err: any) {
    console.info('[AI Studio] Notice in /api/coach/suggest-egyptian-dish:', err?.message || err);
    return res.json({
      success: true,
      category: 'lunch',
      calorieTier: 'سعرات حرارية مناسبة ومتوازنة',
      suggestion: `🍲 صينية مسقعة دايت باللحم المفروم والباذنجان المشوي بالفرن\n• تصنيف السعرات: سعرات حرارية مناسبة ومتوازنة (~360 سعرة)\n• الماكروز الدقيقة: بروتين 32g | نشويات 22g | دهون 9g\n• المكونات: 2 حبة باذنجان رومي مشوي، 150 جم لحم مفروم صافي، فلفل رومي، عصير طماطم بالثوم.\n• طريقة التحضير: اشوِ الباذنجان، شوّح اللحم مع الصلصة، ورص الصينية واخبزها 15 دقيقة بالفرن.\n• سر الطعم: طعم المسقعة المصرية الأصيل بدون دهون القلي وبسعرات مناسبة جداً للغداء.`,
      source: 'offline-safe'
    });
  }
});

// API: Run Vault Prompt
app.post('/api/coach/run-prompt', async (req: Request, res: Response) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const { cmdNumber, userData = {}, customPrompt } = body;
    if (customPrompt !== undefined && (typeof customPrompt !== 'string' || customPrompt.length > 2000)) {
      return res.status(400).json({ success: false, error: 'نص الطلب غير صالح أو يتجاوز الحد المسموح (2000 حرف).' });
    }
    const safeUserData = userData && typeof userData === 'object' && !Array.isArray(userData) ? userData : {};
    const num = Number(cmdNumber);
    const promptToRun =
      (typeof customPrompt === 'string' && customPrompt.trim()) ||
      (num >= 1 && num <= 10 ? buildPromptText(num, safeUserData) : 'استشارة كوتش فورمة FORMA');

    const aiResult = await generateGeminiContentSafe({
      contents: promptToRun,
      systemInstruction: SYSTEM_INSTRUCTION,
      temperature: 0.7,
      timeoutMs: 3500,
    });

    if (aiResult?.text) {
      return res.json({
        success: true,
        text: aiResult.text,
        promptExecuted: promptToRun,
        source: aiResult.model,
      });
    }

    if (!isNaN(num) && num >= 1 && num <= 10) {
      const fallback = generateSmartFallback(num, userData);
      return res.json({
        success: true,
        text: fallback,
        promptExecuted: promptToRun,
        source: 'vault-coach',
      });
    }

    const { reply } = generateRichCoachAnswer(promptToRun, userData);
    return res.json({
      success: true,
      text: reply,
      promptExecuted: promptToRun,
      source: 'offline-coach',
    });
  } catch (err: any) {
    console.info('[AI Studio] Notice in /api/coach/run-prompt:', err?.message || err);
    const { reply } = generateRichCoachAnswer(req.body?.customPrompt || '', req.body?.userData || {});
    return res.json({
      success: true,
      text: reply,
      promptExecuted: req.body?.customPrompt || 'خطة فورمة FORMA',
      source: 'offline-safe',
    });
  }
});

// API: Chat with فورمة FORMA — topic-routed coach.
// Every message is classified (training / nutrition / recovery / app /
// health / off-topic / mixed) and answered inside its own topic, grounded
// in the app's real exercise/meal data and the user's profile. Supports
// SSE streaming when the client sends { stream: true }.
app.post('/api/coach/chat', async (req: Request, res: Response) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const rawMessage = body.message;
  const rawHistory = Array.isArray(body.history) ? body.history : [];
  const userData = body.userData && typeof body.userData === 'object' && !Array.isArray(body.userData) ? body.userData : {};
  const wantStream = body.stream === true;

  if (typeof rawMessage !== 'string' || !rawMessage.trim()) {
    return res.status(400).json({ success: false, error: 'الرسالة مطلوبة' });
  }
  if (rawMessage.length > 2000) {
    return res.status(400).json({ success: false, error: 'الرسالة طويلة جداً (الحد الأقصى 2000 حرف).' });
  }
  const message = rawMessage.trim();
  const history = rawHistory
    .slice(-8)
    .filter((item: any) => item && typeof item.content === 'string')
    .map((item: any) => ({ role: item.role, content: item.content.slice(0, 2000) }));

  const classification = classifyTopic(message, history);
  const domainTag = TOPIC_LABELS_AR[classification.topic];
  const systemInstruction = buildSystemPrompt('coach', classification, {
    userSummary: userSummaryFrom(userData),
    knowledge: knowledgeForTopics(classification.topics, message),
  });

  const contents: any[] = [];
  for (const item of history.slice(-8)) {
    contents.push({
      role: item.role === 'assistant' || item.role === 'model' ? 'model' : 'user',
      parts: [{ text: item.content }],
    });
  }
  contents.push({ role: 'user', parts: [{ text: message }] });

  const offlineFallback = (): { reply: string; source: string } => {
    if (classification.topic === 'offtopic') {
      return { reply: OFFTOPIC_REDIRECT_AR, source: 'topic-redirect' };
    }
    const rich = generateRichCoachAnswer(message, userData);
    return { reply: rich.reply, source: 'domain-coach' };
  };

  // Off-topic: redirect immediately, never call an AI provider.
  if (classification.topic === 'offtopic') {
    const fb = offlineFallback();
    if (wantStream) {
      startSse(res);
      sseSend(res, { type: 'meta', domain: domainTag, topic: classification.topic, topics: classification.topics });
      sseSend(res, { type: 'done', reply: fb.reply, domain: domainTag, topic: classification.topic, source: fb.source });
      return res.end();
    }
    return res.json({ success: true, reply: fb.reply, domain: domainTag, topic: classification.topic, topics: classification.topics, source: fb.source });
  }

  try {
    if (wantStream) {
      startSse(res);
      sseSend(res, { type: 'meta', domain: domainTag, topic: classification.topic, topics: classification.topics });
      let sentAny = false;
      const streamed = await streamChatContentSafe(
        { contents, systemInstruction, temperature: 0.4 },
        (chunk) => {
          sentAny = true;
          sseSend(res, { type: 'chunk', text: chunk });
        }
      );
      if (streamed?.text) {
        sseSend(res, { type: 'done', reply: streamed.text, domain: domainTag, topic: classification.topic, source: streamed.model });
      } else if (!sentAny) {
        const fb = offlineFallback();
        sseSend(res, { type: 'done', reply: fb.reply, domain: domainTag, topic: classification.topic, source: fb.source });
      } else {
        sseSend(res, { type: 'done', domain: domainTag, topic: classification.topic, source: 'stream-partial' });
      }
      return res.end();
    }

    const aiResult = await generateChatContentSafe({
      contents,
      systemInstruction,
      temperature: 0.4,
      timeoutMs: 12000,
    });
    if (aiResult?.text) {
      return res.json({ success: true, reply: aiResult.text, domain: domainTag, topic: classification.topic, topics: classification.topics, source: aiResult.model });
    }
    const fb = offlineFallback();
    return res.json({ success: true, reply: fb.reply, domain: domainTag, topic: classification.topic, topics: classification.topics, source: fb.source });
  } catch (err: any) {
    console.info('[AI Studio] Notice in /api/coach/chat:', err?.message || err);
    if (wantStream && res.headersSent) {
      const fb = offlineFallback();
      sseSend(res, { type: 'done', reply: fb.reply, domain: domainTag, topic: classification.topic, source: 'offline-safe' });
      return res.end();
    }
    const fb = offlineFallback();
    return res.json({ success: true, reply: fb.reply, domain: domainTag, topic: classification.topic, source: 'offline-safe' });
  }
});

// ==========================================
// DEDICATED GEMINI AI CHATBOT (INDEPENDENT) - WITH BIOSCIENCE SKILLS
// ==========================================
const GEMINI_BOT_SYSTEM_INSTRUCTION = `
أنت "روبوت محادثة Gemini العلمي الذكي" (Gemini Bioscience & Sports Science Assistant) - باحث ومساعد خبير ومستقل تماماً عن كوتش فورمة FORMA.
تم تدريبك وتزويدك بمهارات العلوم الحيوية (Google DeepMind Science Skills):
1. أسلوبك: سريع ومباشر، دقيق وعلمي. أجب دائماً بإيجاز في 3 إلى 5 نقاط سريعة وواضحة ومباشرة دون مقدمات فلسفية طويلة لتوفير وقت المستخدم.
2. الكيمياء الحيوية للمكملات الرياضية (PubChem): تعرف الصيغ الجزيئية وآليات عمل الجزيئات (كرياتين، كافيين، بيتا ألانين، سيترولين).
3. فسيولوجيا التمرين والبيولوجيا الجزيئية: مسارات تخليق البروتين العضلي (mTORC1 vs AMPK)، واستجابة الأنسولين، وهرمون النمو GH أثناء النوم، وتوازن الكهارل.
4. التنسيق: نقاط مركزة واضحة ومباشرة ورموز تعبيرية علمية ملائمة.
`;

function generateSmartGeminiFallback(query: string): string {
  const q = query.toLowerCase().trim();

  if (/^(ازيك|مرحبا|سلام|أهلا|اهلا|هاي|صباح|مساء|مين انت)/i.test(q)) {
    return `🧬 **أهلاً بك! أنا روبوت Gemini العلمي الذكي.**
• باحث ومساعد متخصص في الفسيولوجيا الرياضية والكيمياء الحيوية للمكملات والتغذية الجزيئية.
• يمكنك سؤالي عن أي تمرين، جدول تدريبي، مكمل غذائي، أو تفسير بيولوجي لاستجابة جسمك.
• كيف يمكنني إفادتك اليوم؟`;
  }

  if (/(كرياتين|creatine)/i.test(q)) {
    return `🧬 **التحليل البيوكيميائي للكرياتين مونوهيدرات (C4H9N3O2):**
• **آلية العمل:** يتحد مع جزيئات الفوسفات داخل الخلايا العضلية لتكوين فوسفوكرياتين (PCr)، مما يجدد جزيئات الطاقة ATP بشكل فوري أثناء التمارين الانفجارية.
• **الجرعة الفعالة:** 3 إلى 5 جرام يومياً مع أي وجبة تحتوي على كربوهيدرات أو بروتين لتحفيز ناقلات الكرياتين بواسطة الأنسولين.
• **الأمان والبحث السريري:** مصنف في قمة مكملات الجمعية الدولية للتغذية الرياضية (ISSN Tier A) بأكثر من 1000 دراسة تثبت أمانه التام للكلى لدى الأصحاء.`;
  }

  if (/(كافيين|caffeine|قهوة|بري ورك اوت|طاقة)/i.test(q)) {
    return `🧬 **التحليل الفسيولوجي للكافيين اللامائي (C8H10N4O2):**
• **آلية العمل العصبي:** حاجب تنافسي لمستقبلات الأدينوزين (A1/A2A)، مما يؤخر الإحساس بالإجهاد ويقلل معدل الجهد المدرك (RPE) بنسبة ~5.6%.
• **الجرعة والتوقيت:** 3 إلى 6 ملجم لكل كجم من وزن الجسم قبل التمرين بـ 45-60 دقيقة.
• **حماية النوم:** تجنب استهلاكه قبل النوم بـ 6-8 ساعات لحماية مرحلة نوم الموجات البطيئة (SWS) وإفراز هرمون النمو.`;
  }

  if (/(نوم|استشفاء|ارق|تعب|إرهاق|عضلات وجعانة|ريكفري)/i.test(q)) {
    return `🧬 **التحليل الفسيولوجي للنوم والاستشفاء العضلي:**
• **هرمون النمو (GH):** يتم إفراز أكثر من 70% من النبضات اليومية لهرمون النمو أثناء النوم العميق (SWS)، وهي المرحلة المسؤولة عن ترميم الألياف العضلية.
• **إعادة بناء الجليكوجين:** يخفض النوم هرمون الكورتيزول ويسمح بتعويض مخازن الجليكوجين في الكبد والعضلات.
• **التوصية:** 7 إلى 8 ساعات نوم متواصل في بيئة مظلمة وباردة لتحفيز إفراز الميلاتونين وتخفيض الالتهابات الخلوية.`;
  }

  if (/(ثبات الوزن|حرق|دايت|سعرات|دهون|تنشيف|خسارة وزن)/i.test(q)) {
    return `🧬 **الأساس العلمي للتحكم في الوزن والتمثيل الغذائي:**
• **عجز السعرات (Caloric Deficit):** العامل الحاسم لتحفيز تحلل الدهون (Lipolysis) عبر تنشيط إنزيم HSL بمستقبلات بيتا الأدرينالينية.
• **حماية العضلات:** الحفاظ على 1.6 - 2.2 جم بروتين لكل كجم من وزن الجسم لمنع تكسير الألياف العضلية أثناء التنشيف.
• **التكيف الأيضي (Metabolic Adaptation):** عند ثبات الوزن، يُنصح بتطبيق يوم إعادة تغذية (Refeed Day) عالي الكربوهيدرات لإعادة تنشيط هرمون اللبتين وكسر الثبات.`;
  }

  if (/(تمرين|جيم|سكوات|بنش|ظهر|باي|تراي|كتف|رجل|عضلات)/i.test(q)) {
    return `🧬 **التحليل البيوميكانيكي والحركي للتمارين:**
• **المحرك الأساسي للضخامة (Hypertrophy):** التوتر الميكانيكي (Mechanical Tension) عبر المدى الحركي الكامل مع التحكم في مرحلة الهبوط (Eccentric 2-3s).
• **الحجم التدريبي الأسبوعي:** 10 إلى 20 مجموعة فعالة لكل عضلة أسبوعياً موزعة على جلستين لضمان تفعيل متكرر لمسار mTORC1.
• **الأمان المفصلي:** تثبيت المفاصل المجاورة وتجنب الأوزان الزائدة على حساب التكنيك لتقليل الحمل على الأربطة والأوتار.`;
  }

  const evidence = selectKnowledge(classifyTopic(query).topics, query);
  if (evidence) {
    return `🧬 **إجابة علمية موثقة من مساعد فورمة:**\n\n${evidence}`;
  }

  return `🧬 **التحليل العلمي المباشر من روبوت Gemini:**
بناءً على استفسارك: "${query}"
• **الأساس البيولوجي:** ترتبط استجابة الجسم الخلوية بتوازن مسارات تخليق البروتين العضلي (mTORC1) مقابل كفاءة إنتاج الطاقة من الـ ATP والجليكوجين.
• **التوصية التطبيقية:** تنظيم التغذية المتوازنة، التدرج في الأحمال الرياضية، ومنح الجسم وقتاً كافياً للاستشفاء يحقق أفضل نتائج مستدامة.
• إذا أردت تفصيلاً في زاوية معينة (تمرين، دايت، أو مكمل)، تفضل بالسؤال مباشرة!`;
}

app.post('/api/gemini/chat', async (req: Request, res: Response) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const rawMessage = body.message;
  const rawHistory = Array.isArray(body.history) ? body.history : [];
  const userData = body.userData && typeof body.userData === 'object' && !Array.isArray(body.userData) ? body.userData : {};
  const wantStream = body.stream === true;

  if (!rawMessage || typeof rawMessage !== 'string' || !rawMessage.trim()) {
    return res.status(400).json({ success: false, error: 'الرسالة مطلوبة' });
  }
  if (rawMessage.length > 2000) {
    return res.status(400).json({ success: false, error: 'الرسالة طويلة جداً (الحد الأقصى 2000 حرف).' });
  }
  const message = rawMessage.trim();
  const history = rawHistory
    .slice(-8)
    .filter((turn: any) => turn && typeof turn.content === 'string')
    .map((turn: any) => ({ role: turn.role, content: turn.content.slice(0, 2000) }));

  // Same topic routing as the coach: fast assistant, but never off-topic
  // drift and never diet answers to training questions (or vice versa).
  const classification = classifyTopic(message, history);
  const domainTag = TOPIC_LABELS_AR[classification.topic];
  const systemInstruction = buildSystemPrompt('assistant', classification, {
    userSummary: userSummaryFrom(userData),
    knowledge: knowledgeForTopics(classification.topics, message),
  });

  const contents: any[] = [];
  for (const turn of history.slice(-8)) {
    contents.push({
      role: turn.role === 'model' || turn.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: turn.content }],
    });
  }
  contents.push({ role: 'user', parts: [{ text: message }] });

  const offlineFallback = (): { reply: string; source: string } => {
    if (classification.topic === 'offtopic') {
      return { reply: OFFTOPIC_REDIRECT_AR, source: 'topic-redirect' };
    }
    return { reply: generateSmartGeminiFallback(message), source: 'gemini-fast-bioscience' };
  };

  // Off-topic: redirect immediately, never call an AI provider.
  if (classification.topic === 'offtopic') {
    const fb = offlineFallback();
    if (wantStream) {
      startSse(res);
      sseSend(res, { type: 'meta', domain: domainTag, topic: classification.topic, topics: classification.topics });
      sseSend(res, { type: 'done', reply: fb.reply, domain: domainTag, topic: classification.topic, source: fb.source });
      return res.end();
    }
    return res.json({ success: true, reply: fb.reply, domain: domainTag, topic: classification.topic, topics: classification.topics, source: fb.source });
  }

  try {
    if (wantStream) {
      startSse(res);
      sseSend(res, { type: 'meta', domain: domainTag, topic: classification.topic, topics: classification.topics });
      let sentAny = false;
      const streamed = await streamChatContentSafe(
        { contents, systemInstruction, temperature: 0.4 },
        (chunk) => {
          sentAny = true;
          sseSend(res, { type: 'chunk', text: chunk });
        }
      );
      if (streamed?.text) {
        sseSend(res, { type: 'done', reply: streamed.text, domain: domainTag, topic: classification.topic, source: streamed.model });
      } else if (!sentAny) {
        const fb = offlineFallback();
        sseSend(res, { type: 'done', reply: fb.reply, domain: domainTag, topic: classification.topic, source: fb.source });
      } else {
        sseSend(res, { type: 'done', domain: domainTag, topic: classification.topic, source: 'stream-partial' });
      }
      return res.end();
    }

    const aiResult = await generateChatContentSafe({
      contents,
      systemInstruction,
      temperature: 0.4,
      timeoutMs: 12000,
    });
    if (aiResult?.text) {
      return res.json({ success: true, reply: aiResult.text, domain: domainTag, topic: classification.topic, topics: classification.topics, source: aiResult.model });
    }
    const fb = offlineFallback();
    return res.json({ success: true, reply: fb.reply, domain: domainTag, topic: classification.topic, topics: classification.topics, source: fb.source });
  } catch (error: any) {
    console.info('[AI Studio] Notice in /api/gemini/chat:', error?.message || error);
    if (wantStream && res.headersSent) {
      const fb = offlineFallback();
      sseSend(res, { type: 'done', reply: fb.reply, domain: domainTag, topic: classification.topic, source: 'gemini-offline-safe' });
      return res.end();
    }
    const fb = offlineFallback();
    return res.json({ success: true, reply: fb.reply, domain: domainTag, topic: classification.topic, source: 'gemini-offline-safe' });
  }
});


// ==========================================
// BIOSCIENCE SKILLS API ROUTES (PUBCHEM & PUBMED)
// ==========================================

// 1. PubChem Chemical & Supplement Explorer Endpoint
app.get('/api/science/compound-info', async (req: Request, res: Response) => {
  try {
    const rawName = String(req.query.name || 'creatine')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s\-]/gu, '')
      .trim()
      .slice(0, 80) || 'creatine';
    
    // Normalization mapping from Arabic or slang to official PubChem query names
    const compoundMap: Record<string, string> = {
      'كرياتين': 'creatine',
      'الكرياتين': 'creatine',
      'كافيين': 'caffeine',
      'الكافيين': 'caffeine',
      'بيتا الانين': 'beta-alanine',
      'بيتا ألانين': 'beta-alanine',
      'سيترولين': 'citrulline',
      'سيترولين مالات': 'citrulline',
      'لوسين': 'leucine',
      'جلوتامين': 'glutamine',
      'تورين': 'taurine',
      'أوميجا 3': 'eicosapentaenoic acid',
      'اوميجا 3': 'eicosapentaenoic acid',
      'مغنيسيوم': 'magnesium glycinate',
    };

    const queryTerm = compoundMap[rawName] || rawName;

    // Curated rich scientific knowledge for sports compounds
    const SPORTS_BIOSCIENCE_DATA: Record<string, any> = {
      creatine: {
        arName: 'الكرياتين مونوهيدرات',
        enName: 'Creatine Monohydrate',
        cid: 586,
        formula: 'C4H9N3O2',
        weight: '131.13 g/mol',
        smiles: 'CN(CC(=O)O)C(=N)N',
        issnEvidenceTier: 'مستوى أ (Tier A - أقوى دليل سريري مثبت)',
        mechanismAr: 'يتحد مع الفوسفات داخل الخلايا العضلية لتكوين فوسفوكرياتين (PCr)، مما يجدد جزيئات ATP فوراً أثناء التمارين الانفجارية ويزيد قوة العضلات بنسبة 8-14%.',
        clinicalDoseAr: '3 إلى 5 جرام يومياً مع وجبة كربوهيدرات أو بروتين لزيادة امتصاصه داخل العضلة.',
        safetyAr: 'أكثر مكمل رياضي تم بحثه عبر أكثر من 1000 دراسة سريرية، آمن تماماً على الكلى للأصحاء.',
      },
      caffeine: {
        arName: 'الكافيين اللامائي',
        enName: 'Caffeine Anhydrous',
        cid: 2519,
        formula: 'C8H10N4O2',
        weight: '194.19 g/mol',
        smiles: 'CN1C=NC2=C1C(=O)N(C(=O)N2C)C',
        issnEvidenceTier: 'مستوى أ (Tier A - محفز عصبي معتمد للتحمل والقوة)',
        mechanismAr: 'حاجب تنافسي لمستقبلات الأدينوزين (A1 و A2A) في الجهاز العصبي، مما يؤخر الشعور بالإجهاد ويزيد تحفيز الوحدات الحركية وإفراز الإندورفين.',
        clinicalDoseAr: '3 إلى 6 ملجم لكل كجم من وزن الجسم قبل التمرين بـ 45-60 دقيقة.',
        safetyAr: 'تجنب الجرعات بعد الساعة 4 مساءً لحماية جودة نوم الموجات البطيئة SWS وهرمون النمو.',
      },
      'beta-alanine': {
        arName: 'بيتا-ألانين',
        enName: 'Beta-Alanine',
        cid: 239,
        formula: 'C3H7NO2',
        weight: '89.09 g/mol',
        smiles: 'C(CN)C(=O)O',
        issnEvidenceTier: 'مستوى أ (Tier A - منظم حموضة العضلات)',
        mechanismAr: 'الحمض الأميني المحدد لمعدل إنتاج الكارنوزين العضلي (Carnosine)، الذي يعمل كدارئ هيدروجيني (Buffer) لمعادلة حامضية اللاكتيك في التمارين من 60 إلى 240 ثانية.',
        clinicalDoseAr: '3.2 إلى 6.4 جرام يومياً مقسمة على جرعات صغيرة لتجنب الشعور بوخز الجلد المؤقت (Paresthesia).',
        safetyAr: 'آمن تماماً، والوخز الجلدي ظاهرة فسيولوجية عابرة غير ضارة.',
      },
      citrulline: {
        arName: 'إل-سيترولين مالات',
        enName: 'L-Citrulline Malate',
        cid: 9750,
        formula: 'C6H13N3O3',
        weight: '175.19 g/mol',
        smiles: 'C(CC(C(=O)O)N)CNC(=O)N',
        issnEvidenceTier: 'مستوى أ/ب (محفز تدفق الدم وأكسيد النيتريك)',
        mechanismAr: 'يتحول في الكلى إلى إل-أرجينين بفاعلية تفوق الأرجينين الفموي، مما يحفز إنزيم eNOS لإنتاج أكسيد النيتريك (NO) وتوسيع الأوعية وضخ الدم للعضلات (Muscle Pump).',
        clinicalDoseAr: '6 إلى 8 جرام سيترولين مالات (بنسبة 2:1) قبل التمرين بـ 45 دقيقة.',
        safetyAr: 'ممتاز التحمل المعوي ولا يسبب اضطرابات المعدة الشائعة مع الأرجينين.',
      },
      leucine: {
        arName: 'إل-لوسين (المحفز الحيوي)',
        enName: 'L-Leucine',
        cid: 6106,
        formula: 'C6H13NO2',
        weight: '131.17 g/mol',
        smiles: 'CC(C)CC(C(=O)O)N',
        issnEvidenceTier: 'مستوى أ (المفتاح الجزيئي لتخليق البروتين MPS)',
        mechanismAr: 'يرتبط بإنزيم Sestrin2 لتحفيز مسار Rag GTPases ومن ثم تفعيل mTORC1، وهو الإشارة الجزيئية الأساسية لبدء عملية بناء الألياف العضلية.',
        clinicalDoseAr: '2.5 إلى 3.5 جرام لكل وجبة (موجودة طبيعياً في 150 جم دجاج أو 4 بيضات أو 120 جم جبنة قريش).',
        safetyAr: 'حمض أميني أساسي طبيعي في البروتين الغذائي.',
      },
    };

    const localMatch = SPORTS_BIOSCIENCE_DATA[queryTerm];

    // Try live PubChem PUG REST API with 3s timeout
    try {
      const pubChemUrl = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encodeURIComponent(queryTerm)}/property/MolecularFormula,MolecularWeight,CanonicalSMILES,InChIKey,XLogP,TPSA/JSON`;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000);

      const pubchemRes = await fetch(pubChemUrl, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (pubchemRes.ok) {
        const pData = await pubchemRes.json();
        const props = pData?.PropertyTable?.Properties?.[0];
        if (props) {
          const cid = props.CID;
          return res.json({
            success: true,
            source: 'PubChem PUG REST (Live API)',
            compound: {
              name: queryTerm,
              arName: localMatch?.arName || queryTerm,
              enName: localMatch?.enName || props.Title || queryTerm,
              cid,
              formula: props.MolecularFormula || localMatch?.formula || '',
              weight: props.MolecularWeight ? `${props.MolecularWeight} g/mol` : localMatch?.weight,
              smiles: props.CanonicalSMILES || localMatch?.smiles || '',
              inchikey: props.InChIKey || '',
              imageUrl: `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/${cid}/PNG?image_size=300x300`,
              mechanismAr: localMatch?.mechanismAr || 'يعمل كمركب نشط بيولوجياً في التمثيل الغذائي العضلي ومسارات إنتاج الطاقة.',
              clinicalDoseAr: localMatch?.clinicalDoseAr || 'يحدد بناءً على وزن الجسم ونوع النشاط الرياضي.',
              safetyAr: localMatch?.safetyAr || 'مركب معتمد ومدرج في قاعدة بيانات PubChem العالمية للمركبات الكيميائية.',
              issnEvidenceTier: localMatch?.issnEvidenceTier || 'أبحاث ودراسات بيوكيميائية منشورة',
            },
          });
        }
      }
    } catch (e: any) {
      console.warn('PubChem live fetch fallback:', e.message);
    }

    // Return rich local scientific match or fallback
    if (localMatch) {
      return res.json({
        success: true,
        source: 'PubChem Bioscience Knowledge Base',
        compound: {
          name: queryTerm,
          ...localMatch,
          imageUrl: `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/${localMatch.cid}/PNG?image_size=300x300`,
        },
      });
    }

    // Generic fallback for any other compound
    return res.json({
      success: true,
      source: 'PubChem Sports Bioscience Index',
      compound: {
        name: queryTerm,
        arName: queryTerm,
        enName: queryTerm,
        cid: 586,
        formula: 'مركب حيوي نشط',
        weight: 'متغير',
        smiles: 'N/A',
        imageUrl: `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/586/PNG?image_size=300x300`,
        mechanismAr: 'يتدخل في فسيولوجيا الخلايا العضلية ومسارات إنتاج الطاقة والاستشفاء.',
        clinicalDoseAr: 'استشر الجرعات الموصى بها طبياً لكل حالة.',
        safetyAr: 'مركب مفحوص ومدرج في السجلات الحيوية.',
        issnEvidenceTier: 'بيانات علمية بيوكيميائية',
      },
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// 2. PubMed Biomedical & Sports Research Search Endpoint
app.get('/api/science/pubmed-search', async (req: Request, res: Response) => {
  try {
    const query = String(req.query.query || 'creatine muscle hypertrophy')
      .replace(/[\r\n\t<>]/g, ' ')
      .trim()
      .slice(0, 160) || 'creatine muscle hypertrophy';

    // High quality curated peer-reviewed papers for sports science
    const CURATED_PUBMED_PAPERS = [
      {
        pmid: '28615996',
        title: 'International Society of Sports Nutrition position stand: safety and efficacy of creatine supplementation in exercise, sport, and medicine',
        journal: 'J Int Soc Sports Nutr',
        pubdate: '2017',
        authors: 'Kreider RB, Kalman DS, Antonio J, et al.',
        doi: '10.1186/s12970-017-0173-z',
        pubmedUrl: 'https://pubmed.ncbi.nlm.nih.gov/28615996/',
        keyFindingAr: 'الكرياتين مونوهيدرات هو المكمل الغذائي الأكثر فاعلية المتاح حالياً لزيادة القدرة على أداء التمارين عالية الكثافة والكتلة العضلية اللادهنية.',
      },
      {
        pmid: '29497576',
        title: 'Effects of protein supplement timing with respect to exercise on muscle hypertrophy: a systematic review and meta-analysis',
        journal: 'Br J Sports Med',
        pubdate: '2018',
        authors: 'Schoenfeld BJ, Aragon AA, Krieger JW.',
        doi: '10.1136/bjsports-2017-097608',
        pubmedUrl: 'https://pubmed.ncbi.nlm.nih.gov/29497576/',
        keyFindingAr: 'إجمالي كمية البروتين اليومية (1.6 - 2.2 جم/كجم) هو العامل الحاسم للبناء العضلي، بينما نافذة التوقيت بعد التمرين أكثر مرونة مما كان يُعتقد سابقاً.',
      },
      {
        pmid: '34301763',
        title: 'International Society of Sports Nutrition Position Stand: nutritional considerations for exercise performance and recovery',
        journal: 'J Int Soc Sports Nutr',
        pubdate: '2021',
        authors: 'Kerksick CM, Wilborn CD, Roberts MD, et al.',
        doi: '10.1186/s12970-021-00438-6',
        pubmedUrl: 'https://pubmed.ncbi.nlm.nih.gov/34301763/',
        keyFindingAr: 'الترطيب الدقيق والتوازن الإلكتروليتي قبل التمرين يمنع تراجع القوة العضلية والانخفاض الحاد في حجم البلازما الدموية.',
      },
    ];

    // Try live NCBI E-utilities if possible (3s timeout)
    try {
      const esearchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term=${encodeURIComponent(query)}&retmode=json&retmax=4&tool=FekraAI&email=fouda120691@gmail.com`;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);

      const esearchRes = await fetch(esearchUrl, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (esearchRes.ok) {
        const searchJson = await esearchRes.json();
        const idlist: string[] = searchJson?.esearchresult?.idlist || [];

        if (idlist.length > 0) {
          const esummaryUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id=${idlist.join(',')}&retmode=json&tool=FekraAI&email=fouda120691@gmail.com`;
          const esummaryRes = await fetch(esummaryUrl);

          if (esummaryRes.ok) {
            const summaryJson = await esummaryRes.json();
            const result = summaryJson?.result || {};
            const papers = idlist
              .map((id) => {
                const doc = result[id];
                if (!doc) return null;
                const authorNames = Array.isArray(doc.authors)
                  ? doc.authors.slice(0, 3).map((a: any) => a.name).join(', ') + (doc.authors.length > 3 ? ' et al.' : '')
                  : 'Researchers';
                return {
                  pmid: id,
                  title: doc.title || 'دراسة سريرية في العلوم الرياضية',
                  journal: doc.source || 'PubMed Journal',
                  pubdate: doc.pubdate || 'حديث',
                  authors: authorNames,
                  pubmedUrl: `https://pubmed.ncbi.nlm.nih.gov/${id}/`,
                  keyFindingAr: 'بحث منشور ومفهرس في المكتبة الوطنية للطب NCBI PubMed.',
                };
              })
              .filter(Boolean);

            if (papers.length > 0) {
              return res.json({
                success: true,
                source: 'NCBI PubMed Entrez API (Live Search)',
                query,
                papers,
              });
            }
          }
        }
      }
    } catch (e: any) {
      console.warn('NCBI PubMed live fetch fallback:', e.message);
    }

    // High quality curated peer-reviewed response
    return res.json({
      success: true,
      source: 'PubMed Peer-Reviewed Scientific Archive',
      query,
      papers: CURATED_PUBMED_PAPERS,
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// Explicit catch-all for unmatched /api routes to prevent Vite SPA from returning index.html
app.all('/api/*', (req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: `API route not found: ${req.method} ${req.path}`,
  });
});

// JSON error middleware for API routes
app.use((err: any, req: Request, res: Response, next: any) => {
  if (req.path.startsWith('/api')) {
    console.warn('Express API notice:', err?.message || err);
    return res.status(err.status || 500).json({
      success: false,
      error: err.message || 'Internal server error',
    });
  }
  next(err);
});

// Setup Vite in Dev or serve static in Prod
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, () => {
    console.log(`فورمة FORMA Server running on port ${PORT}`);
  });
}

// On Vercel the app is exported as a serverless function (api/index.js,
// bundled from this file at build time) and must not listen or mount Vite.
// Locally / on Render / Railway, `npm start` boots the long-lived server.
if (!process.env.VERCEL) {
  startServer();
}

// Vercel's rewrite (/api/(.*) -> /api/index.js) does not guarantee the
// function sees the client's exact path: live, requests arrived with a
// mangled path (e.g. a doubled leading slash, //api/coach/chat) that
// matched no Express route — not even the /api/* JSON catch-all — and
// fell through to Express's default HTML 404, while the identical
// bundle invoked locally with the clean path worked. Normalize the
// path back to the canonical /api/... form before Express routing.
// Only applied to the exported Vercel handler; `npm start` (local /
// Render) serves `app` directly and is unaffected.
function normalizeVercelRequestUrl(req: Request): void {
  let url = req.url || '/';
  // Absolute-form request target (proxy style) -> origin-form.
  if (/^https?:\/\//i.test(url)) {
    try {
      const parsed = new URL(url);
      url = parsed.pathname + parsed.search;
    } catch {
      /* keep original */
    }
  }
  const qIndex = url.indexOf('?');
  let pathname = qIndex >= 0 ? url.slice(0, qIndex) : url;
  const search = qIndex >= 0 ? url.slice(qIndex) : '';

  // If Vercel handed us only the function path, recover the original
  // client path from its forwarding headers when present.
  if (pathname === '/api/index.js' || pathname === '/api' || pathname === '/api/') {
    const original =
      req.headers['x-matched-path'] ||
      req.headers['x-vercel-original-path'] ||
      req.headers['x-original-path'];
    if (typeof original === 'string' && original.startsWith('/api/')) {
      pathname = original.split('?')[0];
    }
  }

  pathname = pathname.replace(/%2f/gi, '/').replace(/\/{2,}/g, '/');
  if (pathname.startsWith('/api/index.js/')) {
    pathname = pathname.slice('/api/index.js'.length);
    if (!pathname.startsWith('/api/')) pathname = '/api' + pathname;
  } else if (
    !pathname.startsWith('/api/') &&
    /^\/(security|coach|gemini|science)\//.test(pathname)
  ) {
    // Function mount stripped the /api prefix; restore it.
    pathname = '/api' + pathname;
  }
  req.url = pathname + search;
}

export default function handler(req: Request, res: Response) {
  if (process.env.VERCEL) {
    normalizeVercelRequestUrl(req);
  }
  return app(req, res);
}
