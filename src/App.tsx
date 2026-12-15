/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { NutritionPage } from './components/NutritionPage';
import { GymPage } from './components/GymPage';
import { UserProfileModal } from './components/UserProfileModal';
import { AICoachDrawer } from './components/AICoachDrawer';
import { AssistantChatModal } from './components/AssistantChatModal';
import { BioscienceLabModal } from './components/BioscienceLabModal';
import { SubscriptionModal } from './components/SubscriptionModal';
import { AdminDashboardModal } from './components/AdminDashboardModal';
import { NotificationToast } from './components/NotificationToast';
import { AuthGate } from './components/AuthGate';
import { useAuth } from './context/AuthContext';
import { UserStats, Goal, ActivityLevel, Gender } from './utils/fitness-calculator';
import { Flame, Bot, ShieldAlert, LogOut, Lock, Utensils, Dumbbell, User, Crown } from 'lucide-react';
import formaIcon from './assets/images/forma-icon-shield.png';

export default function App() {
  const {
    user,
    profile,
    loading,
    isAdmin,
    isSuspended,
    effectiveTier,
    isDevAdminPreview,
    checkFeatureAccess,
    logout,
    updateProfile,
  } = useAuth();
  const [activeTab, setActiveTab] = useState<'nutrition' | 'gym'>('nutrition');

  // User Stats with immediate synchronous local cache + Firestore profile synchronicity
  const [userStats, setUserStats] = useState<UserStats>(() => {
    try {
      const cached = localStorage.getItem('fekra_user_stats');
      if (cached) return JSON.parse(cached);
    } catch (e) {}
    return {
      age: 26,
      weightKg: 78,
      heightCm: 176,
      gender: 'male' as Gender,
      activityLevel: 'moderate' as ActivityLevel,
      goal: 'fat_loss' as Goal,
    };
  });

  const [currentExtra, setCurrentExtra] = useState(() => {
    try {
      const cached = localStorage.getItem('fekra_user_extra');
      if (cached) return JSON.parse(cached);
    } catch (e) {}
    return {
      workoutDays: 4,
      location: 'الجيم',
      budgetEGP: 500,
    };
  });

  // Modals & Chatbot visibility states (strictly separate)
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isCoachOpen, setIsCoachOpen] = useState(false);
  const [activeCoachPrompt, setActiveCoachPrompt] = useState<string | undefined>(undefined);
  const [activeCoachPromptTitle, setActiveCoachPromptTitle] = useState<string | undefined>(undefined);

  // Dedicated independent FORMA assistant state
  const [isAssistantChatOpen, setIsAssistantChatOpen] = useState(false);

  // Dedicated Bioscience Lab Modal state
  const [isScienceLabOpen, setIsScienceLabOpen] = useState(false);

  // Subscription & Admin Modals state
  const [isSubscriptionOpen, setIsSubscriptionOpen] = useState(false);
  const [subscriptionGateNotice, setSubscriptionGateNotice] = useState<string | null>(null);
  const [isAdminDashboardOpen, setIsAdminDashboardOpen] = useState(false);

  const openSubscriptionWithReason = (reason?: string) => {
    setSubscriptionGateNotice(reason || null);
    setIsSubscriptionOpen(true);
  };

  const handleOpenCoach = (prompt?: string, title?: string) => {
    const access = checkFeatureAccess('ai_chat');
    if (!access.allowed) {
      openSubscriptionWithReason(access.reason);
      return;
    }
    setActiveCoachPrompt(prompt);
    setActiveCoachPromptTitle(title);
    setIsCoachOpen(true);
  };

  const handleOpenAssistantChat = () => {
    const access = checkFeatureAccess('ai_chat');
    if (!access.allowed) {
      openSubscriptionWithReason(access.reason);
      return;
    }
    setIsAssistantChatOpen(true);
  };

  const handleOpenScienceLab = () => {
    const access = checkFeatureAccess('bioscience_lab');
    if (!access.allowed) {
      openSubscriptionWithReason(access.reason);
      return;
    }
    setIsScienceLabOpen(true);
  };

  // Sync profile when loaded from Firestore or context
  useEffect(() => {
    if (profile) {
      const newStats: UserStats = {
        age: profile.age,
        weightKg: profile.weightKg,
        heightCm: profile.heightCm,
        gender: profile.gender,
        activityLevel: profile.activityLevel,
        goal: profile.goal,
      };
      const newExtra = {
        workoutDays: profile.workoutDays,
        location: profile.location,
        budgetEGP: profile.budgetEGP,
      };
      setUserStats(newStats);
      setCurrentExtra(newExtra);
      try {
        localStorage.setItem('fekra_user_stats', JSON.stringify(newStats));
        localStorage.setItem('fekra_user_extra', JSON.stringify(newExtra));
      } catch (e) {}
    }
  }, [profile]);

  // Handle saving profile both locally and to Firestore with zero latency
  const handleSaveProfile = async (
    newStats: UserStats & { workoutDays: number; location: string; budgetEGP: number }
  ) => {
    const { workoutDays, location, budgetEGP, ...statsOnly } = newStats;
    setUserStats(statsOnly);
    setCurrentExtra({ workoutDays, location, budgetEGP });

    try {
      localStorage.setItem('fekra_user_stats', JSON.stringify(statsOnly));
      localStorage.setItem('fekra_user_extra', JSON.stringify({ workoutDays, location, budgetEGP }));
    } catch (e) {}

    try {
      await updateProfile({
        ...statsOnly,
        workoutDays,
        location,
        budgetEGP,
      });
    } catch (err) {
      console.warn('Could not update profile in Firestore:', err);
    }
  };

  const handleAskCoachCustom = (prompt: string, title?: string) => {
    handleOpenCoach(prompt, title || 'طلب مخصص من الصفحة');
  };

  const autostartParam =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('autostart')
      : null;
  const isLocalHost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
  let accountDeletedThisSession = false;
  try {
    accountDeletedThisSession = sessionStorage.getItem('forma_account_deleted') === '1';
  } catch {}
  const isAutostart =
    !accountDeletedThisSession &&
    (autostartParam === '1' ||
      isDevAdminPreview ||
      (isLocalHost && (autostartParam === 'pro' || autostartParam === 'vip')));

  // 1. Loading State
  if (loading && !isAutostart) {
    return (
      <div className="min-h-screen bg-[#08080A] flex flex-col items-center justify-center p-4 text-center font-['Cairo',sans-serif]">
        <div className="relative mb-5">
          <div className="w-20 h-20 rounded-2xl bg-[#0B0B0E] p-0.5 overflow-hidden forma-logo-glow border border-orange-500/40">
            <img
              src={formaIcon}
              alt="شعار فورمة FORMA"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover rounded-[14px] scale-110"
            />
          </div>
          <div className="absolute inset-0 border border-orange-500/40 rounded-2xl animate-ping opacity-25" />
        </div>
        <h2 className="text-xl font-black tracking-tight text-[#F8F7F4] mb-1">فورمة FORMA</h2>
        <p className="text-xs text-stone-400">جاري تجهيز ملفك الرياضي والاتصال الآمن...</p>
      </div>
    );
  }

  // 2. Auth Gate Enforcement before opening the application
  if (!user && !isAutostart) {
    return <AuthGate />;
  }

  // 2.5 Suspended Account Lock Screen
  if (isSuspended) {
    return (
      <div className="min-h-screen bg-[#08080A] text-[#F8F7F4] flex items-center justify-center p-4 font-['Cairo',sans-serif]">
        <div className="max-w-md w-full rounded-3xl bg-[#111115] border border-red-500/40 p-7 text-center space-y-4 shadow-[0_25px_70px_rgba(0,0,0,0.85)]">
          <div className="w-14 h-14 rounded-2xl bg-red-600/20 border border-red-500/40 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-7 h-7 text-red-400" />
          </div>
          <h2 className="text-xl font-black text-[#F8F7F4]">تم تعليق هذا الحساب مؤقتاً</h2>
          <p className="text-xs sm:text-sm text-stone-400 leading-relaxed">
            تم إيقاف صلاحية الوصول لهذا الحساب من قِبل إدارة تطبيق فورمة FORMA. إذا كنت تعتقد أن هذا حدث بالخطأ، يرجى التواصل مع مسؤول التطبيق لإعادة التفعيل.
          </p>
          <button
            type="button"
            onClick={logout}
            className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-red-600 to-orange-500 hover:from-red-500 hover:to-orange-400 text-white font-black text-sm flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </div>
    );
  }

  // 3. Authenticated Main Application Viewport
  return (
    <div className="min-h-screen bg-[#08080A] text-[#F8F7F4] flex flex-col font-['Cairo',sans-serif] selection:bg-orange-600 selection:text-white overflow-x-hidden w-full max-w-full relative">
      {/* Subtle Luxury Top Radial Warmth */}
      <div className="pointer-events-none fixed inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_at_top,rgba(101,163,13,0.09),rgba(163,230,53,0.04)_45%,transparent_75%)] z-0" />

      {/* Real-time In-app Notification Alert Toast */}
      <NotificationToast onNavigateTab={setActiveTab} />

      {/* Top Header */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        userStats={userStats}
        userName={
          profile?.displayName ||
          user?.displayName ||
          (isDevAdminPreview ? 'أحمد فودة (المالك)' : isAutostart ? 'بطل فورمة FORMA' : undefined)
        }
        effectiveTier={effectiveTier}
        isAdmin={isAdmin}
        onOpenProfile={() => setIsProfileOpen(true)}
        onOpenCoach={(prompt, title) => handleOpenCoach(prompt, title)}
        onOpenAssistantChat={handleOpenAssistantChat}
        onOpenScienceLab={handleOpenScienceLab}
        onOpenSubscription={() => openSubscriptionWithReason()}
        onOpenAdminDashboard={() => setIsAdminDashboardOpen(true)}
        onLogout={logout}
      />

      {/* Main Content Viewport */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-5 sm:py-8 pb-32 sm:pb-28">
        {activeTab === 'nutrition' && (
          <NutritionPage
            userStats={userStats}
            currentExtra={currentExtra}
            onAskCoach={handleAskCoachCustom}
            onOpenProfile={() => setIsProfileOpen(true)}
            onRequireUpgrade={openSubscriptionWithReason}
          />
        )}

        {activeTab === 'gym' && (
          <GymPage
            userStats={userStats}
            currentExtra={currentExtra}
            onAskCoach={handleAskCoachCustom}
            onOpenProfile={() => setIsProfileOpen(true)}
            onRequireUpgrade={openSubscriptionWithReason}
          />
        )}
      </main>

      {/* Persistent Floating Buttons: Dual AI Assistants (Luxury Crimson & Ember Orange) */}

      {/* 1. Left Floating Button: كوتش فورمة FORMA (الخزنة والأوامر والتكنيك) */}
      <div className="hidden sm:block fixed bottom-5 left-6 z-30">
        <button
          type="button"
          onClick={() => handleOpenCoach()}
          className="group relative flex items-center gap-2.5 py-3 px-5 rounded-2xl bg-gradient-to-r from-red-700 via-red-600 to-orange-500 hover:from-red-600 hover:via-orange-600 hover:to-amber-500 text-white font-bold text-sm shadow-[0_10px_30px_rgba(101,163,13,0.4)] hover:shadow-[0_14px_40px_rgba(163,230,53,0.5)] border border-orange-400/35 transform hover:-translate-y-0.5 active:scale-95 transition-all duration-200 cursor-pointer whitespace-nowrap"
          title={
            effectiveTier === 'free'
              ? 'أداة كوتش فورمة FORMA متاحة لمشتركي باقة Pro و VIP فقط'
              : 'افتح كوتش فورمة FORMA للدردشة والاستشارة الفورية'
          }
        >
          <Flame className="w-5 h-5 fill-white/90 text-white shrink-0" />
          <span>كوتش فورمة FORMA (الـ 10 أوامر)</span>
          {effectiveTier === 'free' && (
            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-black/35 text-amber-200 border border-amber-300/35 text-[10px] font-black">
              <Lock className="w-2.5 h-2.5" />
              Pro
            </span>
          )}
        </button>
      </div>

      {/* 2. Right Floating Button: مساعد فورمة الذكي */}
      <div className="hidden sm:block fixed bottom-5 right-6 z-30">
        <button
          type="button"
          onClick={handleOpenAssistantChat}
          className="group relative flex items-center gap-2.5 py-3 px-5 rounded-2xl bg-[#141418] hover:bg-[#1C1917] text-[#F8F7F4] font-bold text-sm shadow-[0_10px_30px_rgba(0,0,0,0.7)] hover:shadow-[0_12px_36px_rgba(132,204,22,0.28)] border border-orange-500/40 hover:border-orange-400/70 transform hover:-translate-y-0.5 active:scale-95 transition-all duration-200 cursor-pointer whitespace-nowrap"
          title={
            effectiveTier === 'free'
              ? 'مساعد فورمة الذكي متاح لمشتركي باقة Pro و VIP فقط'
              : 'افتح مساعد فورمة الذكي'
          }
        >
          <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-orange-500 to-red-600 flex items-center justify-center shrink-0">
            <Bot className="w-3.5 h-3.5 text-white" />
          </div>
          <span>مساعد فورمة الذكي</span>
          {effectiveTier === 'free' && (
            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-orange-500/20 text-orange-300 border border-orange-500/40 text-[10px] font-black">
              <Lock className="w-2.5 h-2.5" />
              Pro
            </span>
          )}
        </button>
      </div>

      {/* Mobile-only compact AI action buttons (phones): same handlers as desktop */}
      <div className="sm:hidden fixed bottom-28 left-4 z-30">
        <button
          type="button"
          onClick={() => handleOpenCoach()}
          aria-label="كوتش فورمة FORMA"
          title={
            effectiveTier === 'free'
              ? 'كوتش فورمة FORMA متاح لمشتركي باقة Pro و VIP فقط'
              : 'افتح كوتش فورمة FORMA'
          }
          className="relative w-13 h-13 rounded-full bg-gradient-to-r from-red-700 via-red-600 to-orange-500 hover:from-red-600 hover:via-orange-600 hover:to-amber-500 text-white shadow-[0_10px_28px_rgba(101,163,13,0.5)] border border-orange-400/35 active:scale-95 transition-all duration-200 cursor-pointer flex items-center justify-center"
        >
          <Flame className="w-6 h-6 fill-white/90 text-white" />
          {effectiveTier === 'free' && (
            <span className="absolute -top-1.5 -right-1.5 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-black/70 text-amber-200 border border-amber-300/40 text-[9px] font-black">
              <Lock className="w-2.5 h-2.5" />
              Pro
            </span>
          )}
        </button>
      </div>

      <div className="sm:hidden fixed bottom-28 right-4 z-30">
        <button
          type="button"
          onClick={handleOpenAssistantChat}
          aria-label="مساعد فورمة الذكي"
          title={
            effectiveTier === 'free'
              ? 'مساعد فورمة الذكي متاح لمشتركي باقة Pro و VIP فقط'
              : 'افتح مساعد فورمة الذكي'
          }
          className="relative w-13 h-13 rounded-full bg-[#141418] hover:bg-[#1C1917] text-[#F8F7F4] shadow-[0_10px_28px_rgba(0,0,0,0.7)] border border-orange-500/40 hover:border-orange-400/70 active:scale-95 transition-all duration-200 cursor-pointer flex items-center justify-center"
        >
          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-orange-500 to-red-600 flex items-center justify-center">
            <Bot className="w-4 h-4 text-white" />
          </div>
          {effectiveTier === 'free' && (
            <span className="absolute -top-1.5 -right-1.5 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-black/70 text-orange-300 border border-orange-500/40 text-[9px] font-black">
              <Lock className="w-2.5 h-2.5" />
              Pro
            </span>
          )}
        </button>
      </div>


      {/* Bottom navigation (mobile): reference-style pill with center coach action */}
      <nav className="sm:hidden fixed bottom-4 inset-x-3 z-40 forma-bottom-nav rounded-full px-2 py-2" aria-label="التنقل الرئيسي">
        <div className="flex items-end justify-around">
          <button type="button" onClick={() => { setActiveTab('nutrition'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-full text-[10px] font-black transition cursor-pointer ${activeTab === 'nutrition' ? 'text-orange-400' : 'text-stone-400'}`} aria-label="الدايت والتغذية">
            <Utensils className="w-5 h-5" /><span>التغذية</span>
          </button>
          <button type="button" onClick={() => { setActiveTab('gym'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-full text-[10px] font-black transition cursor-pointer ${activeTab === 'gym' ? 'text-orange-400' : 'text-stone-400'}`} aria-label="الجيم والتمارين">
            <Dumbbell className="w-5 h-5" /><span>التمرين</span>
          </button>
          <button type="button" onClick={() => handleOpenCoach()} aria-label="كوتش فورمة FORMA"
            style={{ borderColor: 'var(--forma-bg)' }} className="-mt-7 w-14 h-14 rounded-full bg-gradient-to-br from-red-600 to-orange-500 text-white shadow-[0_12px_30px_rgba(101,163,13,0.5)] border-4 active:scale-95 transition flex items-center justify-center cursor-pointer">
            <Flame className="w-6 h-6 fill-white/90" />
          </button>
          <button type="button" onClick={() => openSubscriptionWithReason()}
            className="flex flex-col items-center gap-0.5 px-3 py-1 rounded-full text-[10px] font-black text-stone-400 transition cursor-pointer" aria-label="الاشتراكات والباقات">
            <Crown className="w-5 h-5" /><span>الباقات</span>
          </button>
          <button type="button" onClick={() => setIsProfileOpen(true)}
            className="flex flex-col items-center gap-0.5 px-3 py-1 rounded-full text-[10px] font-black text-stone-400 transition cursor-pointer" aria-label="ملفك الشخصي">
            <User className="w-5 h-5" /><span>ملفي</span>
          </button>
        </div>
      </nav>

      {/* Footer */}
      <footer className="relative z-10 mt-auto border-t border-white/[0.07] bg-[#0B0B0E] py-8 px-4 text-xs text-stone-500">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-center md:text-right">
          <div className="space-y-1">
            <div className="flex items-center justify-center md:justify-start gap-2">
              <span className="font-black text-[#F8F7F4] tracking-tight">فورمة FORMA — مدرب اللياقة والتغذية الذكي</span>
            </div>
            <p className="text-stone-500">
              منظم الوجبات المصرية والدايت وموجه تمارين الجيم والمنزل مع قاعدة بيانات Firestore ومحادثة مساعد فورمة الذكي.
            </p>
          </div>

          <div className="flex items-center gap-4 text-stone-400 text-xs flex-wrap justify-center">
            <button onClick={() => setIsProfileOpen(true)} className="hover:text-orange-400 transition cursor-pointer">
              تعديل بياناتك
            </button>
            <span className="text-stone-700">·</span>
            <button onClick={handleOpenAssistantChat} className="hover:text-orange-400 transition cursor-pointer">
              مساعد فورمة الذكي
            </button>
            <span className="text-stone-700">·</span>
            <button onClick={() => openSubscriptionWithReason()} className="hover:text-orange-400 transition cursor-pointer">
              الاشتراكات والباقات
            </button>
            <span className="text-stone-700">·</span>
            <button onClick={handleOpenScienceLab} className="hover:text-orange-400 transition cursor-pointer">
              مختبر العلوم الحيوية
            </button>
            <span className="text-stone-700">·</span>
            <button
              onClick={() => handleOpenCoach()}
              className="hover:text-red-400 transition cursor-pointer"
            >
              كوتش فورمة FORMA
            </button>
            <span className="text-stone-700">·</span>
            <button onClick={() => setActiveTab('nutrition')} className="hover:text-orange-400 transition cursor-pointer">
              الدايت المصري
            </button>
            <span className="text-stone-700">·</span>
            <button onClick={() => setActiveTab('gym')} className="hover:text-orange-400 transition cursor-pointer">
              تمارين الجيم والبيت
            </button>
          </div>
        </div>

        <div className="max-w-7xl mx-auto mt-5 pt-4 border-t border-white/[0.05] text-[11px] text-stone-600 text-center">
          إخلاء مسؤولية طبي: المحتوى والإرشادات الصادرة عن فورمة FORMA هي لأغراض التثقيف الرياضي، وليست بديلاً عن المشورة الطبية الاحترافية.
        </div>
      </footer>

      {/* User Profile Modal */}
      <UserProfileModal
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        userStats={userStats}
        currentExtra={currentExtra}
        onSave={handleSaveProfile}
      />

      {/* 1. Specialized فورمة FORMA Coach Drawer (Vault Commands, Technique & Egyptian Diet) */}
      <AICoachDrawer
        isOpen={isCoachOpen}
        onClose={() => setIsCoachOpen(false)}
        userStats={userStats}
        currentExtra={currentExtra}
        initialPrompt={activeCoachPrompt}
        initialPromptTitle={activeCoachPromptTitle}
        onRequireUpgrade={(reason) => {
          setIsCoachOpen(false);
          openSubscriptionWithReason(reason);
        }}
      />

      {/* 2. Dedicated Independent FORMA Assistant Modal (Multi-turn conversational AI) */}
      <AssistantChatModal
        isOpen={isAssistantChatOpen}
        onClose={() => setIsAssistantChatOpen(false)}
        onRequireUpgrade={(reason) => {
          setIsAssistantChatOpen(false);
          openSubscriptionWithReason(reason);
        }}
      />

      {/* 3. Dedicated Bioscience Lab Modal (PubChem, PubMed & Molecular Pathways) */}
      <BioscienceLabModal
        isOpen={isScienceLabOpen}
        onClose={() => setIsScienceLabOpen(false)}
        onAskCoach={(prompt, title) => handleOpenCoach(prompt, title || 'استشارة علمية')}
        onAskAssistant={handleOpenAssistantChat}
      />

      {/* 4. Subscription Plans & Activation Request Modal */}
      <SubscriptionModal
        isOpen={isSubscriptionOpen}
        onClose={() => {
          setIsSubscriptionOpen(false);
          setSubscriptionGateNotice(null);
        }}
        highlightedFeatureMessage={subscriptionGateNotice}
      />

      {/* 5. Admin Member Monitoring & Subscription Control Modal (Admin-only) */}
      {isAdmin && (
        <AdminDashboardModal
          isOpen={isAdminDashboardOpen}
          onClose={() => setIsAdminDashboardOpen(false)}
        />
      )}
    </div>
  );
}
