/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const ADMIN_EMAIL = 'fouda120691@gmail.com';
export const FREE_DAILY_AI_LIMIT = 0;
export const FREE_MEAL_ALTERNATIVES_LIMIT = 2;
export const FREE_VAULT_COMMANDS_LIMIT = 0;

export type UserRole = 'member' | 'admin' | 'super_admin';
export type AccountStatus = 'active' | 'suspended';
export type SubscriptionTier = 'free' | 'pro' | 'vip';
export type SubscriptionStatus = 'active' | 'trial' | 'expired' | 'canceled';
export type BillingCycle = 'monthly' | 'quarterly' | 'yearly';
export type PaymentMethod = 'instapay' | 'vodafone_cash' | 'bank_transfer' | 'trial_request';
export type SubscriptionRequestStatus = 'pending' | 'approved' | 'rejected';

export type GatedFeature =
  | 'ai_chat'
  | 'vault_commands'
  | 'meal_alternatives_full'
  | 'bioscience_lab'
  | 'strength_analytics'
  | 'rest_timer'
  | 'macro_calculator';

export interface SubscriptionPlanConfig {
  id: SubscriptionTier;
  nameAr: string;
  taglineAr: string;
  monthlyPriceEGP: number;
  quarterlyPriceEGP: number;
  yearlyPriceEGP: number;
  badgeText: string;
  highlighted?: boolean;
  featuresAr: string[];
  limitsAr: string[];
}

export const SUBSCRIPTION_PLANS: Record<SubscriptionTier, SubscriptionPlanConfig> = {
  free: {
    id: 'free',
    nameAr: 'الباقة المجانية',
    taglineAr: 'بداية ذكية لتنظيم يومك الرياضي والغذائي',
    monthlyPriceEGP: 0,
    quarterlyPriceEGP: 0,
    yearlyPriceEGP: 0,
    badgeText: 'مجانية',
    featuresAr: [
      'خطة الدايت المصري الأساسية (وجبتان في كل قسم)',
      'متابعة شرب المياه اليومي والنوم والتمارين الأساسية',
      'بديلان مصريان لكل وجبة و3 تمارين من كل قائمة (جيم/منزل)',
      'تحديات الأسبوع الرياضية ومتابعة الماء والنوم',
    ],
    limitsAr: [
      'كوتش فورمة FORMA الذكي وحاسبة السعرات والماكروز لباقتي Pro و VIP',
      '5 وجبات في كل قسم و7 تمارين من كل قائمة لباقة Pro',
      'كل الوجبات والتمارين الـ 10 ومؤقت الراحة وسجل الأوزان وتطور القوة لباقة VIP',
      'مختبر العلوم الحيوية (PubChem & PubMed) لباقة VIP',
    ],
  },
  pro: {
    id: 'pro',
    nameAr: 'باقة Pro الاحترافية',
    taglineAr: 'مثالية للالتزام الكامل وبناء العضلات أو التنشيف السريع',
    monthlyPriceEGP: 149,
    quarterlyPriceEGP: 399,
    yearlyPriceEGP: 1399,
    badgeText: 'الأكثر اختياراً',
    highlighted: true,
    featuresAr: [
      'محادثات غير محدودة مع كوتش فورمة FORMA الذكي',
      'خزنة الـ 10 أوامر الاحترافية كاملة للدايت والتمارين',
      '5 وجبات و5 بدائل مصرية في كل قسم + حاسبة السعرات والماكروز',
      '7 تمارين من كل قائمة (جيم ومنزل)',
    ],
    limitsAr: [
      'كل الوجبات والتمارين الـ 10 ومؤقت الراحة وسجل الأوزان وتطور القوة ومختبر العلوم الحيوية لباقة VIP',
    ],
  },
  vip: {
    id: 'vip',
    nameAr: 'باقة VIP النخبة',
    taglineAr: 'أعلى مستوى من التخصيص العلمي والمتابعة الفردية',
    monthlyPriceEGP: 249,
    quarterlyPriceEGP: 649,
    yearlyPriceEGP: 2199,
    badgeText: 'النخبة VIP',
    featuresAr: [
      'جميع مزايا باقة Pro بلا قيود: كل الوجبات و10 تمارين جيم + 10 منزل',
      'مؤقت الراحة التفاعلي بين المجموعات',
      'سجل الأوزان وتطور القوة (1RM & PRs) والرسوم البيانية',
      'دخول كامل لمختبر العلوم الحيوية (PubChem & PubMed)',
      'أولوية تفعيل وتجديد فوري مع متابعة الإدارة المباشرة',
      'وصول مبكر لجميع الميزات والتحليلات العلمية الجديدة',
    ],
    limitsAr: [],
  },
};

