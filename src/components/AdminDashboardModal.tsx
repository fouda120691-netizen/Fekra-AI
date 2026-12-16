/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Shield,
  Users,
  Crown,
  Clock,
  TrendingUp,
  Search,
  X,
  Check,
  CheckCircle2,
  XCircle,
  Ban,
  RefreshCw,
  FileText,
  Sparkles,
  AlertTriangle,
  CalendarPlus,
  Copy,
  LogOut,
  Megaphone,
  Phone,
  Share2,
  Tag,
  UserMinus,
  UserPlus,
  Wallet,
  Lock,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  collection,
  doc,
  onSnapshot,
  updateDoc,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, isOfflineError } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import {
  ADMIN_EMAIL,
  AppPlansSettings,
  DEFAULT_APP_PLANS_SETTINGS,
  MemberRecordSummary,
  SubscriptionRequestRecord,
  SubscriptionTier,
  calculateAdminStats,
  calculateExpiryIso,
  getDaysRemaining,
  isAdminEmail,
  normalizeAppPlansSettings,
  formatTierLabelAr,
  formatPaymentMethodAr,
  formatBillingCycleAr,
} from '../utils/subscription';
import { formatGoalLabel, Goal } from '../utils/fitness-calculator';
import { hasOwnerPassword, setOwnerPassword, verifyOwnerPassword } from '../utils/owner-access';

interface AdminLogRecord {
  logId: string;
  adminUid: string;
  adminEmail: string;
  action:
    | 'activate_subscription'
    | 'update_subscription'
    | 'approve_request'
    | 'reject_request'
    | 'suspend_member'
    | 'reactivate_member'
    | 'update_role'
    | 'update_plans';
  targetUserId: string;
  targetEmail?: string;
  summary: string;
  createdAt: string;
}

interface AdminDashboardModalProps {
  isOpen: boolean;
  onClose: () => void;
}

// Deterministic preview data used ONLY when running localhost ?autostart=admin without live Firebase Auth
function buildDevPreviewMembers(): MemberRecordSummary[] {
  const now = Date.now();
  return [
    {
      userId: 'admin_owner',
      displayName: 'أحمد فودة (المالك)',
      email: ADMIN_EMAIL,
      role: 'super_admin',
      accountStatus: 'active',
      subscriptionTier: 'vip',
      subscriptionStatus: 'active',
      goal: 'recomp',
      weightKg: 78,
      createdAt: new Date(now - 90 * 86400000).toISOString(),
      lastLoginAt: new Date(now - 600000).toISOString(),
    },
    {
      userId: 'member_karim',
      displayName: 'كريم محمود',
      email: 'karim.fit@example.com',
      role: 'member',
      accountStatus: 'active',
      subscriptionTier: 'pro',
      subscriptionStatus: 'active',
      subscriptionExpiresAt: new Date(now + 24 * 86400000).toISOString(),
      goal: 'muscle_gain',
      weightKg: 82,
      createdAt: new Date(now - 18 * 86400000).toISOString(),
      lastLoginAt: new Date(now - 3600000).toISOString(),
    },
    {
      userId: 'member_sara',
      displayName: 'سارة علي',
      email: 'sara.wellness@example.com',
      role: 'member',
      accountStatus: 'active',
      subscriptionTier: 'vip',
      subscriptionStatus: 'active',
      subscriptionExpiresAt: new Date(now + 75 * 86400000).toISOString(),
      goal: 'fat_loss',
      weightKg: 64,
      createdAt: new Date(now - 40 * 86400000).toISOString(),
      lastLoginAt: new Date(now - 7200000).toISOString(),
    },
    {
      userId: 'member_omar',
      displayName: 'عمر حسن',
      email: 'omar.gym@example.com',
      role: 'member',
      accountStatus: 'active',
      subscriptionTier: 'free',
      subscriptionStatus: 'active',
      goal: 'fat_loss',
      weightKg: 94,
      createdAt: new Date(now - 4 * 86400000).toISOString(),
      lastLoginAt: new Date(now - 1800000).toISOString(),
    },
  ];
}

