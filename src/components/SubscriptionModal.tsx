/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  Crown,
  X,
  Check,
  ShieldCheck,
  Sparkles,
  Clock,
  CreditCard,
  Send,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Zap,
  Lock,
} from 'lucide-react';
import {
  collection,
  doc,
  setDoc,
  query,
  where,
  onSnapshot,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, isOfflineError } from '../lib/firebase';
import { IS_PLAY_BUILD } from '../lib/distribution';
import { useAuth } from '../context/AuthContext';
import {
  SUBSCRIPTION_PLANS,
  AppPlansSettings,
  BillingCycle,
  PaymentMethod,
  SubscriptionTier,
  SubscriptionRequestRecord,
  getEffectivePlanPriceEGP,
  getCycleDurationDays,
  normalizeAppPlansSettings,
  validateSubscriptionRequestInput,
  formatTierLabelAr,
  formatPaymentMethodAr,
  formatBillingCycleAr,
} from '../utils/subscription';

interface SubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  highlightedFeatureMessage?: string | null;
}

const PREVIEW_REQUESTS_KEY = 'fekra_preview_sub_requests';

export const SubscriptionModal: React.FC<SubscriptionModalProps> = ({
  isOpen,
  onClose,
  highlightedFeatureMessage,
}) => {
  const { user, profile, isAdmin, effectiveTier, daysRemaining } = useAuth();

  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [selectedTier, setSelectedTier] = useState<'pro' | 'vip' | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('instapay');
  const [contactPhone, setContactPhone] = useState('');
  const [paymentReference, setPaymentReference] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [myRequests, setMyRequests] = useState<SubscriptionRequestRecord[]>([]);
  // Admin-managed prices & payment details (appSettings/plans); null = use built-in defaults
  const [plansSettings, setPlansSettings] = useState<AppPlansSettings | null>(null);

  // Subscribe to admin-managed plan prices (falls back to built-in prices when offline/missing)
  useEffect(() => {
    if (!isOpen || IS_PLAY_BUILD) return;
    const plansRef = doc(db, 'appSettings', 'plans');
    const unsub = onSnapshot(
      plansRef,
      (snap) => {
        if (snap.exists()) {
          setPlansSettings(normalizeAppPlansSettings(snap.data() as Record<string, unknown>));
        }
      },
      (err) => {
        if (!isOfflineError(err)) {
          console.warn('Could not load plan prices:', err);
        }
      }
    );
    return () => unsub();
  }, [isOpen]);

  // Subscribe to user's own subscription requests (strictly filtered by userId per Firestore Pillar 8)
  useEffect(() => {
    if (!isOpen || IS_PLAY_BUILD) return;

    if (!user) {
      // Demo preview fallback when running ?autostart=1 without live Firebase user
      try {
        const cached = localStorage.getItem(PREVIEW_REQUESTS_KEY);
        setMyRequests(cached ? JSON.parse(cached) : []);
      } catch {
        setMyRequests([]);
      }
      return;
    }

    const q = query(
      collection(db, 'subscriptionRequests'),
      where('userId', '==', user.uid)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as SubscriptionRequestRecord)
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        setMyRequests(list);
      },
      (err) => {
        if (!isOfflineError(err)) {
          console.warn('Could not load subscription requests:', err);
        }
      }
    );

    return () => unsub();
  }, [isOpen, user]);

  if (!isOpen) return null;

  const handleSelectPlan = (tier: 'pro' | 'vip') => {
    setSelectedTier(tier);
    setFormError(null);
    setFormSuccess(null);
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTier) return;
    setFormError(null);
    setFormSuccess(null);

    const validation = validateSubscriptionRequestInput({
      requestedTier: selectedTier,
      billingCycle,
      paymentMethod,
      paymentReference,
      contactPhone,
      notes,
    });

    if (!validation.valid || !validation.value) {
      setFormError(validation.error || 'يرجى التحقق من البيانات المدخلة.');
      return;
    }

    setSubmitting(true);
    const nowIso = new Date().toISOString();
    const requestId = `subreq_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const payload: SubscriptionRequestRecord = {
      requestId,
      userId: user?.uid || 'preview_member',
      userEmail: (user?.email || profile?.email || 'member@fekra-ai.local').toLowerCase(),
      userName: profile?.displayName || user?.displayName || 'عضو فورمة FORMA',
      requestedTier: validation.value.requestedTier,
      billingCycle: validation.value.billingCycle,
      durationDays: validation.value.durationDays,
      // Amount always follows the admin-managed price (or the built-in default)
      amountEGP: getEffectivePlanPriceEGP(
        validation.value.requestedTier,
        validation.value.billingCycle,
        plansSettings
      ),
      paymentMethod: validation.value.paymentMethod,
      paymentReference: validation.value.paymentReference,
      contactPhone: validation.value.contactPhone,
      status: 'pending',
      createdAt: nowIso,
      updatedAt: nowIso,
      ...(validation.value.notes ? { notes: validation.value.notes } : {}),
    };

    try {
      if (user) {
        const reqRef = doc(db, 'subscriptionRequests', requestId);
        await setDoc(reqRef, payload);
      } else {
        const nextList = [payload, ...myRequests];
        setMyRequests(nextList);
        try {
          localStorage.setItem(PREVIEW_REQUESTS_KEY, JSON.stringify(nextList));
        } catch {}
      }

      setFormSuccess(
        'تم إرسال طلب تفعيل اشتراكك بنجاح! سيقوم مسؤول التطبيق بمراجعته وتفعيل الباقة فوراً على حسابك.'
      );
      setPaymentReference('');
      setNotes('');
      setSelectedTier(null);
    } catch (err) {
      if (!isOfflineError(err)) {
        try {
          handleFirestoreError(err, OperationType.CREATE, `subscriptionRequests/${requestId}`);
        } catch {
          setFormError('تعذر إرسال الطلب بسبب قيود الصلاحيات. تأكد من تسجيل الدخول بحساب مؤكد.');
        }
      } else {
        setFormError('لا يوجد اتصال حالياً بقاعدة البيانات. حاول مرة أخرى عند توفر الإنترنت.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Google Play build: consumption-only. Show the current plan status and
  // nothing purchasable — no prices, payment details, or external purchase
  // direction (Play payments policy). Admin-activated plans still apply.
  if (IS_PLAY_BUILD) {
    return (
      <div
        className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-label="حالة اشتراكك في فورمة"
      >
        <div className="relative w-full max-w-md rounded-3xl bg-[#0D0D11] border border-orange-500/25 shadow-[0_30px_90px_rgba(0,0,0,0.9)] text-[#F8F7F4] p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-600 via-orange-500 to-amber-500 flex items-center justify-center border border-orange-300/30">
                <Crown className="w-5 h-5 text-white" />
              </div>
              <h2 className="text-lg font-black tracking-tight">اشتراكك في فورمة FORMA</h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="p-2 rounded-xl bg-[#16161B] hover:bg-red-950/60 text-stone-400 hover:text-white border border-white/[0.08] transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {highlightedFeatureMessage && (
            <div className="flex items-start gap-3 p-4 rounded-2xl bg-orange-950/40 border border-orange-500/40">
              <Lock className="w-5 h-5 text-orange-400 shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm text-orange-100 leading-relaxed">
                <span className="font-black text-orange-300 block mb-0.5">ميزة مخصصة للمشتركين</span>
                {highlightedFeatureMessage}
              </div>
            </div>
          )}

          <div className="p-4 rounded-2xl bg-[#121216] border border-white/[0.08] space-y-2">
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-5 h-5 text-orange-400" />
              <div>
                <div className="text-[11px] text-stone-400">باقتك الحالية</div>
                <div className="text-base font-black">{formatTierLabelAr(effectiveTier)}</div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Clock className="w-5 h-5 text-red-400" />
              <div className="text-sm font-bold">
                {isAdmin
                  ? 'مفعّلة دائماً (حساب الإدارة)'
                  : effectiveTier === 'free'
                  ? 'حساب مجاني نشط'
                  : daysRemaining !== null
                  ? `متبقي ${daysRemaining} يوم على انتهاء الباقة`
                  : 'باقة مفعّلة على حسابك'}
              </div>
            </div>
          </div>

          <p className="text-xs text-stone-400 leading-relaxed">
            لو باقتك مفعّلة على حسابك هتلاقي مزاياها شغالة هنا تلقائياً بعد تسجيل الدخول بنفس الحساب.
          </p>
        </div>
      </div>
    );
  }

  const plans: SubscriptionTier[] = ['free', 'pro', 'vip'];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="إدارة الاشتراك والترقية"
    >
      <div className="relative w-full max-w-5xl max-h-[92vh] overflow-y-auto rounded-3xl bg-[#0D0D11] border border-orange-500/25 shadow-[0_30px_90px_rgba(0,0,0,0.9)] text-[#F8F7F4]">
        {/* Sticky Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-5 sm:px-7 py-4 bg-[#0A0A0E]/95 backdrop-blur-xl border-b border-white/[0.08]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-600 via-orange-500 to-amber-500 flex items-center justify-center shadow-[0_6px_24px_rgba(132,204,22,0.45)] border border-orange-300/30">
              <Crown className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black tracking-tight text-[#F8F7F4]">
                باقات واشتراكات فورمة FORMA
              </h2>
              <p className="text-xs text-stone-400">
                تفعيل آمن وموثّق عبر لوحة الإدارة مع مزامنة فورية لحسابك
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة الاشتراكات"
            className="p-2 rounded-xl bg-[#16161B] hover:bg-red-950/60 text-stone-400 hover:text-white border border-white/[0.08] transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-7 space-y-6">
          {/* Feature Gate Notice (if triggered by a locked feature) */}
          {highlightedFeatureMessage && (
            <div className="flex items-start gap-3 p-4 rounded-2xl bg-gradient-to-r from-red-950/60 via-orange-950/40 to-[#141418] border border-orange-500/40">
              <Lock className="w-5 h-5 text-orange-400 shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm text-orange-100 leading-relaxed">
                <span className="font-black text-orange-300 block mb-0.5">ميزة مخصصة للمشتركين</span>
                {highlightedFeatureMessage}
              </div>
            </div>
          )}

          {/* Current Subscription Status Card */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 sm:p-5 rounded-2xl bg-[#121216] border border-white/[0.08]">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-orange-500/15 border border-orange-500/30 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 text-orange-400" />
              </div>
              <div>
                <div className="text-[11px] text-stone-400">باقتك الحالية</div>
                <div className="text-base font-black text-[#F8F7F4] flex items-center gap-2">
                  <span>{formatTierLabelAr(effectiveTier)}</span>
                  {isAdmin && (
                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-red-600/25 text-red-300 border border-red-500/40 font-bold">
                      صلاحية المالك
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-red-500/15 border border-red-500/30 flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5 text-red-400" />
              </div>
              <div>
                <div className="text-[11px] text-stone-400">حالة الصلاحية</div>
                <div className="text-sm font-bold text-[#F8F7F4]">
                  {isAdmin
                    ? 'مفعّلة دائماً (حساب الإدارة)'
                    : effectiveTier === 'free'
                    ? 'حساب مجاني نشط'
                    : daysRemaining !== null
                    ? `متبقي ${daysRemaining} يوم`
                    : 'اشتراك نشط'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
                {effectiveTier === 'free' ? (
                  <Lock className="w-5 h-5 text-orange-400" />
                ) : (
                  <Zap className="w-5 h-5 text-amber-400" />
                )}
              </div>
              <div>
                <div className="text-[11px] text-stone-400">أدوات الذكاء الاصطناعي</div>
                <div className="text-sm font-bold text-[#F8F7F4] tabular-nums">
                  {effectiveTier === 'free'
                    ? 'مقفولة (متاحة في Pro و VIP فقط)'
                    : 'مفتوحة بلا حدود ∞'}
                </div>
              </div>
            </div>
          </div>

          {/* Billing Cycle Selector */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-black text-[#F8F7F4]">اختر مدة الاشتراك المناسبة</h3>
              <p className="text-xs text-stone-400">أسعار بالجنيه المصري مع خصم تلقائي للمدد الأطول</p>
            </div>
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#141418] border border-white/[0.08]">
              {(['monthly', 'quarterly', 'yearly'] as BillingCycle[]).map((cycle) => (
                <button
                  key={cycle}
                  type="button"
                  onClick={() => setBillingCycle(cycle)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    billingCycle === cycle
                      ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white shadow'
                      : 'text-stone-400 hover:text-white'
                  }`}
                >
                  {cycle === 'monthly'
                    ? 'شهري'
                    : cycle === 'quarterly'
                    ? '3 شهور (وفر 11%)'
                    : 'سنوي (وفر 22%)'}
                </button>
              ))}
            </div>
          </div>

          {/* 3 Plan Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {plans.map((tierId) => {
              const plan = SUBSCRIPTION_PLANS[tierId];
              const price =
                tierId === 'free'
                  ? 0
                  : getEffectivePlanPriceEGP(tierId, billingCycle, plansSettings);
              const isCurrent = effectiveTier === tierId;
              const isSelected = selectedTier === tierId;

              return (
                <div
                  key={tierId}
                  className={`relative flex flex-col justify-between rounded-2xl p-5 border transition-all ${
                    plan.highlighted
                      ? 'bg-gradient-to-b from-[#1A1212] via-[#131114] to-[#101014] border-orange-500/50 shadow-[0_12px_40px_rgba(132,204,22,0.18)]'
                      : tierId === 'vip'
                      ? 'bg-gradient-to-b from-[#1B130F] via-[#131114] to-[#101014] border-red-500/40'
                      : 'bg-[#111115] border-white/[0.08]'
                  } ${isSelected ? 'ring-2 ring-orange-400' : ''}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <h4 className="text-base font-black text-[#F8F7F4]">{plan.nameAr}</h4>
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-md border ${
                          tierId === 'vip'
                            ? 'bg-red-500/20 text-red-300 border-red-500/40'
                            : tierId === 'pro'
                            ? 'bg-orange-500/20 text-orange-300 border-orange-500/40'
                            : 'bg-white/[0.05] text-stone-400 border-white/[0.08]'
                        }`}
                      >
                        {plan.badgeText}
                      </span>
                    </div>

                    <p className="text-xs text-stone-400 mb-4 leading-relaxed">{plan.taglineAr}</p>

                    <div className="flex items-baseline gap-1.5 mb-5">
                      <span className="text-3xl font-black text-[#F8F7F4] tabular-nums">
                        {price}
                      </span>
                      <span className="text-xs font-bold text-orange-400">ج.م</span>
                      <span className="text-[11px] text-stone-500">
                        / {tierId === 'free' ? 'للأبد' : formatBillingCycleAr(billingCycle)}
                      </span>
                    </div>

                    <ul className="space-y-2.5 text-xs mb-5">
                      {plan.featuresAr.map((feat, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-stone-200">
                          <Check className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                      {plan.limitsAr.map((lim, idx) => (
                        <li key={`lim-${idx}`} className="flex items-start gap-2 text-stone-500">
                          <X className="w-4 h-4 text-stone-600 shrink-0 mt-0.5" />
                          <span>{lim}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {tierId === 'free' ? (
                    <div className="w-full py-2.5 px-4 rounded-xl bg-[#18181D] border border-white/[0.07] text-center text-xs font-bold text-stone-400">
                      {isCurrent ? 'باقتك الحالية' : 'الباقة الأساسية'}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSelectPlan(tierId)}
                      className={`w-full py-2.5 px-4 rounded-xl font-black text-xs sm:text-sm transition cursor-pointer flex items-center justify-center gap-2 ${
                        tierId === 'pro'
                          ? 'bg-gradient-to-r from-red-600 via-orange-600 to-amber-500 hover:from-red-500 hover:to-amber-400 text-white shadow-[0_6px_20px_rgba(132,204,22,0.35)]'
                          : 'bg-gradient-to-r from-red-700 to-red-600 hover:from-red-600 hover:to-orange-600 text-white border border-red-400/30 shadow-[0_6px_20px_rgba(101,163,13,0.35)]'
                      }`}
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>
                        {isCurrent
                          ? `تجديد / تمديد ${formatTierLabelAr(tierId)}`
                          : `طلب تفعيل ${formatTierLabelAr(tierId)}`}
                      </span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Feedback messages */}
          {formError && (
            <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-red-950/60 border border-red-500/40 text-xs text-red-200">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {formSuccess && (
            <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-xs text-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{formSuccess}</span>
            </div>
          )}

          {/* Subscription Activation Request Form */}
          {selectedTier && (
            <form
              onSubmit={handleSubmitRequest}
              className="p-5 rounded-2xl bg-[#131318] border border-orange-500/40 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-3">
                <div className="flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-orange-400" />
                  <h3 className="text-sm sm:text-base font-black text-[#F8F7F4]">
                    تأكيد طلب تفعيل {formatTierLabelAr(selectedTier)} —{' '}
                    <span className="text-orange-400 tabular-nums">
                      {getEffectivePlanPriceEGP(selectedTier, billingCycle, plansSettings)} ج.م
                    </span>
                  </h3>
                </div>
                <span className="text-[11px] text-stone-400">
                  المدة: {getCycleDurationDays(billingCycle)} يوم
                </span>
              </div>

              {/* Admin-managed payment details */}
              {(plansSettings?.instapayNumber ||
                plansSettings?.vodafoneCashNumber ||
                plansSettings?.bankAccount) && (
                <div className="p-3.5 rounded-xl bg-[#0B0B0E] border border-white/[0.08] text-xs space-y-1.5">
                  <div className="font-bold text-stone-300">
                    بيانات الدفع المعتمدة من الإدارة — حوّل المبلغ ثم أدخل رقم المرجع:
                  </div>
                  {plansSettings.instapayNumber && (
                    <div>
                      <span className="text-stone-500">إنستا باي: </span>
                      <span className="text-orange-300 font-mono font-bold" dir="ltr">
                        {plansSettings.instapayNumber}
                      </span>
                    </div>
                  )}
                  {plansSettings.vodafoneCashNumber && (
                    <div>
                      <span className="text-stone-500">فودافون كاش: </span>
                      <span className="text-orange-300 font-mono font-bold" dir="ltr">
                        {plansSettings.vodafoneCashNumber}
                      </span>
                    </div>
                  )}
                  {plansSettings.bankAccount && (
                    <div>
                      <span className="text-stone-500">تحويل بنكي: </span>
                      <span className="text-orange-300 font-bold">{plansSettings.bankAccount}</span>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-stone-300 mb-1.5">
                    وسيلة الدفع / التفعيل
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0B0E] border border-white/[0.1] text-sm text-[#F8F7F4] focus:outline-none focus:border-orange-500"
                  >
                    <option value="instapay">إنستا باي (InstaPay)</option>
                    <option value="vodafone_cash">فودافون كاش (Vodafone Cash)</option>
                    <option value="bank_transfer">تحويل بنكي</option>
                    <option value="trial_request">طلب تفعيل تجريبي من الإدارة</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-300 mb-1.5">
                    رقم الهاتف / الواتساب للتواصل
                  </label>
                  <input
                    type="tel"
                    required
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="مثال: 01012345678"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0B0E] border border-white/[0.1] text-sm text-[#F8F7F4] placeholder:text-stone-600 focus:outline-none focus:border-orange-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-300 mb-1.5">
                    {paymentMethod === 'trial_request'
                      ? 'سبب الطلب (اختياري)'
                      : 'رقم مرجع التحويل / آخر 4 أرقام من المحفظة'}
                  </label>
                  <input
                    type="text"
                    required={paymentMethod !== 'trial_request'}
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    placeholder={
                      paymentMethod === 'trial_request'
                        ? 'مثال: تجربة باقة Pro قبل الاشتراك السنوي'
                        : 'مثال: IPN-849201 أو 5678'
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0B0E] border border-white/[0.1] text-sm text-[#F8F7F4] placeholder:text-stone-600 focus:outline-none focus:border-orange-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-300 mb-1.5">
                    ملاحظات إضافية للإدارة (اختياري)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="أي تفاصيل إضافية تساعد في سرعة التفعيل"
                    maxLength={300}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0B0E] border border-white/[0.1] text-sm text-[#F8F7F4] placeholder:text-stone-600 focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedTier(null)}
                  className="px-4 py-2.5 rounded-xl bg-[#1A1A20] hover:bg-[#23232B] text-stone-300 text-xs font-bold transition cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-orange-500 hover:from-red-500 hover:to-orange-400 disabled:opacity-60 text-white text-xs sm:text-sm font-black shadow-[0_6px_22px_rgba(101,163,13,0.4)] transition cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>{submitting ? 'جاري الإرسال...' : 'إرسال طلب التفعيل للمراجعة'}</span>
                </button>
              </div>
            </form>
          )}

          {/* User's Previous Subscription Requests */}
          {myRequests.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-white/[0.07]">
              <h3 className="text-sm font-black text-[#F8F7F4]">سجل طلبات اشتراكك</h3>
              <div className="space-y-2">
                {myRequests.map((req) => (
                  <div
                    key={req.requestId}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 rounded-xl bg-[#111115] border border-white/[0.07] text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 font-bold text-[#F8F7F4]">
                        <span>{formatTierLabelAr(req.requestedTier)}</span>
                        <span className="text-stone-500">·</span>
                        <span className="text-orange-400 tabular-nums">{req.amountEGP} ج.م</span>
                        <span className="text-stone-500">·</span>
                        <span className="text-stone-400">{formatPaymentMethodAr(req.paymentMethod)}</span>
                      </div>
                      <div className="text-[11px] text-stone-500">
                        مرجع: {req.paymentReference} · بتاريخ{' '}
                        {new Date(req.createdAt).toLocaleDateString('ar-EG')}
                      </div>
                      {req.adminNote && (
                        <div className="text-[11px] text-orange-300 mt-1">
                          رد الإدارة: {req.adminNote}
                        </div>
                      )}
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold text-[11px] self-start sm:self-center ${
                        req.status === 'approved'
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                          : req.status === 'rejected'
                          ? 'bg-red-500/15 text-red-300 border border-red-500/35'
                          : 'bg-amber-500/15 text-amber-300 border border-amber-500/35'
                      }`}
                    >
                      {req.status === 'approved' ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>تم التفعيل</span>
                        </>
                      ) : req.status === 'rejected' ? (
                        <>
                          <XCircle className="w-3.5 h-3.5" />
                          <span>مرفوض</span>
                        </>
                      ) : (
                        <>
                          <Clock className="w-3.5 h-3.5" />
                          <span>قيد المراجعة</span>
                        </>
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
