import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  ShieldAlert,
  User,
  Dumbbell,
  Utensils,
  Sparkles,
  Sliders,
  Bot,
  LogOut,
  FlaskConical,
  Bell,
  Droplets,
  Trash2,
  CheckCheck,
  Settings,
  Crown,
  Shield,
  Lock,
  Eye,
  EyeOff,
  Sun,
  Moon,
} from 'lucide-react';
import { UserStats, formatGoalLabel } from '../utils/fitness-calculator';
import { SubscriptionTier, formatTierLabelAr, ADMIN_EMAIL, normalizeEmail } from '../utils/subscription';
import { hasOwnerPassword, setOwnerPassword, verifyOwnerPassword } from '../utils/owner-access';
import { useNotifications } from '../context/NotificationContext';
import { useTheme } from '../utils/theme';
import formaIcon from '../assets/images/forma-icon-shield.png';

interface HeaderProps {
  activeTab: 'nutrition' | 'gym';
  setActiveTab: (tab: 'nutrition' | 'gym') => void;
  userStats: UserStats;
  onOpenProfile: () => void;
  onOpenCoach: (initialPrompt?: string, title?: string) => void;
  onOpenAssistantChat: () => void;
  onOpenScienceLab: () => void;
  onOpenSubscription: () => void;
  onOpenAdminDashboard: () => void;
  onLogout: () => void;
  userName?: string;
  effectiveTier: SubscriptionTier;
  isAdmin: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  userStats,
  onOpenProfile,
  onOpenCoach,
  onOpenAssistantChat,
  onOpenScienceLab,
  onOpenSubscription,
  onOpenAdminDashboard,
  onLogout,
  userName,
  effectiveTier,
  isAdmin,
}) => {
  const [theme, , toggleTheme] = useTheme();
  const [isNotifDropdownOpen, setIsNotifDropdownOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const { history, clearHistory, markAllAsRead, unreadCount, settings } = useNotifications();
  const [isOwnerPromptOpen, setIsOwnerPromptOpen] = useState(false);
  const [ownerEmailInput, setOwnerEmailInput] = useState('');
  const [ownerPasswordInput, setOwnerPasswordInput] = useState('');
  const [ownerConfirmInput, setOwnerConfirmInput] = useState('');
  const [showOwnerPassword, setShowOwnerPassword] = useState(false);
  const [ownerNeedsSetup, setOwnerNeedsSetup] = useState(false);
  const [ownerBusy, setOwnerBusy] = useState(false);
  const [ownerError, setOwnerError] = useState<string | null>(null);

  const openOwnerPrompt = () => {
    setOwnerEmailInput('');
    setOwnerPasswordInput('');
    setOwnerConfirmInput('');
    setShowOwnerPassword(false);
    setOwnerError(null);
    setOwnerBusy(false);
    setOwnerNeedsSetup(!hasOwnerPassword());
    setIsOwnerPromptOpen(true);
  };

  const enterOwnerDashboard = () => {
    try {
      localStorage.setItem('fekra_owner_mode', '1');
    } catch {}
    setIsOwnerPromptOpen(false);
    window.location.href = `${window.location.pathname}?autostart=admin${window.location.hash}`;
  };

  const handleOwnerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (ownerBusy) return;
    if (normalizeEmail(ownerEmailInput) !== ADMIN_EMAIL) {
      setOwnerError('بيانات الدخول غير صحيحة');
      return;
    }
    setOwnerBusy(true);
    try {
      if (ownerNeedsSetup) {
        if (ownerPasswordInput.length < 8) {
          setOwnerError('كلمة المرور لازم تكون 8 أحرف على الأقل');
          return;
        }
        if (ownerPasswordInput !== ownerConfirmInput) {
          setOwnerError('كلمتا المرور غير متطابقتين');
          return;
        }
        await setOwnerPassword(ownerPasswordInput);
        enterOwnerDashboard();
      } else {
        const ok = await verifyOwnerPassword(ownerPasswordInput);
        if (!ok) {
          setOwnerError('بيانات الدخول غير صحيحة');
          return;
        }
        enterOwnerDashboard();
      }
    } catch {
      setOwnerError('تعذر التحقق على هذا الجهاز، حاول مرة أخرى');
    } finally {
      setOwnerBusy(false);
    }
  };

  // Close dropdown on outside click / tap
  useEffect(() => {
    function handleClickOutside(event: MouseEvent | TouchEvent | PointerEvent) {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setIsNotifDropdownOpen(false);
      }
    }
    if (isNotifDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('touchstart', handleClickOutside);
      document.addEventListener('pointerdown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('pointerdown', handleClickOutside);
    };
  }, [isNotifDropdownOpen]);
  return (
    <header className="sticky top-0 z-40 bg-[#0A0A0D]/92 backdrop-blur-xl border-b border-white/[0.08] shadow-[0_8px_32px_rgba(0,0,0,0.65)]">
      {/* Subtle Top Medical Disclaimer Bar */}
      <div className="bg-[#0E0E12] border-b border-white/[0.05] px-3 sm:px-6 py-1.5 text-[11px] text-stone-400">
        <div className="max-w-7xl mx-auto flex items-center justify-between flex-wrap gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2 flex-wrap">
            <span className="font-bold text-orange-400 shrink-0">فورمة FORMA</span>
            <span className="text-stone-600 hidden md:inline">·</span>
            <span className="text-stone-400 hidden md:inline">منظم الدايت المصري وموجه التمارين الرياضية</span>
            {userName && (
              <span className="text-stone-300 font-semibold truncate max-w-[130px] sm:max-w-none">
                · مرحباً {userName}
              </span>
            )}
            <button
              type="button"
              onClick={onOpenSubscription}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black border transition cursor-pointer ${
                effectiveTier === 'vip'
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 hover:bg-amber-500/30'
                  : effectiveTier === 'pro'
                  ? 'bg-orange-500/20 text-orange-300 border-orange-500/40 hover:bg-orange-500/30'
                  : 'bg-red-600/20 text-orange-200 border-orange-500/40 hover:bg-red-600/30'
              }`}
              title="عرض أو ترقية باقة اشتراكك"
            >
              <Crown className="w-3 h-3 shrink-0" />
              <span>
                {effectiveTier === 'free'
                  ? 'الباقة المجانية · ترقية'
                  : `باقة ${formatTierLabelAr(effectiveTier)}`}
              </span>
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={onOpenAdminDashboard}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-gradient-to-r from-red-700 to-orange-600 hover:from-red-600 hover:to-orange-500 text-white text-[10px] font-black border border-orange-400/40 shadow-sm transition cursor-pointer"
                title="افتح لوحة إدارة الأعضاء والاشتراكات والأمان"
              >
                <Shield className="w-3 h-3 shrink-0" />
                <span className="hidden sm:inline">لوحة الإدارة</span>
              </button>
            )}
          </div>
          <div className="hidden lg:flex items-center gap-1.5 text-stone-400 text-[11px]">
            <ShieldAlert className="w-3.5 h-3.5 text-orange-500 shrink-0" />
            <span className="leading-tight">تنبيه طبي: استشر طبيبك دائماً قبل أي دايت أو تمرين عند وجود إصابة</span>
          </div>
        </div>
      </div>

      {/* Main Header Bar */}
      <div className="relative max-w-7xl mx-auto px-3 sm:px-6 py-3 sm:py-3.5">
        <div className="flex items-center justify-between gap-1.5 sm:gap-4 flex-nowrap">
          {/* Brand Logo */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setActiveTab('nutrition');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="relative group cursor-pointer shrink-0"
              aria-label="العودة إلى الصفحة الرئيسية فورمة FORMA"
            >
              <div className="relative w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-[#0B0B0E] p-0.5 overflow-hidden border border-orange-500/40 forma-logo-glow transform group-hover:scale-105 transition">
                <img
                  src={formaIcon}
                  alt="شعار فورمة FORMA"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover rounded-[10px] scale-110"
                />
              </div>
            </button>

            <div className="hidden sm:block">
              <div className="flex items-center gap-2 whitespace-nowrap">
                <h1 className="text-base sm:text-2xl font-black tracking-tight text-[#F8F7F4]">
                  <span className="bg-gradient-to-l from-[#A3E635] via-[#D4FF3F] to-[#65A30D] forma-name-glow bg-clip-text text-transparent">
                    فورمة FORMA
                  </span>
                </h1>
              </div>
              <p className="text-[11px] text-stone-400 hidden md:block">اللياقة والتغذية الذكية · إصدار النخبة</p>
            </div>
          </div>

          {/* Actions & Chatbots */}
          <div className="flex min-w-0 flex-wrap items-center justify-end gap-1 sm:gap-2.5">
            {/* Quick Profile Summary */}
            <button
              onClick={onOpenProfile}
              className="flex items-center gap-2 p-1.5 sm:px-3 sm:py-2 rounded-xl bg-[#141418] hover:bg-[#1C1917] border border-white/[0.08] hover:border-orange-500/40 transition shadow-sm text-right group cursor-pointer"
              title="تعديل بياناتك الشخصية"
            >
              <div className="w-7 h-7 rounded-lg bg-orange-500/15 flex items-center justify-center text-orange-400 border border-orange-500/30 group-hover:bg-orange-500/25 shrink-0">
                <User className="w-4 h-4" />
              </div>
              <div className="text-xs hidden lg:block">
                <div className="text-stone-400 font-medium text-[11px]">ملفك الشخصي</div>
                <div className="text-[#F8F7F4] font-bold tabular-nums">
                  {userStats.weightKg} كجم · {formatGoalLabel(userStats.goal)}
                </div>
              </div>
              <Sliders className="w-3.5 h-3.5 text-stone-400 group-hover:text-orange-400 hidden sm:block mr-0.5" />
            </button>

            {/* Owner entry (offline APK / preview): opens the local admin dashboard */}
            {!isAdmin && (
              <button
                type="button"
                onClick={openOwnerPrompt}
                className="flex items-center gap-1.5 p-2 sm:px-3 sm:py-2 rounded-xl bg-[#141418] hover:bg-[#1C1917] border border-white/[0.08] hover:border-orange-500/40 transition text-orange-300 hover:text-orange-200 font-bold text-xs sm:text-sm shrink-0 cursor-pointer"
                title="دخول المالك — فتح لوحة الإدارة المحلية"
                aria-label="دخول المالك"
              >
                <Shield className="w-4 h-4" />
                <span className="hidden sm:inline">دخول المالك</span>
              </button>
            )}

            {/* Theme toggle: light (day) / dark (night) */}
            <button
              type="button"
              onClick={toggleTheme}
              className="relative p-2.5 rounded-xl bg-[#141418] hover:bg-[#1C1917] text-orange-300 hover:text-orange-200 border border-white/[0.08] hover:border-orange-500/40 transition flex items-center justify-center cursor-pointer shrink-0"
              title={theme === 'dark' ? 'الوضع النهاري الفاتح' : 'الوضع الليلي الداكن'}
              aria-label={theme === 'dark' ? 'تفعيل الوضع النهاري' : 'تفعيل الوضع الليلي'}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notification Center Bell Trigger & Dropdown */}
            <div ref={notifRef}>
              <button
                onClick={() => {
                  setIsNotifDropdownOpen(!isNotifDropdownOpen);
                  if (!isNotifDropdownOpen && unreadCount > 0) {
                    markAllAsRead();
                  }
                }}
                className={`relative p-2.5 rounded-xl border transition flex items-center justify-center cursor-pointer ${
                  unreadCount > 0
                    ? 'bg-orange-500/20 text-orange-300 border-orange-500/50'
                    : 'bg-[#141418] hover:bg-[#1C1917] text-stone-400 hover:text-[#F8F7F4] border-white/[0.08]'
                }`}
                title="مركز التنبيهات والتذكيرات المحلية"
                aria-label="مركز التنبيهات"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-600 text-white rounded-full text-[9px] font-bold font-mono flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {/* Notification Center Dropdown */}
              {isNotifDropdownOpen && (
                <div className="absolute inset-x-3 top-full mt-2 sm:inset-x-auto sm:end-6 sm:w-96 max-w-[calc(100vw-1.5rem)] rounded-2xl bg-[#111114] border border-white/[0.1] shadow-[0_24px_60px_rgba(0,0,0,0.85)] z-50 overflow-hidden animate-fadeIn text-xs">
                  {/* Dropdown Header */}
                  <div className="p-3.5 bg-[#0B0B0E] border-b border-white/[0.07] flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Bell className="w-4 h-4 text-orange-400" />
                      <span className="font-bold text-[#F8F7F4]">مركز التنبيهات المحلية</span>
                      <span className="text-[11px] text-stone-400">
                        · {settings.enabled ? 'نشط' : 'معطل'}
                      </span>
                    </div>
                    {history.length > 0 && (
                      <button
                        onClick={clearHistory}
                        className="text-[11px] text-stone-400 hover:text-red-400 flex items-center gap-1 transition cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>مسح</span>
                      </button>
                    )}
                  </div>

                  {/* Dropdown Alerts List */}
                  <div className="max-h-72 overflow-y-auto p-2 space-y-1.5 divide-y divide-white/[0.05]">
                    {history.length > 0 ? (
                      history.map((alert) => (
                        <div
                          key={alert.id}
                          className="pt-1.5 first:pt-0 p-2 rounded-xl hover:bg-white/[0.03] transition flex items-start gap-2.5"
                        >
                          <div className="p-1.5 rounded-lg bg-[#0B0B0E] border border-white/[0.07] shrink-0 mt-0.5">
                            {alert.type === 'water' ? (
                              <Droplets className="w-3.5 h-3.5 text-orange-300" />
                            ) : alert.type === 'meal' ? (
                              <Utensils className="w-3.5 h-3.5 text-orange-400" />
                            ) : alert.type === 'workout' ? (
                              <Dumbbell className="w-3.5 h-3.5 text-red-400" />
                            ) : (
                              <Bell className="w-3.5 h-3.5 text-amber-400" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-[#F8F7F4] text-[11px] truncate">
                                {alert.title}
                              </span>
                              <span className="text-[10px] text-stone-500 font-mono tabular-nums">
                                {alert.timestamp}
                              </span>
                            </div>
                            <p className="text-[11px] text-stone-300 line-clamp-2 mt-0.5 leading-snug">
                              {alert.message}
                            </p>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="py-8 text-center text-stone-400 space-y-1.5">
                        <Bell className="w-6 h-6 text-stone-600 mx-auto" />
                        <p className="text-xs">لا توجد تنبيهات سابقة.</p>
                        <p className="text-[10px] text-stone-500">
                          ستظهر هنا تذكيرات الوجبات وشرب المياه وتوقيت التمرين تلقائياً.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Dropdown Footer Action */}
                  <div className="p-2.5 bg-[#0B0B0E] border-t border-white/[0.07]">
                    <button
                      onClick={() => {
                        setIsNotifDropdownOpen(false);
                        onOpenProfile();
                      }}
                      className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-red-600 to-orange-500 hover:from-red-500 hover:to-orange-400 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      <span>إعدادات وضبط مواعيد التنبيهات</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* 1. Bioscience & Supplement Lab Trigger (VIP Elite Feature) */}
            <button
              type="button"
              onClick={onOpenScienceLab}
              aria-label="مختبر العلوم"
              className="flex items-center gap-1.5 p-2 sm:px-3 sm:py-2 rounded-xl bg-[#16161B] hover:bg-[#1F1A18] text-orange-300 hover:text-orange-200 font-bold text-xs sm:text-sm transition transform active:scale-95 whitespace-nowrap shrink-0 border border-orange-500/30 hover:border-orange-400/60 cursor-pointer"
              title={
                effectiveTier === 'vip'
                  ? 'افتح مختبر العلوم الحيوية الرياضية والأبحاث'
                  : 'مختبر العلوم الحيوية (متاح لباقة VIP النخبة)'
              }
            >
              <FlaskConical className="w-4 h-4 text-orange-400" />
              <span className="hidden sm:inline">مختبر العلوم</span>
              {effectiveTier !== 'vip' && (
                <span className="hidden md:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-red-600/25 text-red-300 border border-red-500/40 text-[9px] font-black">
                  <Lock className="w-2.5 h-2.5" />
                  VIP
                </span>
              )}
            </button>

            {/* 2. Distinct FORMA Assistant Trigger (Pro & VIP Only) */}
            <button
              type="button"
              onClick={onOpenAssistantChat}
              className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-2 rounded-xl bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-500 hover:to-red-500 text-white font-bold text-[11px] sm:text-sm shadow-[0_4px_18px_rgba(132,204,22,0.32)] transition transform active:scale-95 whitespace-nowrap shrink-0 border border-orange-400/30 cursor-pointer"
              title={
                effectiveTier === 'free'
                  ? 'مساعد فورمة الذكي متاح لمشتركي باقة Pro الاحترافية و VIP النخبة فقط'
                  : 'افتح مساعد فورمة الذكي'
              }
            >
              <Bot className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
              <span className="hidden sm:inline">مساعد فورمة الذكي</span>
              {effectiveTier === 'free' && (
                <span className="hidden md:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-black/35 text-amber-200 border border-amber-300/35 text-[9px] font-black">
                  <Lock className="w-2.5 h-2.5" />
                  Pro
                </span>
              )}
            </button>

            {/* 3. Primary فورمة FORMA Trigger (Pro & VIP Only) */}
            <button
              type="button"
              onClick={() => onOpenCoach()}
              className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3.5 py-2 rounded-xl bg-gradient-to-r from-red-700 via-red-600 to-orange-500 hover:from-red-600 hover:via-orange-500 hover:to-amber-500 text-white font-black text-[11px] sm:text-sm shadow-[0_6px_22px_rgba(101,163,13,0.4)] transition transform active:scale-95 whitespace-nowrap shrink-0 border border-orange-400/35 cursor-pointer"
              title={
                effectiveTier === 'free'
                  ? 'كوتش فورمة FORMA متاح لمشتركي باقة Pro الاحترافية و VIP النخبة فقط'
                  : 'افتح كوتش فورمة FORMA (الخزنة والـ 10 أوامر)'
              }
            >
              <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-200" />
              <span className="hidden sm:inline">كوتش فورمة FORMA</span>
              {effectiveTier === 'free' && (
                <span className="hidden md:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-black/35 text-amber-200 border border-amber-300/35 text-[9px] font-black">
                  <Lock className="w-2.5 h-2.5" />
                  Pro
                </span>
              )}
            </button>

            {/* Logout button */}
            <button
              type="button"
              onClick={onLogout}
              className="p-2 rounded-xl bg-[#141418] hover:bg-red-950/60 border border-white/[0.08] hover:border-red-500/45 text-stone-400 hover:text-red-300 transition cursor-pointer"
              title="تسجيل الخروج"
              aria-label="تسجيل الخروج"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* The 2 Primary Tabs: Nutrition & Diet VS Gym & Workouts */}
        <nav className="mt-3.5 grid grid-cols-2 gap-1.5 bg-[#0E0E12] p-1.5 rounded-2xl border border-white/[0.07]">
          {/* Tab 1: Nutrition & Diet */}
          <button
            onClick={() => setActiveTab('nutrition')}
            className={`relative flex items-center justify-center gap-2 py-2.5 sm:py-3 px-3 rounded-xl font-black text-xs sm:text-sm transition-all duration-200 cursor-pointer whitespace-nowrap ${
              activeTab === 'nutrition'
                ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white shadow-[0_6px_22px_rgba(101,163,13,0.38)] border border-orange-400/35'
                : 'text-stone-400 hover:text-[#F8F7F4] hover:bg-white/[0.04] border border-transparent'
            }`}
          >
            <Utensils className={`w-4 h-4 shrink-0 ${activeTab === 'nutrition' ? 'text-white' : 'text-stone-500'}`} />
            <span className="hidden sm:inline">قسم الأنظمة الغذائية والدايت المصري</span>
            <span className="sm:hidden">الدايت والتغذية</span>
          </button>

          {/* Tab 2: Gym & Workouts */}
          <button
            onClick={() => setActiveTab('gym')}
            className={`relative flex items-center justify-center gap-2 py-2.5 sm:py-3 px-3 rounded-xl font-black text-xs sm:text-sm transition-all duration-200 cursor-pointer whitespace-nowrap ${
              activeTab === 'gym'
                ? 'bg-gradient-to-r from-orange-600 to-red-600 text-white shadow-[0_6px_22px_rgba(132,204,22,0.38)] border border-orange-400/35'
                : 'text-stone-400 hover:text-[#F8F7F4] hover:bg-white/[0.04] border border-transparent'
            }`}
          >
            <Dumbbell className={`w-4 h-4 shrink-0 ${activeTab === 'gym' ? 'text-white' : 'text-stone-500'}`} />
            <span className="hidden sm:inline">قسم الجيم والتمارين الرياضية (بيت وجيم)</span>
            <span className="sm:hidden">الجيم والتمارين</span>
          </button>
        </nav>
      </div>

      {/* Owner email + password prompt (local preview admin access).
          Portalled to <body>: the sticky header's backdrop-filter would
          otherwise become the containing block for position:fixed and push
          the dialog off-screen on phones. */}
      {isOwnerPromptOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label="دخول المالك"
            onClick={() => setIsOwnerPromptOpen(false)}
          >
          <form
            onSubmit={handleOwnerSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[#111114] border border-orange-500/35 shadow-[0_24px_60px_rgba(0,0,0,0.85)] p-5 space-y-4 text-[#F8F7F4]"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-red-700 to-orange-600 flex items-center justify-center shrink-0">
                <Shield className="w-4.5 h-4.5 text-white" />
              </div>
              <div>
                <h3 className="text-sm font-black">دخول المالك</h3>
                <p className="text-[11px] text-stone-400">
                  {ownerNeedsSetup
                    ? 'أول مرة على هذا الجهاز: أدخل بريد المالك وأنشئ كلمة مرور للإدارة'
                    : 'أدخل بريد المالك وكلمة مرور الإدارة لفتح لوحة الإدارة المحلية'}
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-300 mb-1.5">
                البريد الإلكتروني للمالك
              </label>
              <input
                type="email"
                dir="ltr"
                autoFocus
                autoComplete="off"
                value={ownerEmailInput}
                onChange={(e) => {
                  setOwnerEmailInput(e.target.value);
                  setOwnerError(null);
                }}
                placeholder="example@email.com"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0B0E] border border-white/[0.1] text-sm text-[#F8F7F4] placeholder:text-stone-600 focus:outline-none focus:border-orange-500 text-left"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-300 mb-1.5">
                {ownerNeedsSetup ? 'أنشئ كلمة مرور الإدارة' : 'كلمة مرور الإدارة'}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-stone-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showOwnerPassword ? 'text' : 'password'}
                  dir="ltr"
                  autoComplete={ownerNeedsSetup ? 'new-password' : 'current-password'}
                  value={ownerPasswordInput}
                  onChange={(e) => {
                    setOwnerPasswordInput(e.target.value);
                    setOwnerError(null);
                  }}
                  placeholder={ownerNeedsSetup ? '8 أحرف على الأقل' : 'كلمة المرور'}
                  className="w-full bg-[#0B0B0E] border border-white/[0.1] rounded-xl py-2.5 pr-10 pl-11 text-sm text-[#F8F7F4] placeholder:text-stone-600 focus:outline-none focus:border-orange-500 transition text-left"
                />
                <button
                  type="button"
                  onClick={() => setShowOwnerPassword((v) => !v)}
                  aria-label={showOwnerPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-500 hover:text-orange-400 transition cursor-pointer"
                >
                  {showOwnerPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {ownerNeedsSetup && (
              <div>
                <label className="block text-xs font-bold text-stone-300 mb-1.5">
                  تأكيد كلمة المرور
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-stone-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showOwnerPassword ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete="new-password"
                    value={ownerConfirmInput}
                    onChange={(e) => {
                      setOwnerConfirmInput(e.target.value);
                      setOwnerError(null);
                    }}
                    placeholder="أعد كتابة كلمة المرور"
                    className="w-full bg-[#0B0B0E] border border-white/[0.1] rounded-xl py-2.5 pr-10 pl-4 text-sm text-[#F8F7F4] placeholder:text-stone-600 focus:outline-none focus:border-orange-500 transition text-left"
                  />
                </div>
                <p className="text-[11px] text-stone-500 mt-1.5 leading-relaxed">
                  كلمة المرور تُحفظ مشفّرة على هذا الجهاز فقط، وهتحتاجها كل مرة تفتح لوحة
                  الإدارة من هنا.
                </p>
              </div>
            )}

            {ownerError && (
              <p className="text-xs text-red-300 font-bold">{ownerError}</p>
            )}

            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={ownerBusy}
                className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-red-600 to-orange-500 hover:from-red-500 hover:to-orange-400 disabled:opacity-60 text-white text-sm font-black transition cursor-pointer"
              >
                {ownerBusy
                  ? 'جاري التحقق...'
                  : ownerNeedsSetup
                    ? 'إنشاء كلمة المرور والدخول'
                    : 'دخول لوحة الإدارة'}
              </button>
              <button
                type="button"
                onClick={() => setIsOwnerPromptOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-[#1A1A20] hover:bg-[#23232B] text-stone-300 text-sm font-bold transition cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </form>
          </div>,
          document.body
        )}
    </header>
  );
};