function buildDevPreviewRequests(): SubscriptionRequestRecord[] {
  const nowIso = new Date().toISOString();
  return [
    {
      requestId: 'subreq_preview_01',
      userId: 'member_omar',
      userEmail: 'omar.gym@example.com',
      userName: 'عمر حسن',
      requestedTier: 'pro',
      billingCycle: 'monthly',
      durationDays: 30,
      amountEGP: 149,
      paymentMethod: 'instapay',
      paymentReference: 'IPN-774512',
      contactPhone: '01098765432',
      notes: 'تم التحويل عبر إنستا باي',
      status: 'pending',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

export const AdminDashboardModal: React.FC<AdminDashboardModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { user, isAdmin, isSuperAdmin, isDevAdminPreview } = useAuth();

  type AdminTab = 'members' | 'requests' | 'logs' | 'admins' | 'plans' | 'invite' | 'security';
  const [activeTab, setActiveTab] = useState<AdminTab>('members');
  const [members, setMembers] = useState<MemberRecordSummary[]>([]);
  const [requests, setRequests] = useState<SubscriptionRequestRecord[]>([]);
  const [logs, setLogs] = useState<AdminLogRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [tierFilter, setTierFilter] = useState<'all' | 'free' | 'pro' | 'vip' | 'suspended'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [adminFeedback, setAdminFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const feedbackRef = useRef<HTMLDivElement | null>(null);
  const showAdminFeedback = (type: 'ok' | 'err', text: string) => {
    setAdminFeedback({ type, text });
    requestAnimationFrame(() =>
      feedbackRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    );
  };
  const describeAdminError = (err: unknown, actionAr: string): string => {
    const code = (err as any)?.code || '';
    if (code === 'permission-denied')
      return `تعذر ${actionAr}: Firestore رفض الكتابة (permission-denied). غالباً قواعد الأمان المنشورة لا تسمح للأدمن بتحديث حسابات الأعضاء — انشر أحدث firestore.rules من Firebase Console ثم حاول مرة أخرى.`;
    if (code === 'not-found')
      return `تعذر ${actionAr}: مستند العضو أو الطلب غير موجود في Firestore.`;
    if (isOfflineError(err))
      return `تعذر ${actionAr}: لا يوجد اتصال بالإنترنت حالياً. تحقق من الاتصال وحاول مرة أخرى.`;
    return `تعذر ${actionAr}. (${code || (err instanceof Error ? err.message : 'خطأ غير معروف')})`;
  };
  const [rejectNotes, setRejectNotes] = useState<Record<string, string>>({});
  const [plans, setPlans] = useState<AppPlansSettings | null>(null);
  const [plansDraft, setPlansDraft] = useState<AppPlansSettings>(DEFAULT_APP_PLANS_SETTINGS);
  const [plansSaving, setPlansSaving] = useState(false);
  const [inviteCopied, setInviteCopied] = useState(false);
  const [currentOwnerPass, setCurrentOwnerPass] = useState('');
  const [newOwnerPass, setNewOwnerPass] = useState('');
  const [confirmOwnerPass, setConfirmOwnerPass] = useState('');
  const [showOwnerPass, setShowOwnerPass] = useState(false);
  const [ownerPassBusy, setOwnerPassBusy] = useState(false);
  const [ownerPassFeedback, setOwnerPassFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleChangeOwnerPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (ownerPassBusy) return;
    setOwnerPassBusy(true);
    setOwnerPassFeedback(null);
    try {
      if (hasOwnerPassword()) {
        const ok = await verifyOwnerPassword(currentOwnerPass);
        if (!ok) {
          setOwnerPassFeedback({ type: 'err', text: 'كلمة المرور الحالية غير صحيحة' });
          return;
        }
      }
      if (newOwnerPass.length < 8) {
        setOwnerPassFeedback({ type: 'err', text: 'كلمة المرور الجديدة لازم تكون 8 أحرف على الأقل' });
        return;
      }
      if (newOwnerPass !== confirmOwnerPass) {
        setOwnerPassFeedback({ type: 'err', text: 'كلمتا المرور الجديدتان غير متطابقتين' });
        return;
      }
      await setOwnerPassword(newOwnerPass);
      setCurrentOwnerPass('');
      setNewOwnerPass('');
      setConfirmOwnerPass('');
      setOwnerPassFeedback({ type: 'ok', text: 'تم تغيير كلمة مرور الإدارة بنجاح على هذا الجهاز' });
    } catch {
      setOwnerPassFeedback({ type: 'err', text: 'تعذر تغيير كلمة المرور على هذا الجهاز، حاول مرة أخرى' });
    } finally {
      setOwnerPassBusy(false);
    }
  };

  const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.fouda.forma';
  const APK_DOWNLOAD_URL = 'https://github.com/fouda120691-netizen/Fekra-AI/actions/runs/47500033059';

  const inviteText = useMemo(() => {
    const p = plans || DEFAULT_APP_PLANS_SETTINGS;
    return [
      'حمّل تطبيق فورمة FORMA — مدربك الذكي للياقة والتغذية!',
      'خطط دايت مصرية، تمارين جيم وبيت، متابعة مياه ونوم، وكوتش ذكاء اصطناعي.',
      '',
      `الباقات المدفوعة: باقة Pro بـ ${p.proMonthly} ج.م شهرياً، وباقة VIP بـ ${p.vipMonthly} ج.م شهرياً — التفعيل عبر إنستا باي أو فودافون كاش أو تحويل بنكي.`,
      '',
      `رابط المتجر (بعد النشر): ${PLAY_STORE_URL}`,
      `رابط تحميل نسخة APK التجريبية: ${APK_DOWNLOAD_URL}`,
    ].join('\n');
  }, [plans]);

  // Subscribe to live Firestore admin collections (or dev preview state)
  useEffect(() => {
    if (!isOpen || !isAdmin) return;

    if (isDevAdminPreview || !user) {
      setMembers((prev) => (prev.length > 0 ? prev : buildDevPreviewMembers()));
      setRequests((prev) => (prev.length > 0 ? prev : buildDevPreviewRequests()));
      setLogs((prev) =>
        prev.length > 0
          ? prev
          : [
              {
                logId: 'log_init_preview',
                adminUid: 'admin_owner',
                adminEmail: ADMIN_EMAIL,
                action: 'activate_subscription',
                targetUserId: 'member_sara',
                targetEmail: 'sara.wellness@example.com',
                summary: 'تفعيل باقة VIP النخبة لمدة 90 يوم للعضو sara.wellness@example.com',
                createdAt: new Date(Date.now() - 86400000).toISOString(),
              },
            ]
      );
      return;
    }

    const unsubMembers = onSnapshot(
      collection(db, 'users'),
      (snap) => {
        const list = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              userId: d.id,
              displayName: data.displayName || 'عضو فورمة FORMA',
              email: data.email || '',
              phone: data.phone || '',
              role: data.role || (isAdminEmail(data.email) ? 'super_admin' : 'member'),
              accountStatus: data.accountStatus || 'active',
              subscriptionTier: data.subscriptionTier || 'free',
              subscriptionStatus: data.subscriptionStatus || 'active',
              subscriptionPlanId: data.subscriptionPlanId || null,
              subscriptionExpiresAt: data.subscriptionExpiresAt || null,
              goal: data.goal,
              weightKg: data.weightKg,
              createdAt: data.createdAt,
              updatedAt: data.updatedAt,
              lastLoginAt: data.lastLoginAt,
            } as MemberRecordSummary;
          })
          .sort((a, b) => (b.lastLoginAt || b.createdAt || '').localeCompare(a.lastLoginAt || a.createdAt || ''));
        setMembers(list);
      },
      (err) => {
        if (!isOfflineError(err)) {
          console.warn('Admin users snapshot error:', err);
        }
      }
    );

    const unsubRequests = onSnapshot(
      collection(db, 'subscriptionRequests'),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as SubscriptionRequestRecord)
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        setRequests(list);
      },
      (err) => {
        if (!isOfflineError(err)) {
          console.warn('Admin requests snapshot error:', err);
        }
      }
    );

    const unsubLogs = onSnapshot(
      collection(db, 'adminLogs'),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as AdminLogRecord)
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        setLogs(list);
      },
      (err) => {
        if (!isOfflineError(err)) {
          console.warn('Admin logs snapshot error:', err);
        }
      }
    );

    return () => {
      unsubMembers();
      unsubRequests();
      unsubLogs();
    };
  }, [isOpen, isAdmin, isDevAdminPreview, user]);

  // Load editable plan prices & payment details (appSettings/plans)
  useEffect(() => {
    if (!isOpen || !isAdmin) return;

    if (isDevAdminPreview || !user) {
      // Local preview: prices come from the built-in defaults (no Firestore doc).
      setPlans((prev) => prev || DEFAULT_APP_PLANS_SETTINGS);
      return;
    }

    const plansRef = doc(db, 'appSettings', 'plans');
    const unsub = onSnapshot(
      plansRef,
      (snap) => {
        if (snap.exists()) {
          const normalized = normalizeAppPlansSettings(snap.data() as Record<string, unknown>);
          setPlans(normalized);
          setPlansDraft(normalized);
        } else {
          setPlans(null);
          setPlansDraft(DEFAULT_APP_PLANS_SETTINGS);
        }
      },
      (err) => {
        if (!isOfflineError(err)) {
          console.warn('Admin plans snapshot error:', err);
        }
      }
    );
    return () => unsub();
  }, [isOpen, isAdmin, isDevAdminPreview, user]);

  const stats = useMemo(() => calculateAdminStats(members, requests), [members, requests]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return members.filter((m) => {
      if (tierFilter === 'suspended' && m.accountStatus !== 'suspended') return false;
      if (tierFilter !== 'all' && tierFilter !== 'suspended') {
        if (m.accountStatus === 'suspended') return false;
        if ((m.subscriptionTier || 'free') !== tierFilter) return false;
      }
      if (!q) return true;
      return (
        (m.displayName || '').toLowerCase().includes(q) ||
        (m.email || '').toLowerCase().includes(q)
      );
    });
  }, [members, searchQuery, tierFilter]);

  if (!isOpen || !isAdmin) return null;

  const writeAuditLog = async (
    action: AdminLogRecord['action'],
    targetUserId: string,
    targetEmail: string,
    summary: string
  ) => {
    const nowIso = new Date().toISOString();
    const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const entry: AdminLogRecord = {
      logId,
      adminUid: user?.uid || 'admin_owner',
      adminEmail: (user?.email || ADMIN_EMAIL).toLowerCase(),
      action,
      targetUserId,
      targetEmail,
      summary,
      createdAt: nowIso,
    };

    if (isDevAdminPreview || !user) {
      setLogs((prev) => [entry, ...prev]);
      return;
    }

    try {
      await setDoc(doc(db, 'adminLogs', logId), entry);
    } catch (err) {
      if (!isOfflineError(err)) {
        console.warn('Audit log write warning:', err);
      }
    }
  };

  const handleUpdateMemberSubscription = async (
    member: MemberRecordSummary,
    tier: SubscriptionTier,
    daysToAdd: number
  ) => {
    setBusyId(member.userId);
    setAdminFeedback(null);
    const nowIso = new Date().toISOString();
    const nextExpiry =
      tier === 'free'
        ? null
        : calculateExpiryIso(
            member.subscriptionTier === tier ? member.subscriptionExpiresAt : null,
            daysToAdd
          );

    const patch = {
      subscriptionTier: tier,
      subscriptionStatus: 'active' as const,
      subscriptionPlanId: tier === 'free' ? 'free' : `${tier}_${daysToAdd}d`,
      subscriptionExpiresAt: nextExpiry,
      updatedAt: nowIso,
    };

    try {
      if (isDevAdminPreview || !user) {
        setMembers((prev) =>
          prev.map((m) => (m.userId === member.userId ? { ...m, ...patch } : m))
        );
      } else {
        await setDoc(doc(db, 'users', member.userId), patch, { merge: true });
      }

      const summary =
        tier === 'free'
          ? `تحويل العضو ${member.email} إلى الباقة المجانية`
          : `تفعيل باقة ${formatTierLabelAr(tier)} لمدة ${daysToAdd} يوم للعضو ${member.email}`;

      await writeAuditLog('update_subscription', member.userId, member.email, summary);
      setAdminFeedback({ type: 'ok', text: `تم التحديث بنجاح: ${summary}` });
    } catch (err) {
      if (!isOfflineError(err)) {
        try {
          handleFirestoreError(err, OperationType.UPDATE, `users/${member.userId}`);
        } catch {
          setAdminFeedback({ type: 'err', text: 'تعذر تحديث اشتراك العضو. تحقق من صلاحيات الإدارة.' });
        }
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleSuspend = async (member: MemberRecordSummary) => {
    if (isAdminEmail(member.email) || member.userId === user?.uid) return;
    setBusyId(member.userId);
    setAdminFeedback(null);

    const nextStatus = member.accountStatus === 'suspended' ? 'active' : 'suspended';
    const nowIso = new Date().toISOString();

    try {
      if (isDevAdminPreview || !user) {
        setMembers((prev) =>
          prev.map((m) =>
            m.userId === member.userId ? { ...m, accountStatus: nextStatus, updatedAt: nowIso } : m
          )
        );
      } else {
        await updateDoc(doc(db, 'users', member.userId), {
          accountStatus: nextStatus,
          updatedAt: nowIso,
        });
      }

      const summary =
        nextStatus === 'suspended'
          ? `تعليق حساب العضو ${member.email}`
          : `إعادة تفعيل حساب العضو ${member.email}`;

      await writeAuditLog(
        nextStatus === 'suspended' ? 'suspend_member' : 'reactivate_member',
        member.userId,
        member.email,
        summary
      );
      setAdminFeedback({ type: 'ok', text: summary });
    } catch (err) {
      if (!isOfflineError(err)) {
        try {
          handleFirestoreError(err, OperationType.UPDATE, `users/${member.userId}`);
        } catch {
          setAdminFeedback({ type: 'err', text: 'تعذر تغيير حالة الحساب.' });
        }
      }
    } finally {
      setBusyId(null);
    }
  };

  // Super Admin only: promote a member to admin, or revoke admin from an admin.
  // The owner (bootstrap email) and the current user can never be demoted.
  const handleChangeRole = async (member: MemberRecordSummary, newRole: 'admin' | 'member') => {
    if (!isSuperAdmin) return;
    if (isAdminEmail(member.email) || member.userId === user?.uid) return;
    setBusyId(member.userId);
    setAdminFeedback(null);
    const nowIso = new Date().toISOString();

    try {
      if (isDevAdminPreview || !user) {
        setMembers((prev) =>
          prev.map((m) =>
            m.userId === member.userId ? { ...m, role: newRole, updatedAt: nowIso } : m
          )
        );
      } else {
        await updateDoc(doc(db, 'users', member.userId), {
          role: newRole,
          updatedAt: nowIso,
        });
      }

      const summary =
        newRole === 'admin'
          ? `ترقية العضو ${member.email} إلى مشرف (admin)`
          : `إلغاء صلاحية الإشراف عن ${member.email} وإرجاعه عضواً`;
      await writeAuditLog('update_role', member.userId, member.email, summary);
      setAdminFeedback({ type: 'ok', text: summary });
    } catch (err) {
      if (!isOfflineError(err)) {
        try {
          handleFirestoreError(err, OperationType.UPDATE, `users/${member.userId}`);
        } catch {
          setAdminFeedback({ type: 'err', text: 'تعذر تغيير صلاحية العضو. تحقق من صلاحيات السوبر أدمن.' });
        }
      }
    } finally {
      setBusyId(null);
    }
  };

  // Super Admin only: save plan prices & payment details to appSettings/plans.
  const handleSavePlans = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    setPlansSaving(true);
    setAdminFeedback(null);
    const nowIso = new Date().toISOString();

    const payload: AppPlansSettings = {
      ...plansDraft,
      updatedAt: nowIso,
      updatedBy: (user?.email || ADMIN_EMAIL).toLowerCase(),
    };

    const prices = [
      payload.proMonthly,
      payload.proQuarterly,
      payload.proYearly,
      payload.vipMonthly,
      payload.vipQuarterly,
      payload.vipYearly,
    ];
    if (prices.some((v) => typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 100000)) {
      setAdminFeedback({ type: 'err', text: 'يرجى إدخال أسعار صحيحة بين 0 و 100000 ج.م.' });
      setPlansSaving(false);
      return;
    }

    try {
      if (isDevAdminPreview || !user) {
        setPlans(payload);
      } else {
        await setDoc(doc(db, 'appSettings', 'plans'), payload, { merge: true });
      }

      const summary = `تحديث أسعار الباقات: Pro ${payload.proMonthly}/${payload.proQuarterly}/${payload.proYearly} ج.م، VIP ${payload.vipMonthly}/${payload.vipQuarterly}/${payload.vipYearly} ج.م`;
      await writeAuditLog(
        'update_plans',
        user?.uid || 'admin_owner',
        (user?.email || ADMIN_EMAIL).toLowerCase(),
        summary
      );
      setAdminFeedback({ type: 'ok', text: 'تم حفظ أسعار الباقات وبيانات الدفع بنجاح.' });
    } catch (err) {
      if (!isOfflineError(err)) {
        try {
          handleFirestoreError(err, OperationType.UPDATE, 'appSettings/plans');
        } catch {
          setAdminFeedback({ type: 'err', text: 'تعذر حفظ الباقات. تحقق من صلاحيات السوبر أدمن.' });
        }
      }
    } finally {
      setPlansSaving(false);
    }
  };

  const handleExitOwnerMode = () => {
    try {
      localStorage.removeItem('fekra_owner_mode');
    } catch {}
    window.location.href = `${window.location.pathname}?autostart=1${window.location.hash}`;
  };

  const handleCopyInvite = async () => {
    const copied = async () => {
      setInviteCopied(true);
      window.setTimeout(() => setInviteCopied(false), 2500);
    };
    try {
      await navigator.clipboard.writeText(inviteText);
      await copied();
    } catch {
      // Fallback for older browsers / non-secure contexts
      try {
        const ta = document.createElement('textarea');
        ta.value = inviteText;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        await copied();
      } catch {
        setAdminFeedback({ type: 'err', text: 'تعذر النسخ تلقائياً — انسخ النص يدوياً.' });
      }
    }
  };

  const handleShareInvite = async () => {
    if (typeof navigator.share !== 'function') return;
    try {
      await navigator.share({ title: 'فورمة FORMA', text: inviteText });
    } catch {
      // User dismissed the share sheet — not an error.
    }
  };

  const handleApproveRequest = async (req: SubscriptionRequestRecord) => {
    setBusyId(req.requestId);
    setAdminFeedback(null);
    const nowIso = new Date().toISOString();
    const targetMember = members.find((m) => m.userId === req.userId);
    const nextExpiry = calculateExpiryIso(
      targetMember?.subscriptionTier === req.requestedTier
        ? targetMember.subscriptionExpiresAt
        : null,
      req.durationDays
    );

    const userPatch = {
      subscriptionTier: req.requestedTier,
      subscriptionStatus: 'active' as const,
      subscriptionPlanId: `${req.requestedTier}_${req.billingCycle}`,
      subscriptionExpiresAt: nextExpiry,
      accountStatus: 'active' as const,
      updatedAt: nowIso,
    };

    const reqPatch = {
      status: 'approved' as const,
      adminNote: rejectNotes[req.requestId]?.trim() || 'تم التحقق وتفعيل الاشتراك بنجاح',
      reviewedBy: (user?.email || ADMIN_EMAIL).toLowerCase(),
      reviewedAt: nowIso,
      updatedAt: nowIso,
    };

    try {
      if (isDevAdminPreview || !user) {
        setMembers((prev) =>
          prev.map((m) => (m.userId === req.userId ? { ...m, ...userPatch } : m))
        );
        setRequests((prev) =>
          prev.map((r) => (r.requestId === req.requestId ? { ...r, ...reqPatch } : r))
        );
      } else {
        const batch = writeBatch(db);
        // Merge-set (not update) so activation still succeeds if the member
        // profile doc is missing (e.g. created before profile bootstrap ran);
        // rules allow admins a subscription-only stub create in that case.
        batch.set(doc(db, 'users', req.userId), userPatch, { merge: true });
        batch.update(doc(db, 'subscriptionRequests', req.requestId), reqPatch);
        await batch.commit();
      }

      const summary = `قبول طلب ${req.userEmail} وتفعيل ${formatTierLabelAr(req.requestedTier)} (${req.durationDays} يوم)`;
      await writeAuditLog('approve_request', req.userId, req.userEmail, summary);
      showAdminFeedback('ok', `تم بنجاح: ${summary} — الحساب مفعّل الآن حتى ${new Date(nextExpiry).toLocaleDateString('ar-EG')}.`);
    } catch (err) {
      console.error('Approve request failed:', err);
      showAdminFeedback('err', describeAdminError(err, 'قبول الطلب وتفعيل الاشتراك'));
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectRequest = async (req: SubscriptionRequestRecord) => {
    setBusyId(req.requestId);
    setAdminFeedback(null);
    const nowIso = new Date().toISOString();
    const note = rejectNotes[req.requestId]?.trim() || 'تعذر التحقق من مرجع التحويل. يرجى المراجعة وإعادة الإرسال.';

    const reqPatch = {
      status: 'rejected' as const,
      adminNote: note,
      reviewedBy: (user?.email || ADMIN_EMAIL).toLowerCase(),
      reviewedAt: nowIso,
      updatedAt: nowIso,
    };

    try {
      if (isDevAdminPreview || !user) {
        setRequests((prev) =>
          prev.map((r) => (r.requestId === req.requestId ? { ...r, ...reqPatch } : r))
        );
      } else {
        await updateDoc(doc(db, 'subscriptionRequests', req.requestId), reqPatch);
      }

      const summary = `رفض طلب الاشتراك لـ ${req.userEmail} (${formatTierLabelAr(req.requestedTier)})`;
      await writeAuditLog('reject_request', req.userId, req.userEmail, summary);
      showAdminFeedback('ok', `تم بنجاح: ${summary}`);
    } catch (err) {
      console.error('Reject request failed:', err);
      showAdminFeedback('err', describeAdminError(err, 'رفض الطلب'));
    } finally {
      setBusyId(null);
    }
  };

  const renderPriceField = (
    label: string,
    key: 'proMonthly' | 'proQuarterly' | 'proYearly' | 'vipMonthly' | 'vipQuarterly' | 'vipYearly'
  ) => (
    <label className="block">
      <span className="block text-xs font-bold text-stone-300 mb-1.5">{label}</span>
      <input
        type="number"
        min={0}
        max={100000}
        value={plansDraft[key]}
        onChange={(e) =>
          setPlansDraft((prev) => ({
            ...prev,
            [key]: Math.max(0, Math.min(100000, Number(e.target.value) || 0)),
          }))
        }
        className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0B0E] border border-white/[0.1] text-sm text-[#F8F7F4] focus:outline-none focus:border-orange-500 tabular-nums"
      />
    </label>
  );

  const renderPaymentField = (
    label: string,
    key: 'instapayNumber' | 'vodafoneCashNumber' | 'bankAccount',
    placeholder: string
  ) => (
    <label className="block">
      <span className="block text-xs font-bold text-stone-300 mb-1.5">{label}</span>
      <input
        type="text"
        value={plansDraft[key]}
        maxLength={200}
        onChange={(e) => setPlansDraft((prev) => ({ ...prev, [key]: e.target.value }))}
        placeholder={placeholder}
        className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0B0E] border border-white/[0.1] text-sm text-[#F8F7F4] placeholder:text-stone-600 focus:outline-none focus:border-orange-500"
      />
    </label>
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="لوحة إدارة الأعضاء والاشتراكات"
    >
      <div className="relative w-full max-w-6xl max-h-[93vh] overflow-y-auto rounded-3xl bg-[#0B0B0F] border border-red-500/35 shadow-[0_30px_100px_rgba(0,0,0,0.92)] text-[#F8F7F4]">
        {/* Sticky Top Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-5 sm:px-7 py-4 bg-[#09090D]/95 backdrop-blur-xl border-b border-white/[0.08]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-700 via-red-600 to-orange-500 flex items-center justify-center shadow-[0_6px_24px_rgba(101,163,13,0.45)] border border-orange-400/35">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-xl font-black tracking-tight text-[#F8F7F4]">
                  لوحة الإدارة والأمان والاشتراكات
                </h2>
                <span className="text-[10px] px-2 py-0.5 rounded-md bg-red-600/20 text-red-300 border border-red-500/40 font-bold">
                  ADMIN CONTROL
                </span>
              </div>
              <p className="text-xs text-stone-400">
                متابعة الأعضاء المسجلين · تفعيل وإدارة اشتراكات Pro/VIP · سجل العمليات الآمن
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق لوحة الإدارة"
            className="p-2 rounded-xl bg-[#16161B] hover:bg-red-950/60 text-stone-400 hover:text-white border border-white/[0.08] transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-7 space-y-6">
          {/* Local owner mode banner (offline APK / localhost preview only) */}
          {isDevAdminPreview && (
            <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-xl bg-amber-950/50 border border-amber-500/40 text-xs">
              <div className="flex items-center gap-2 text-amber-200">
                <Shield className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="font-bold leading-relaxed">
                  وضع المالك المحلي — بيانات تجريبية على الجهاز فقط، ولا تؤثر على بيانات المستخدمين الحقيقية
                </span>
              </div>
              <button
                type="button"
                onClick={handleExitOwnerMode}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A1A20] hover:bg-[#23232B] text-stone-200 border border-white/[0.1] text-xs font-bold transition cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>الخروج من وضع المالك</span>
              </button>
            </div>
          )}

          {/* 4 KPI Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="p-4 rounded-2xl bg-[#121217] border border-white/[0.08]">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-stone-400 font-semibold">إجمالي الأعضاء</span>
                <Users className="w-4 h-4 text-orange-400" />
              </div>
              <div className="text-2xl sm:text-3xl font-black text-[#F8F7F4] tabular-nums">
                {stats.totalMembers}
              </div>
              <div className="text-[11px] text-stone-500 mt-1">
                مجاني: {stats.freeCount} · معلق: {stats.suspendedCount}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#121217] border border-orange-500/25">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-stone-400 font-semibold">المشتركون النشطون</span>
                <Crown className="w-4 h-4 text-amber-400" />
              </div>
              <div className="text-2xl sm:text-3xl font-black text-orange-400 tabular-nums">
                {stats.activeSubscribers}
              </div>
              <div className="text-[11px] text-stone-400 mt-1">
                Pro: {stats.proCount} · VIP: {stats.vipCount}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#121217] border border-red-500/25">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-stone-400 font-semibold">طلبات معلقة</span>
                <Clock className="w-4 h-4 text-red-400" />
              </div>
              <div className="text-2xl sm:text-3xl font-black text-red-400 tabular-nums">
                {stats.pendingRequests}
              </div>
              <div className="text-[11px] text-stone-500 mt-1">
                بانتظار المراجعة والتفعيل
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#121217] border border-white/[0.08]">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-stone-400 font-semibold">الإيراد الشهري التقديري</span>
                <TrendingUp className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-2xl sm:text-3xl font-black text-[#F8F7F4] tabular-nums">
                {stats.estimatedMonthlyRevenueEGP.toLocaleString('ar-EG')}
                <span className="text-xs font-bold text-orange-400 mr-1">ج.م</span>
              </div>
              <div className="text-[11px] text-stone-500 mt-1">
                بناءً على الاشتراكات الفعّالة
              </div>
            </div>
          </div>

          {/* Feedback Banner */}
          {adminFeedback && (
            <div
              ref={feedbackRef}
              className={`flex items-center gap-2.5 p-3.5 rounded-xl text-xs border ${
                adminFeedback.type === 'ok'
                  ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
                  : 'bg-red-950/60 border-red-500/40 text-red-200'
              }`}
            >
              {adminFeedback.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              )}
              <span>{adminFeedback.text}</span>
            </div>
          )}

          {/* Navigation Tabs */}
          <div className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-[#121217] border border-white/[0.07]">
            <button
              type="button"
              onClick={() => setActiveTab('members')}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-black transition cursor-pointer whitespace-nowrap ${
                activeTab === 'members'
                  ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white shadow'
                  : 'text-stone-400 hover:text-white'
              }`}
            >
              <Users className="w-4 h-4 shrink-0" />
              <span>الأعضاء ({members.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('requests')}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-black transition cursor-pointer whitespace-nowrap ${
                activeTab === 'requests'
                  ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white shadow'
                  : 'text-stone-400 hover:text-white'
              }`}
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>
                طلبات الاشتراك
                {stats.pendingRequests > 0 ? ` (${stats.pendingRequests})` : ''}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('logs')}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-black transition cursor-pointer whitespace-nowrap ${
                activeTab === 'logs'
                  ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white shadow'
                  : 'text-stone-400 hover:text-white'
              }`}
            >
              <FileText className="w-4 h-4 shrink-0" />
              <span>سجل الأمان ({logs.length})</span>
            </button>

            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => setActiveTab('admins')}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-black transition cursor-pointer whitespace-nowrap ${
                  activeTab === 'admins'
                    ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white shadow'
                    : 'text-stone-400 hover:text-white'
                }`}
              >
                <Shield className="w-4 h-4 shrink-0" />
                <span>
                  المشرفون (
                  {members.filter((m) => m.role === 'admin' || m.role === 'super_admin').length})
                </span>
              </button>
            )}

            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => setActiveTab('plans')}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-black transition cursor-pointer whitespace-nowrap ${
                  activeTab === 'plans'
                    ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white shadow'
                    : 'text-stone-400 hover:text-white'
                }`}
              >
                <Tag className="w-4 h-4 shrink-0" />
                <span>الباقات والأسعار</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('invite')}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-black transition cursor-pointer whitespace-nowrap ${
                activeTab === 'invite'
                  ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white shadow'
                  : 'text-stone-400 hover:text-white'
              }`}
            >
              <Megaphone className="w-4 h-4 shrink-0" />
              <span>دعوة مستخدمين</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('security')}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-black transition cursor-pointer whitespace-nowrap ${
                activeTab === 'security'
                  ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white shadow'
                  : 'text-stone-400 hover:text-white'
              }`}
            >
              <Lock className="w-4 h-4 shrink-0" />
              <span>الأمان</span>
            </button>
          </div>

          {/* TAB 1: MEMBERS MANAGEMENT */}
          {activeTab === 'members' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-stone-500 absolute right-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث بالاسم أو البريد الإلكتروني..."
                    className="w-full pr-10 pl-4 py-2.5 rounded-xl bg-[#131318] border border-white/[0.1] text-xs sm:text-sm text-[#F8F7F4] placeholder:text-stone-500 focus:outline-none focus:border-orange-500"
                  />
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  {(
                    [
                      ['all', 'الكل'],
                      ['free', 'المجانية'],
                      ['pro', 'Pro'],
                      ['vip', 'VIP'],
                      ['suspended', 'المعلقون'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setTierFilter(key)}
                      className={`px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        tierFilter === key
                          ? 'bg-orange-500/20 text-orange-300 border-orange-500/50'
                          : 'bg-[#131318] text-stone-400 border-white/[0.08] hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredMembers.length === 0 ? (
                <div className="py-12 text-center rounded-2xl bg-[#111115] border border-white/[0.06] text-stone-400 text-sm">
                  لا يوجد أعضاء مطابقون لخيارات البحث الحالية.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredMembers.map((member) => {
                    const isSelfOrOwner =
                      isAdminEmail(member.email) || member.userId === user?.uid;
                    const remDays = getDaysRemaining(member.subscriptionExpiresAt);
                    const isBusy = busyId === member.userId;

                    return (
                      <div
                        key={member.userId}
                        className={`p-4 rounded-2xl border transition ${
                          member.accountStatus === 'suspended'
                            ? 'bg-red-950/20 border-red-500/35'
                            : 'bg-[#121217] border-white/[0.08]'
                        }`}
                      >
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                          {/* Member Identity & Metrics */}
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-black text-sm sm:text-base text-[#F8F7F4]">
                                {member.displayName}
                              </span>
                              {member.role === 'super_admin' && (
                                <span className="text-[10px] px-2 py-0.5 rounded-md bg-amber-500/25 text-amber-300 border border-amber-500/40 font-bold">
                                  المالك / Super Admin
                                </span>
                              )}
                              {member.role === 'admin' && (
                                <span className="text-[10px] px-2 py-0.5 rounded-md bg-red-600/25 text-red-300 border border-red-500/40 font-bold">
                                  مشرف
                                </span>
                              )}
                              <span
                                className={`text-[10px] px-2 py-0.5 rounded-md font-bold border ${
                                  member.subscriptionTier === 'vip'
                                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                                    : member.subscriptionTier === 'pro'
                                    ? 'bg-orange-500/20 text-orange-300 border-orange-500/40'
                                    : 'bg-white/[0.05] text-stone-400 border-white/[0.08]'
                                }`}
                              >
                                {formatTierLabelAr(member.subscriptionTier || 'free')}
                              </span>
                              {member.accountStatus === 'suspended' && (
                                <span className="text-[10px] px-2 py-0.5 rounded-md bg-red-600/30 text-red-200 border border-red-500/50 font-bold">
                                  حساب معلق
                                </span>
                              )}
                            </div>

                            <div className="text-xs text-stone-400 font-mono truncate">
                              {member.email}
                            </div>

                            {member.phone && (
                              <div className="text-xs text-stone-400 flex items-center gap-1.5">
                                <Phone className="w-3 h-3 text-orange-400 shrink-0" />
                                <span dir="ltr" className="font-mono">
                                  {member.phone}
                                </span>
                              </div>
                            )}

                            <div className="flex items-center gap-3 flex-wrap text-[11px] text-stone-500">
                              {member.weightKg && <span>الوزن: {member.weightKg} كجم</span>}
                              {member.goal && (
                                <span>الهدف: {formatGoalLabel(member.goal as Goal)}</span>
                              )}
                              {remDays !== null && !isSelfOrOwner && (
                                <span className="text-orange-300 font-semibold">
                                  متبقي {remDays} يوم
                                </span>
                              )}
                              {member.lastLoginAt && (
                                <span>
                                  آخر نشاط:{' '}
                                  {new Date(member.lastLoginAt).toLocaleDateString('ar-EG')}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Admin Action Controls */}
                          {!isSelfOrOwner && (
                            <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleUpdateMemberSubscription(member, 'pro', 30)
                                }
                                className="px-2.5 py-1.5 rounded-xl bg-orange-600/20 hover:bg-orange-600/35 text-orange-200 border border-orange-500/40 text-xs font-bold transition cursor-pointer disabled:opacity-50"
                              >
                                تفعيل Pro (30 يوم)
                              </button>

                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleUpdateMemberSubscription(member, 'vip', 90)
                                }
                                className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-red-600 to-orange-500 hover:from-red-500 hover:to-orange-400 text-white text-xs font-bold transition cursor-pointer disabled:opacity-50"
                              >
                                تفعيل VIP (90 يوم)
                              </button>

                              {member.subscriptionTier && member.subscriptionTier !== 'free' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    handleUpdateMemberSubscription(
                                      member,
                                      member.subscriptionTier || 'pro',
                                      30
                                    )
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#1A1A22] hover:bg-[#24242E] text-stone-200 border border-white/[0.1] text-xs font-bold transition cursor-pointer disabled:opacity-50"
                                  title="إضافة 30 يوم للاشتراك الحالي"
                                >
                                  <CalendarPlus className="w-3.5 h-3.5 text-orange-400" />
                                  <span>+30 يوم</span>
                                </button>
                              )}

                              {member.subscriptionTier !== 'free' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    handleUpdateMemberSubscription(member, 'free', 0)
                                  }
                                  className="px-2.5 py-1.5 rounded-xl bg-[#17171D] hover:bg-[#23232B] text-stone-400 hover:text-white border border-white/[0.08] text-xs font-bold transition cursor-pointer disabled:opacity-50"
                                >
                                  إرجاع لمجاني
                                </button>
                              )}

                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleToggleSuspend(member)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer disabled:opacity-50 ${
                                  member.accountStatus === 'suspended'
                                    ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border-emerald-500/40'
                                    : 'bg-red-950/60 hover:bg-red-900/60 text-red-300 border-red-500/40'
                                }`}
                              >
                                {member.accountStatus === 'suspended' ? (
                                  <>
                                    <RefreshCw className="w-3.5 h-3.5" />
                                    <span>إعادة تفعيل</span>
                                  </>
                                ) : (
                                  <>
                                    <Ban className="w-3.5 h-3.5" />
                                    <span>تعليق</span>
                                  </>
                                )}
                              </button>

                              {isSuperAdmin && member.role === 'member' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleChangeRole(member, 'admin')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40 text-xs font-bold transition cursor-pointer disabled:opacity-50"
                                  title="ترقية هذا العضو إلى مشرف (صلاحيات إدارة الأعضاء والاشتراكات)"
                                >
                                  <UserPlus className="w-3.5 h-3.5" />
                                  <span>ترقية لمشرف</span>
                                </button>
                              )}

                              {isSuperAdmin && member.role === 'admin' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleChangeRole(member, 'member')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#17171D] hover:bg-[#23232B] text-stone-300 border border-white/[0.1] text-xs font-bold transition cursor-pointer disabled:opacity-50"
                                  title="إلغاء صلاحية الإشراف وإرجاع هذا العضو لحساب عادي"
                                >
                                  <UserMinus className="w-3.5 h-3.5" />
                                  <span>إلغاء الإشراف</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: SUBSCRIPTION REQUESTS */}
          {activeTab === 'requests' && (
            <div className="space-y-3">
              {requests.length === 0 ? (
                <div className="py-12 text-center rounded-2xl bg-[#111115] border border-white/[0.06] text-stone-400 text-sm">
                  لا توجد طلبات اشتراك حالياً. ستظهر هنا فوراً بمجرد تقديم أي عضو لطلب ترقية.
                </div>
              ) : (
                requests.map((req) => {
                  const isBusy = busyId === req.requestId;
                  return (
                    <div
                      key={req.requestId}
                      className="p-4 sm:p-5 rounded-2xl bg-[#121217] border border-white/[0.08] space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-black text-sm sm:text-base text-[#F8F7F4]">
                              {req.userName}
                            </span>
                            <span className="text-xs text-stone-400 font-mono">
                              ({req.userEmail})
                            </span>
                          </div>
                          <div className="text-xs text-orange-300 font-bold mt-1">
                            طلب: {formatTierLabelAr(req.requestedTier)} ·{' '}
                            {formatBillingCycleAr(req.billingCycle)} · {req.amountEGP} ج.م
                          </div>
                        </div>

                        <span
                          className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold self-start sm:self-center ${
                            req.status === 'approved'
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                              : req.status === 'rejected'
                              ? 'bg-red-500/15 text-red-300 border border-red-500/35'
                              : 'bg-amber-500/15 text-amber-300 border border-amber-500/35'
                          }`}
                        >
                          {req.status === 'approved'
                            ? 'تم القبول والتفعيل'
                            : req.status === 'rejected'
                            ? 'مرفوض'
                            : 'بانتظار المراجعة'}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs bg-[#0B0B0E] p-3 rounded-xl border border-white/[0.06]">
                        <div>
                          <span className="text-stone-500">وسيلة الدفع: </span>
                          <span className="text-stone-200 font-bold">
                            {formatPaymentMethodAr(req.paymentMethod)}
                          </span>
                        </div>
                        <div>
                          <span className="text-stone-500">المرجع: </span>
                          <span className="text-orange-300 font-mono font-bold">
                            {req.paymentReference}
                          </span>
                        </div>
                        <div>
                          <span className="text-stone-500">الهاتف/واتساب: </span>
                          <span className="text-stone-200 font-mono">{req.contactPhone}</span>
                        </div>
                      </div>

                      {req.notes && (
                        <div className="text-xs text-stone-300">
                          <span className="text-stone-500">ملاحظة العضو: </span>
                          {req.notes}
                        </div>
                      )}

                      {req.status === 'pending' && (
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                          <input
                            type="text"
                            value={rejectNotes[req.requestId] || ''}
                            onChange={(e) =>
                              setRejectNotes((prev) => ({
                                ...prev,
                                [req.requestId]: e.target.value,
                              }))
                            }
                            placeholder="ملاحظة الإدارة للعضو (اختياري)..."
                            maxLength={250}
                            className="flex-1 px-3 py-2 rounded-xl bg-[#0B0B0E] border border-white/[0.1] text-xs text-[#F8F7F4] placeholder:text-stone-600 focus:outline-none focus:border-orange-500"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleApproveRequest(req)}
                              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white text-xs font-black transition cursor-pointer disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              <span>قبول وتفعيل الاشتراك</span>
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleRejectRequest(req)}
                              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-red-950/70 hover:bg-red-900/70 text-red-200 border border-red-500/40 text-xs font-bold transition cursor-pointer disabled:opacity-50"
                            >
                              <XCircle className="w-4 h-4" />
                              <span>رفض</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 3: IMMUTABLE SECURITY AUDIT LOGS */}
          {activeTab === 'logs' && (
            <div className="space-y-2.5">
              {logs.length === 0 ? (
                <div className="py-12 text-center rounded-2xl bg-[#111115] border border-white/[0.06] text-stone-400 text-sm">
                  لا توجد عمليات مسجلة في سجل الأمان حتى الآن.
                </div>
              ) : (
                logs.map((log) => (
                  <div
                    key={log.logId}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 rounded-xl bg-[#121217] border border-white/[0.07] text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="font-bold text-[#F8F7F4]">{log.summary}</div>
                      <div className="text-[11px] text-stone-500 font-mono">
                        بواسطة: {log.adminEmail} · الإجراء: {log.action}
                      </div>
                    </div>
                    <span className="text-[11px] text-stone-400 font-mono shrink-0">
                      {new Date(log.createdAt).toLocaleString('ar-EG')}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 4: ADMINS MANAGEMENT (Super Admin only) */}
          {activeTab === 'admins' && isSuperAdmin && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-[#111115] border border-white/[0.06] text-xs text-stone-400 leading-relaxed">
                المشرفون يظهرون هنا فقط. يمكنك ترقية أي عضو إلى مشرف أو إلغاء إشرافه من تبويب «الأعضاء» أو من هنا — ولا يمكن أبداً إلغاء إشراف المالك (Super Admin) أو إشراف نفسك.
              </div>
              {members.filter((m) => m.role === 'admin' || m.role === 'super_admin').length === 0 ? (
                <div className="py-12 text-center rounded-2xl bg-[#111115] border border-white/[0.06] text-stone-400 text-sm">
                  لا يوجد مشرفون بعد — رقِّ أي عضو من تبويب الأعضاء.
                </div>
              ) : (
                members
                  .filter((m) => m.role === 'admin' || m.role === 'super_admin')
                  .map((member) => {
                    const isProtected =
                      isAdminEmail(member.email) || member.userId === user?.uid;
                    const isBusy = busyId === member.userId;
                    return (
                      <div
                        key={member.userId}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-[#121217] border border-white/[0.08]"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-black text-sm text-[#F8F7F4]">
                              {member.displayName}
                            </span>
                            {member.role === 'super_admin' ? (
                              <span className="text-[10px] px-2 py-0.5 rounded-md bg-amber-500/25 text-amber-300 border border-amber-500/40 font-bold">
                                المالك / Super Admin
                              </span>
                            ) : (
                              <span className="text-[10px] px-2 py-0.5 rounded-md bg-red-600/25 text-red-300 border border-red-500/40 font-bold">
                                مشرف
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-stone-400 font-mono truncate">
                            {member.email}
                          </div>
                          {member.phone && (
                            <div className="text-xs text-stone-400 flex items-center gap-1.5">
                              <Phone className="w-3 h-3 text-orange-400 shrink-0" />
                              <span dir="ltr" className="font-mono">
                                {member.phone}
                              </span>
                            </div>
                          )}
                        </div>
                        {member.role === 'admin' && !isProtected && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleChangeRole(member, 'member')}
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#17171D] hover:bg-[#23232B] text-stone-300 border border-white/[0.1] text-xs font-bold transition cursor-pointer disabled:opacity-50 shrink-0"
                          >
                            <UserMinus className="w-3.5 h-3.5" />
                            <span>إلغاء الإشراف</span>
                          </button>
                        )}
                        {isProtected && (
                          <span className="text-[11px] text-stone-500 font-bold shrink-0">
                            محمي — لا يمكن تغيير صلاحيته
                          </span>
                        )}
                      </div>
                    );
                  })
              )}
            </div>
          )}

          {/* TAB 5: PLANS & PRICES (Super Admin only) */}
          {activeTab === 'plans' && isSuperAdmin && (
            <form onSubmit={handleSavePlans} className="space-y-5">
              <div className="p-3.5 rounded-xl bg-[#111115] border border-white/[0.06] text-xs text-stone-400 leading-relaxed">
                هذه الأسعار وبيانات الدفع هي التي تظهر للمستخدمين في نافذة الاشتراكات. أي تعديل هنا
                يُحفظ في قاعدة البيانات ويظهر فوراً لكل المستخدمين، ويُسجَّل في سجل الأمان.
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-[#121217] border border-orange-500/25 space-y-3">
                  <h4 className="flex items-center gap-2 text-sm font-black text-[#F8F7F4]">
                    <Crown className="w-4 h-4 text-orange-400" />
                    باقة Pro الاحترافية
                  </h4>
                  {renderPriceField('السعر الشهري (ج.م)', 'proMonthly')}
                  {renderPriceField('السعر ربع السنوي — 3 شهور (ج.م)', 'proQuarterly')}
                  {renderPriceField('السعر السنوي (ج.م)', 'proYearly')}
                </div>

                <div className="p-4 rounded-2xl bg-[#121217] border border-red-500/25 space-y-3">
                  <h4 className="flex items-center gap-2 text-sm font-black text-[#F8F7F4]">
                    <Crown className="w-4 h-4 text-amber-400" />
                    باقة VIP النخبة
                  </h4>
                  {renderPriceField('السعر الشهري (ج.م)', 'vipMonthly')}
                  {renderPriceField('السعر ربع السنوي — 3 شهور (ج.م)', 'vipQuarterly')}
                  {renderPriceField('السعر السنوي (ج.م)', 'vipYearly')}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#121217] border border-white/[0.08] space-y-3">
                <h4 className="flex items-center gap-2 text-sm font-black text-[#F8F7F4]">
                  <Wallet className="w-4 h-4 text-emerald-400" />
                  بيانات الدفع الظاهرة للمستخدمين
                </h4>
                {renderPaymentField('رقم إنستا باي (InstaPay)', 'instapayNumber', 'مثال: 01012345678')}
                {renderPaymentField('رقم فودافون كاش', 'vodafoneCashNumber', 'مثال: 01012345678')}
                {renderPaymentField('رقم الحساب البنكي', 'bankAccount', 'مثال: اسم البنك — رقم الحساب')}
                <p className="text-[11px] text-stone-500 leading-relaxed">
                  اترك أي حقل فارغاً إذا لم يكن متاحاً — الحقول الفارغة لا تظهر للمستخدمين.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
                {plans?.updatedAt ? (
                  <p className="text-[11px] text-stone-500">
                    آخر تحديث: {new Date(plans.updatedAt).toLocaleString('ar-EG')}
                    {plans.updatedBy ? ` · بواسطة ${plans.updatedBy}` : ''}
                  </p>
                ) : (
                  <p className="text-[11px] text-stone-500">
                    لم يتم حفظ أسعار مخصصة بعد — تُعرض الأسعار الافتراضية للمستخدمين.
                  </p>
                )}
                <button
                  type="submit"
                  disabled={plansSaving}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-orange-500 hover:from-red-500 hover:to-orange-400 disabled:opacity-60 text-white text-xs sm:text-sm font-black transition cursor-pointer"
                >
                  {plansSaving ? 'جاري الحفظ...' : 'حفظ الباقات والأسعار'}
                </button>
              </div>
            </form>
          )}

          {/* TAB 6: INVITE USERS (Admin & Super Admin) */}
          {activeTab === 'invite' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-[#111115] border border-white/[0.06] text-xs text-stone-400 leading-relaxed">
                انسخ نص الدعوة وشاركه مع أي شخص تريد أن يستخدم التطبيق — يحتوي على أسعار الباقتين
                المدفوعتين ورابط المتجر ورابط نسخة APK التجريبية.
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-300 mb-1.5">نص الدعوة</label>
                <textarea
                  readOnly
                  value={inviteText}
                  rows={8}
                  dir="rtl"
                  className="w-full px-3.5 py-3 rounded-xl bg-[#0B0B0E] border border-white/[0.1] text-xs sm:text-sm text-[#F8F7F4] leading-relaxed focus:outline-none focus:border-orange-500 resize-y"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-orange-500 hover:from-red-500 hover:to-orange-400 text-white text-xs sm:text-sm font-black transition cursor-pointer"
                >
                  {inviteCopied ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>تم النسخ</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>نسخ نص الدعوة</span>
                    </>
                  )}
                </button>
                {typeof navigator.share === 'function' && (
                  <button
                    type="button"
                    onClick={handleShareInvite}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1A1A20] hover:bg-[#23232B] text-stone-200 border border-white/[0.1] text-xs sm:text-sm font-bold transition cursor-pointer"
                  >
                    <Share2 className="w-4 h-4 text-orange-400" />
                    <span>مشاركة</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-2xl bg-[#121217] border border-white/[0.08] space-y-1.5">
                  <div className="text-xs font-black text-[#F8F7F4]">رابط المتجر — بعد النشر</div>
                  <div className="text-[11px] text-stone-400 break-all font-mono" dir="ltr">
                    {PLAY_STORE_URL}
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-[#121217] border border-white/[0.08] space-y-1.5">
                  <div className="text-xs font-black text-[#F8F7F4]">
                    رابط تحميل نسخة APK التجريبية
                  </div>
                  <div className="text-[11px] text-stone-400 break-all font-mono" dir="ltr">
                    {APK_DOWNLOAD_URL}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 7: SECURITY — local admin password */}
          {activeTab === 'security' && (
            <form onSubmit={handleChangeOwnerPassword} className="space-y-4 max-w-md">
              <div className="p-3.5 rounded-xl bg-[#111115] border border-white/[0.06] text-xs text-stone-400 leading-relaxed">
                كلمة مرور الإدارة دي خاصة بدخول المالك المحلي على هذا الجهاز، وتُحفظ مشفّرة
                على الجهاز فقط. تغييرها هنا يلغي القديمة فوراً.
              </div>

              {hasOwnerPassword() && (
                <div>
                  <label className="block text-xs font-bold text-stone-300 mb-1.5">
                    كلمة المرور الحالية
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-stone-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showOwnerPass ? 'text' : 'password'}
                      dir="ltr"
                      autoComplete="current-password"
                      value={currentOwnerPass}
                      onChange={(e) => setCurrentOwnerPass(e.target.value)}
                      placeholder="كلمة المرور الحالية"
                      className="w-full bg-[#0B0B0E] border border-white/[0.1] rounded-xl py-2.5 pr-10 pl-11 text-sm text-[#F8F7F4] placeholder:text-stone-600 focus:outline-none focus:border-orange-500 transition text-left"
                    />
                    <button
                      type="button"
                      onClick={() => setShowOwnerPass((v) => !v)}
                      aria-label={showOwnerPass ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-500 hover:text-orange-400 transition cursor-pointer"
                    >
                      {showOwnerPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-stone-300 mb-1.5">
                  كلمة المرور الجديدة
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-stone-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showOwnerPass ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete="new-password"
                    value={newOwnerPass}
                    onChange={(e) => setNewOwnerPass(e.target.value)}
                    placeholder="8 أحرف على الأقل"
                    className="w-full bg-[#0B0B0E] border border-white/[0.1] rounded-xl py-2.5 pr-10 pl-4 text-sm text-[#F8F7F4] placeholder:text-stone-600 focus:outline-none focus:border-orange-500 transition text-left"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-300 mb-1.5">
                  تأكيد كلمة المرور الجديدة
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-stone-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showOwnerPass ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete="new-password"
                    value={confirmOwnerPass}
                    onChange={(e) => setConfirmOwnerPass(e.target.value)}
                    placeholder="أعد كتابة كلمة المرور الجديدة"
                    className="w-full bg-[#0B0B0E] border border-white/[0.1] rounded-xl py-2.5 pr-10 pl-4 text-sm text-[#F8F7F4] placeholder:text-stone-600 focus:outline-none focus:border-orange-500 transition text-left"
                  />
                </div>
              </div>

              {ownerPassFeedback && (
                <p
                  className={`text-xs font-bold ${
                    ownerPassFeedback.type === 'ok' ? 'text-emerald-300' : 'text-red-300'
                  }`}
                >
                  {ownerPassFeedback.text}
                </p>
              )}

              <button
                type="submit"
                disabled={ownerPassBusy}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-orange-500 hover:from-red-500 hover:to-orange-400 disabled:opacity-60 text-white text-xs sm:text-sm font-black transition cursor-pointer"
              >
                {ownerPassBusy ? 'جاري الحفظ...' : 'تغيير كلمة مرور الإدارة'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