export interface SubscriptionProfileLike {
  email?: string | null;
  role?: UserRole;
  accountStatus?: AccountStatus;
  subscriptionTier?: SubscriptionTier;
  subscriptionStatus?: SubscriptionStatus;
  subscriptionPlanId?: string | null;
  subscriptionExpiresAt?: string | null;
}

export interface MemberRecordSummary extends SubscriptionProfileLike {
  userId: string;
  displayName: string;
  email: string;
  phone?: string;
  goal?: string;
  weightKg?: number;
  createdAt?: string;
  updatedAt?: string;
  lastLoginAt?: string;
}

export interface SubscriptionRequestRecord {
  requestId: string;
  userId: string;
  userEmail: string;
  userName: string;
  requestedTier: 'pro' | 'vip';
  billingCycle: BillingCycle;
  durationDays: number;
  amountEGP: number;
  paymentMethod: PaymentMethod;
  paymentReference: string;
  contactPhone: string;
  notes?: string;
  status: SubscriptionRequestStatus;
  adminNote?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface FeatureAccessResult {
  allowed: boolean;
  effectiveTier: SubscriptionTier;
  reason?: string;
  requiredTier?: SubscriptionTier;
  remainingFreeQuota?: number;
}

export function normalizeEmail(email?: string | null): string {
  return (email || '').trim().toLowerCase();
}

export function isAdminEmail(email?: string | null): boolean {
  return normalizeEmail(email) === ADMIN_EMAIL;
}

/** The app owner (bootstrap super admin) — the only email that can grant/revoke admin roles. */
export function isSuperAdminEmail(email?: string | null): boolean {
  return normalizeEmail(email) === ADMIN_EMAIL;
}

export function isSuperAdminUser(
  profile?: { role?: UserRole; email?: string | null } | null,
  authEmail?: string | null,
  emailVerified: boolean = true
): boolean {
  if (!emailVerified) return false;
  if (isSuperAdminEmail(authEmail)) return true;
  if (profile?.role === 'super_admin') return true;
  return false;
}

export function isAdminUser(
  profile?: { role?: UserRole; email?: string | null } | null,
  authEmail?: string | null,
  emailVerified: boolean = true
): boolean {
  if (emailVerified && isAdminEmail(authEmail)) {
    return true;
  }
  if (profile && (profile.role === 'admin' || profile.role === 'super_admin') && emailVerified) {
    return true;
  }
  return false;
}

export function getCycleDurationDays(cycle: BillingCycle): number {
  switch (cycle) {
    case 'monthly':
      return 30;
    case 'quarterly':
      return 90;
    case 'yearly':
      return 365;
  }
}

export function getPlanPriceEGP(tier: 'pro' | 'vip', cycle: BillingCycle): number {
  const plan = SUBSCRIPTION_PLANS[tier];
  if (cycle === 'monthly') return plan.monthlyPriceEGP;
  if (cycle === 'quarterly') return plan.quarterlyPriceEGP;
  return plan.yearlyPriceEGP;
}

/**
 * Super-admin-editable plan prices & payment details, stored in Firestore
 * collection `appSettings`, document `plans`. When the doc is missing or the
 * app is offline, callers fall back to SUBSCRIPTION_PLANS constants.
 */
export interface AppPlansSettings {
  proMonthly: number;
  proQuarterly: number;
  proYearly: number;
  vipMonthly: number;
  vipQuarterly: number;
  vipYearly: number;
  instapayNumber: string;
  vodafoneCashNumber: string;
  bankAccount: string;
  updatedAt?: string | null;
  updatedBy?: string | null;
}

export const DEFAULT_APP_PLANS_SETTINGS: AppPlansSettings = {
  proMonthly: SUBSCRIPTION_PLANS.pro.monthlyPriceEGP,
  proQuarterly: SUBSCRIPTION_PLANS.pro.quarterlyPriceEGP,
  proYearly: SUBSCRIPTION_PLANS.pro.yearlyPriceEGP,
  vipMonthly: SUBSCRIPTION_PLANS.vip.monthlyPriceEGP,
  vipQuarterly: SUBSCRIPTION_PLANS.vip.quarterlyPriceEGP,
  vipYearly: SUBSCRIPTION_PLANS.vip.yearlyPriceEGP,
  instapayNumber: '',
  vodafoneCashNumber: '',
  bankAccount: '',
};

export function getEffectivePlanPriceEGP(
  tier: 'pro' | 'vip',
  cycle: BillingCycle,
  settings?: AppPlansSettings | null
): number {
  if (!settings) return getPlanPriceEGP(tier, cycle);
  const pick = (monthly: number, quarterly: number, yearly: number): number => {
    const value = cycle === 'monthly' ? monthly : cycle === 'quarterly' ? quarterly : yearly;
    return typeof value === 'number' && Number.isFinite(value) && value >= 0
      ? value
      : getPlanPriceEGP(tier, cycle);
  };
  if (tier === 'pro') return pick(settings.proMonthly, settings.proQuarterly, settings.proYearly);
  return pick(settings.vipMonthly, settings.vipQuarterly, settings.vipYearly);
}

export function normalizeAppPlansSettings(raw: Record<string, unknown>): AppPlansSettings {
  const num = (key: keyof AppPlansSettings, fallback: number): number => {
    const v = raw[key];
    return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100000 ? v : fallback;
  };
  const str = (key: keyof AppPlansSettings): string => {
    const v = raw[key];
    return typeof v === 'string' ? v.slice(0, 200) : '';
  };
  return {
    proMonthly: num('proMonthly', DEFAULT_APP_PLANS_SETTINGS.proMonthly),
    proQuarterly: num('proQuarterly', DEFAULT_APP_PLANS_SETTINGS.proQuarterly),
    proYearly: num('proYearly', DEFAULT_APP_PLANS_SETTINGS.proYearly),
    vipMonthly: num('vipMonthly', DEFAULT_APP_PLANS_SETTINGS.vipMonthly),
    vipQuarterly: num('vipQuarterly', DEFAULT_APP_PLANS_SETTINGS.vipQuarterly),
    vipYearly: num('vipYearly', DEFAULT_APP_PLANS_SETTINGS.vipYearly),
    instapayNumber: str('instapayNumber'),
    vodafoneCashNumber: str('vodafoneCashNumber'),
    bankAccount: str('bankAccount'),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
    updatedBy: typeof raw.updatedBy === 'string' ? raw.updatedBy : null,
  };
}

export function getDaysRemaining(
  expiresAt?: string | null,
  nowMs: number = Date.now()
): number | null {
  if (!expiresAt) return null;
  const expiryTime = Date.parse(expiresAt);
  if (Number.isNaN(expiryTime)) return null;
  const diffMs = expiryTime - nowMs;
  if (diffMs <= 0) return 0;
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function isSubscriptionActive(
  profile?: SubscriptionProfileLike | null,
  nowMs: number = Date.now()
): boolean {
  if (!profile) return false;
  if (profile.accountStatus === 'suspended') return false;
  if (profile.role === 'admin' || profile.role === 'super_admin' || isAdminEmail(profile.email)) return true;

  const tier = profile.subscriptionTier || 'free';
  if (tier === 'free') return false;

  const status = profile.subscriptionStatus || 'active';
  if (status !== 'active' && status !== 'trial') return false;

  if (!profile.subscriptionExpiresAt) return true;
  const expiryMs = Date.parse(profile.subscriptionExpiresAt);
  if (Number.isNaN(expiryMs)) return false;
  return expiryMs > nowMs;
}

export function getEffectiveTier(
  profile?: SubscriptionProfileLike | null,
  nowMs: number = Date.now()
): SubscriptionTier {
  if (!profile) return 'free';
  if (profile.accountStatus === 'suspended') return 'free';
  if (profile.role === 'admin' || profile.role === 'super_admin' || isAdminEmail(profile.email)) return 'vip';

  const tier = profile.subscriptionTier || 'free';
  if (tier === 'free') return 'free';

  return isSubscriptionActive(profile, nowMs) ? tier : 'free';
}

export function canAccessFeature(
  profile: SubscriptionProfileLike | null | undefined,
  feature: GatedFeature,
  dailyAiCount: number = 0,
  nowMs: number = Date.now()
): FeatureAccessResult {
  if (profile?.accountStatus === 'suspended') {
    return {
      allowed: false,
      effectiveTier: 'free',
      reason: 'تم تعليق هذا الحساب مؤقتاً من قِبل الإدارة. تواصل مع الدعم لإعادة التفعيل.',
    };
  }

  const effectiveTier = getEffectiveTier(profile, nowMs);

  if (effectiveTier === 'vip') {
    return { allowed: true, effectiveTier };
  }

  if (feature === 'rest_timer') {
    return {
      allowed: false,
      effectiveTier,
      requiredTier: 'vip',
      reason: 'مؤقت الراحة التفاعلي بين المجموعات متاح لمشتركي باقة VIP النخبة فقط.',
    };
  }

  if (feature === 'strength_analytics') {
    return {
      allowed: false,
      effectiveTier,
      requiredTier: 'vip',
      reason: 'سجل الأوزان وتطور القوة (1RM & PRs) والرسوم البيانية متاح لمشتركي باقة VIP النخبة فقط.',
    };
  }

  if (feature === 'bioscience_lab') {
    return {
      allowed: false,
      effectiveTier,
      requiredTier: 'vip',
      reason: 'مختبر العلوم الحيوية (PubChem & PubMed) متاح لمشتركي باقة VIP النخبة.',
    };
  }

  if (effectiveTier === 'pro') {
    return { allowed: true, effectiveTier };
  }

  // Free tier rules (AI tools are exclusively for Pro & VIP)
  if (feature === 'ai_chat') {
    return {
      allowed: false,
      effectiveTier: 'free',
      requiredTier: 'pro',
      remainingFreeQuota: 0,
      reason: 'كوتش فورمة FORMA الذكي متاح لمشتركي باقة Pro الاحترافية و VIP النخبة فقط.',
    };
  }

  if (feature === 'meal_alternatives_full') {
    return {
      allowed: false,
      effectiveTier: 'free',
      requiredTier: 'pro',
      reason: `الباقة المجانية تتيح أول بديلين فقط لكل وجبة. قم بالترقية إلى Pro لفتح جميع الـ 5 بدائل المصرية والمقارنة الكاملة.`,
    };
  }

  if (feature === 'vault_commands') {
    return {
      allowed: false,
      effectiveTier: 'free',
      requiredTier: 'pro',
      reason: 'خزنة الـ 10 أوامر الاحترافية وأدوات الذكاء الاصطناعي متاحة لمشتركي باقة Pro الاحترافية و VIP النخبة فقط.',
    };
  }

  if (feature === 'macro_calculator') {
    return {
      allowed: false,
      effectiveTier: 'free',
      requiredTier: 'pro',
      reason: 'حاسبة الماكروز والسعرات التفاعلية متاحة لمشتركي باقة Pro الاحترافية و VIP النخبة فقط.',
    };
  }


  return { allowed: true, effectiveTier };
}

export function getMaxUnlockedAlternatives(tier: SubscriptionTier): number {
  return tier === 'free' ? FREE_MEAL_ALTERNATIVES_LIMIT : 5;
}

export function isMealAlternativeUnlocked(tier: SubscriptionTier, indexZeroBased: number): boolean {
  if (tier === 'pro' || tier === 'vip') return true;
  return indexZeroBased >= 0 && indexZeroBased < FREE_MEAL_ALTERNATIVES_LIMIT;
}

/** Tier allowances (owner/super_admin resolves to vip, so full access). */
export function getMaxUnlockedExercises(tier: SubscriptionTier): number {
  return tier === 'vip' ? 10 : tier === 'pro' ? 7 : 3;
}

export function getMaxUnlockedMeals(tier: SubscriptionTier): number {
  return tier === 'vip' ? Number.POSITIVE_INFINITY : tier === 'pro' ? 5 : 2;
}

/** Which tier unlocks the item at this zero-based index, given free/pro allowances. */
export function requiredTierForIndex(
  indexZeroBased: number,
  freeAllowance: number,
  proAllowance: number
): 'pro' | 'vip' {
  return indexZeroBased < proAllowance ? 'pro' : 'vip';
}

export function isVaultCommandUnlocked(tier: SubscriptionTier, commandId?: number): boolean {
  if (tier === 'pro' || tier === 'vip') return true;
  if (FREE_VAULT_COMMANDS_LIMIT <= 0) return false;
  if (!commandId) return false;
  return commandId >= 1 && commandId <= FREE_VAULT_COMMANDS_LIMIT;
}

export function calculateExpiryIso(
  currentExpiryIso: string | null | undefined,
  daysToAdd: number,
  nowMs: number = Date.now()
): string {
  const safeDays = Math.max(1, Math.min(3650, Math.floor(daysToAdd)));
  let baseMs = nowMs;
  if (currentExpiryIso) {
    const parsed = Date.parse(currentExpiryIso);
    if (!Number.isNaN(parsed) && parsed > nowMs) {
      baseMs = parsed;
    }
  }
  return new Date(baseMs + safeDays * 24 * 60 * 60 * 1000).toISOString();
}

export interface AdminDashboardStats {
  totalMembers: number;
  activeSubscribers: number;
  proCount: number;
  vipCount: number;
  freeCount: number;
  suspendedCount: number;
  pendingRequests: number;
  estimatedMonthlyRevenueEGP: number;
}

export function calculateAdminStats(
  members: MemberRecordSummary[],
  requests: Pick<SubscriptionRequestRecord, 'status'>[],
  nowMs: number = Date.now()
): AdminDashboardStats {
  let proCount = 0;
  let vipCount = 0;
  let freeCount = 0;
  let suspendedCount = 0;

  for (const m of members) {
    if (m.accountStatus === 'suspended') {
      suspendedCount += 1;
      continue;
    }
    const isAdmin = m.role === 'admin' || m.role === 'super_admin' || isAdminEmail(m.email);
    const activePaid = !isAdmin && isSubscriptionActive(m, nowMs);
    if (activePaid && m.subscriptionTier === 'vip') {
      vipCount += 1;
    } else if (activePaid && m.subscriptionTier === 'pro') {
      proCount += 1;
    } else {
      freeCount += 1;
    }
  }

  const activeSubscribers = proCount + vipCount;
  const pendingRequests = requests.filter((r) => r.status === 'pending').length;
  const estimatedMonthlyRevenueEGP =
    proCount * SUBSCRIPTION_PLANS.pro.monthlyPriceEGP +
    vipCount * SUBSCRIPTION_PLANS.vip.monthlyPriceEGP;

  return {
    totalMembers: members.length,
    activeSubscribers,
    proCount,
    vipCount,
    freeCount,
    suspendedCount,
    pendingRequests,
    estimatedMonthlyRevenueEGP,
  };
}

/**
 * Strips any admin-controlled or immutable fields before a standard user profile save.
 * Guarantees normal members cannot attempt to overwrite role, accountStatus, or subscription fields.
 */
const ALLOWED_MEMBER_PROFILE_FIELDS = new Set([
  'displayName',
  'photoURL',
  'phone',
  'weightKg',
  'heightCm',
  'age',
  'gender',
  'activityLevel',
  'goal',
  'workoutDays',
  'location',
  'budgetEGP',
  'updatedAt',
  'lastLoginAt',
]);

export function sanitizeMemberProfileUpdate(
  input: Record<string, unknown>
): Record<string, unknown> {
  const sanitized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (ALLOWED_MEMBER_PROFILE_FIELDS.has(key) && value !== undefined) {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

export interface SubscriptionRequestInput {
  requestedTier: 'pro' | 'vip';
  billingCycle: BillingCycle;
  paymentMethod: PaymentMethod;
  paymentReference: string;
  contactPhone: string;
  notes?: string;
}

export interface ValidationResult<T> {
  valid: boolean;
  error?: string;
  value?: T;
}

export function validateSubscriptionRequestInput(
  input: SubscriptionRequestInput
): ValidationResult<{
  requestedTier: 'pro' | 'vip';
  billingCycle: BillingCycle;
  durationDays: number;
  amountEGP: number;
  paymentMethod: PaymentMethod;
  paymentReference: string;
  contactPhone: string;
  notes: string;
}> {
  if (input.requestedTier !== 'pro' && input.requestedTier !== 'vip') {
    return { valid: false, error: 'يرجى اختيار باقة صالحة (Pro أو VIP).' };
  }
  if (!['monthly', 'quarterly', 'yearly'].includes(input.billingCycle)) {
    return { valid: false, error: 'مدة الاشتراك غير صالحة.' };
  }
  if (!['instapay', 'vodafone_cash', 'bank_transfer', 'trial_request'].includes(input.paymentMethod)) {
    return { valid: false, error: 'وسيلة الدفع المختارة غير صالحة.' };
  }

  const phone = (input.contactPhone || '').trim();
  const reference = (input.paymentReference || '').trim();
  const notes = (input.notes || '').trim();

  if (phone.length < 8 || phone.length > 24 || !/^[0-9+\-\s()]+$/.test(phone)) {
    return { valid: false, error: 'يرجى إدخال رقم هاتف/واتساب صحيح للتواصل وتأكيد التفعيل.' };
  }

  if (input.paymentMethod !== 'trial_request' && reference.length < 3) {
    return { valid: false, error: 'يرجى إدخال رقم مرجع التحويل أو آخر 4 أرقام من المحفظة.' };
  }

  if (reference.length > 100) {
    return { valid: false, error: 'رقم المرجع طويل جداً (الحد الأقصى 100 حرف).' };
  }

  if (notes.length > 300) {
    return { valid: false, error: 'الملاحظات طويلة جداً (الحد الأقصى 300 حرف).' };
  }

  return {
    valid: true,
    value: {
      requestedTier: input.requestedTier,
      billingCycle: input.billingCycle,
      durationDays: getCycleDurationDays(input.billingCycle),
      amountEGP: getPlanPriceEGP(input.requestedTier, input.billingCycle),
      paymentMethod: input.paymentMethod,
      paymentReference: reference || 'طلب تفعيل تجريبي',
      contactPhone: phone,
      notes,
    },
  };
}

export function formatTierLabelAr(tier: SubscriptionTier): string {
  switch (tier) {
    case 'vip':
      return 'VIP النخبة';
    case 'pro':
      return 'Pro الاحترافية';
    default:
      return 'المجانية';
  }
}

export function formatPaymentMethodAr(method: PaymentMethod): string {
  switch (method) {
    case 'instapay':
      return 'إنستا باي (InstaPay)';
    case 'vodafone_cash':
      return 'فودافون كاش';
    case 'bank_transfer':
      return 'تحويل بنكي';
    case 'trial_request':
      return 'طلب تفعيل تجريبي';
  }
}

export function formatBillingCycleAr(cycle: BillingCycle): string {
  switch (cycle) {
    case 'monthly':
      return 'شهري (30 يوم)';
    case 'quarterly':
      return 'ربع سنوي (90 يوم)';
    case 'yearly':
      return 'سنوي (365 يوم)';
  }
}
