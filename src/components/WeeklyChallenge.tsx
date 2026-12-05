/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  Trophy,
  Flame,
  Clock,
  Sparkles,
  CheckCircle2,
  Award,
  Zap,
  RotateCcw,
  Plus,
  Share2,
  X,
  Shield,
  Star,
  ChevronRight,
  TrendingUp,
  Lock,
} from 'lucide-react';
import { UserStats } from '../utils/fitness-calculator';
import { useAuth } from '../context/AuthContext';

export interface ChallengeDef {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  target: number;
  unit: string;
  badgeName: string;
  badgeIcon: string;
  xpPoints: number;
  honorTitle: string;
  quickIncrements: number[];
  category: 'strength' | 'endurance' | 'core' | 'habit';
  accentGradient: string;
  borderColor: string;
  glowColor: string;
}

export const WEEKLY_CHALLENGES: ChallengeDef[] = [
  {
    id: 'push-squat-300',
    title: 'تحدي الـ 300 عدة ضغط وسكوات',
    subtitle: 'بناء القوة الانفجارية للجزء العلوي والسفلي',
    description: 'أكمل 300 تكرار تراكمي مقسمة بين تمارين الضغط وتمارين السكوات على مدار أيام الأسبوع لزيادة التحمل العضلي.',
    target: 300,
    unit: 'تكرار',
    badgeName: 'وسام محارب الضغط والسكوات الذهبي',
    badgeIcon: '🥇',
    xpPoints: 600,
    honorTitle: 'المقاتل الحديدي',
    quickIncrements: [15, 25, 50],
    category: 'strength',
    accentGradient: 'from-red-600 via-orange-500 to-amber-500',
    borderColor: 'border-orange-500/35',
    glowColor: 'rgba(239, 68, 68, 0.25)',
  },
  {
    id: 'iron-plank-25',
    title: 'تحدي درع الفولاذ (25 دقيقة بلانك)',
    subtitle: 'نحت الكور وحماية أسفل الظهر من الإصابات',
    description: 'اجمع 25 دقيقة من الثبات في تمرين البلانك (موزعة على دقيقة إلى دقيقتين يومياً) لتقوية الجذع والأربطة العميقة.',
    target: 25,
    unit: 'دقيقة',
    badgeName: 'وسام درع الكور الفولاذي',
    badgeIcon: '🛡️',
    xpPoints: 550,
    honorTitle: 'حزام الأمان',
    quickIncrements: [1, 2, 3],
    category: 'core',
    accentGradient: 'from-orange-600 via-red-500 to-amber-500',
    borderColor: 'border-red-500/35',
    glowColor: 'rgba(249, 115, 22, 0.25)',
  },
  {
    id: 'heavy-sets-20',
    title: 'تحدي الرفعات المركبة (20 مجموعة جيم)',
    subtitle: 'تحفيز هرمونات البناء والقوة القصوى',
    description: 'سجل 20 مجموعة تدريبية بوزن فعّال في الحركات المركبة الأساسية (بنش برس، ديدليفت، سكوات، ضغط أكتاف، تجديف).',
    target: 20,
    unit: 'مجموعة',
    badgeName: 'وسام بطل الأوزان الثقيلة',
    badgeIcon: '🏋️',
    xpPoints: 700,
    honorTitle: 'سيد الرفعات',
    quickIncrements: [2, 4, 5],
    category: 'strength',
    accentGradient: 'from-red-700 via-red-500 to-orange-500',
    borderColor: 'border-red-500/40',
    glowColor: 'rgba(220, 38, 38, 0.3)',
  },
  {
    id: 'cardio-burn-120',
    title: 'تحدي محرك التوربو (120 دقيقة كارديو)',
    subtitle: 'رفع اللياقة القلبية التنفسية وحرق مخازن الدهون',
    description: 'أكمل 120 دقيقة تراكمية من الكارديو (نط حبل، مشي سريع منحدر، دراجة، أو تمارين منزلية متواصلة).',
    target: 120,
    unit: 'دقيقة',
    badgeName: 'وسام محرك التوربو للقلب',
    badgeIcon: '🔥',
    xpPoints: 650,
    honorTitle: 'طاقة لا تنفد',
    quickIncrements: [15, 20, 30],
    category: 'endurance',
    accentGradient: 'from-orange-500 via-amber-500 to-red-600',
    borderColor: 'border-orange-500/35',
    glowColor: 'rgba(234, 88, 12, 0.28)',
  },
  {
    id: 'core-crusher-500',
    title: 'تحدي الـ 500 عدة لعضلات البطن',
    subtitle: 'تفجير عضلات البطن والكور السفلية والعلوية',
    description: 'أكمل 500 عدة متنوعة للبطن (كرانشز، رفع أرجل، تويست روسي) بمعدل 70 إلى 100 عدة بعد كل تمرينة.',
    target: 500,
    unit: 'تكرار',
    badgeName: 'وسام نحات البطن الذهبي',
    badgeIcon: '⚡',
    xpPoints: 600,
    honorTitle: 'جدار البطن',
    quickIncrements: [25, 50, 100],
    category: 'core',
    accentGradient: 'from-amber-500 via-orange-500 to-red-600',
    borderColor: 'border-amber-500/35',
    glowColor: 'rgba(245, 158, 11, 0.28)',
  },
  {
    id: 'consistency-4-days',
    title: 'تحدي الانضباط الحديدي (4 أيام تدريب)',
    subtitle: 'لا تأجيل ولا أعذار: الالتزام التام بجدول الأسبوع',
    description: 'أتمم 4 جلسات تمرين كاملة في موعدها خلال الأسبوع مع تسجيل التغذية المناسبة للاستشفاء.',
    target: 4,
    unit: 'يوم تمرين',
    badgeName: 'وسام ملك الانضباط الأسبوعي',
    badgeIcon: '👑',
    xpPoints: 750,
    honorTitle: 'المواظب الأسطوري',
    quickIncrements: [1],
    category: 'habit',
    accentGradient: 'from-red-600 via-orange-600 to-amber-500',
    borderColor: 'border-red-500/35',
    glowColor: 'rgba(220, 38, 38, 0.28)',
  },
];

interface WeeklyChallengeProps {
  userStats: UserStats;
  userName?: string;
  onAskCoach?: (prompt: string, title?: string) => void;
}

export const WeeklyChallenge: React.FC<WeeklyChallengeProps> = ({
  userStats,
  userName = 'يا بطل',
  onAskCoach,
}) => {
  const { checkFeatureAccess } = useAuth();
  const aiAccess = checkFeatureAccess('ai_chat');
  // Determine current week key (e.g. 2026-W42)
  const currentWeekNumber = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + 4 - (d.getDay() || 7));
    const yearStart = new Date(d.getFullYear(), 0, 1);
    return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  }, []);

  const weekStorageKey = `fekra_challenge_progress_w${currentWeekNumber}_${new Date().getFullYear()}`;
  const trophiesStorageKey = 'fekra_unlocked_trophies_v1';

  // Automatically pick a challenge based on current week number, or allow user switching
  const defaultChallengeIndex = currentWeekNumber % WEEKLY_CHALLENGES.length;
  const [selectedChallengeId, setSelectedChallengeId] = useState<string>(
    WEEKLY_CHALLENGES[defaultChallengeIndex].id
  );

  const activeChallenge = useMemo(() => {
    return (
      WEEKLY_CHALLENGES.find((c) => c.id === selectedChallengeId) ||
      WEEKLY_CHALLENGES[0]
    );
  }, [selectedChallengeId]);

  // Saved Progress for all challenges this week
  const [progressMap, setProgressMap] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem(weekStorageKey);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return {};
  });

  // Unlocked trophies shelf
  const [unlockedTrophies, setUnlockedTrophies] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(trophiesStorageKey);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return [];
  });

  const [showCelebrationModal, setShowCelebrationModal] = useState(false);

  // Live Countdown to Sunday Midnight
  const [timeRemaining, setTimeRemaining] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });

  useEffect(() => {
    function updateCountdown() {
      const now = new Date();
      // Calculate next Sunday at 23:59:59
      const dayOfWeek = now.getDay(); // 0 is Sunday
      const daysUntilSunday = dayOfWeek === 0 ? 0 : 7 - dayOfWeek;
      const targetDate = new Date(now);
      targetDate.setDate(now.getDate() + daysUntilSunday);
      targetDate.setHours(23, 59, 59, 999);

      const diffMs = targetDate.getTime() - now.getTime();
      if (diffMs <= 0) {
        setTimeRemaining({ days: 0, hours: 0, minutes: 0, seconds: 0 });
        return;
      }

      const totalSecs = Math.floor(diffMs / 1000);
      const days = Math.floor(totalSecs / (3600 * 24));
      const hours = Math.floor((totalSecs % (3600 * 24)) / 3600);
      const minutes = Math.floor((totalSecs % 3600) / 60);
      const seconds = totalSecs % 60;

      setTimeRemaining({ days, hours, minutes, seconds });
    }

    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, []);

  const currentCount = progressMap[activeChallenge.id] || 0;
  const isCompleted = currentCount >= activeChallenge.target;
  const percentage = Math.min(100, Math.round((currentCount / activeChallenge.target) * 100));

  // Audio Fanfare on Challenge Completion
  const playVictorySound = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const startTime = ctx.currentTime + idx * 0.14;
        osc.frequency.setValueAtTime(freq, startTime);
        gain.gain.setValueAtTime(0.01, startTime);
        gain.gain.exponentialRampToValueAtTime(0.3, startTime + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.5);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + 0.5);
      });
    } catch {
      // Audio blocked or unsupported
    }
  };

  const handleAddProgress = (increment: number) => {
    const newCount = Math.max(0, currentCount + increment);
    const updated = { ...progressMap, [activeChallenge.id]: newCount };
    setProgressMap(updated);
    localStorage.setItem(weekStorageKey, JSON.stringify(updated));

    if (newCount >= activeChallenge.target && !isCompleted) {
      // Just completed!
      playVictorySound();
      setShowCelebrationModal(true);

      if (!unlockedTrophies.includes(activeChallenge.id)) {
        const newTrophies = [...unlockedTrophies, activeChallenge.id];
        setUnlockedTrophies(newTrophies);
        localStorage.setItem(trophiesStorageKey, JSON.stringify(newTrophies));
      }
    }
  };

  const handleResetChallenge = () => {
    if (window.confirm('هل تريد إعادة تعيين تقدم هذا التحدي؟')) {
      const updated = { ...progressMap, [activeChallenge.id]: 0 };
      setProgressMap(updated);
      localStorage.setItem(weekStorageKey, JSON.stringify(updated));
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Main Challenge Hero Card */}
      <div
        className={`relative overflow-hidden rounded-3xl p-6 sm:p-8 border ${activeChallenge.borderColor} bg-gradient-to-br from-[#171010] via-[#111114] to-[#0B0B0E] shadow-[0_20px_60px_rgba(0,0,0,0.8)]`}
        style={{
          boxShadow: isCompleted
            ? `0 15px 40px ${activeChallenge.glowColor}`
            : '0 14px 40px rgba(0,0,0,0.65)',
        }}
      >
        {/* Background Ambient Glow */}
        <div
          className="absolute -top-24 -left-24 w-80 h-80 rounded-full blur-3xl opacity-15 pointer-events-none transition-all duration-700"
          style={{ background: activeChallenge.glowColor }}
        />

        <div className="relative z-10 space-y-6">
          {/* Top Bar: Badge, Title & Countdown */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-2 max-w-xl">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 text-xs font-black text-orange-400">
                  <Trophy className="w-4 h-4 text-red-500" />
                  <span>تحدي الأسبوع الرياضي #{currentWeekNumber}</span>
                </span>

                {isCompleted ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/40 text-xs font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" />
                    <span>تحدي مكتمل ومُنجز بنجاح! 🏆</span>
                  </span>
                ) : (
                  <span className="text-[11px] text-stone-400 bg-[#0B0B0E] px-2.5 py-1 rounded-xl border border-white/[0.08] font-mono">
                    مكافأة: +{activeChallenge.xpPoints} XP + وسام افتراضي
                  </span>
                )}
              </div>

              <h2 className="text-2xl sm:text-3xl font-black text-[#F8F7F4] flex items-center gap-2.5">
                <span>{activeChallenge.badgeIcon}</span>
                <span>{activeChallenge.title}</span>
              </h2>

              <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                {activeChallenge.description}
              </p>
            </div>

            {/* Countdown Timer Box */}
            <div className="p-4 rounded-2xl bg-[#0B0B0E] border border-white/[0.08] space-y-2 text-center min-w-[200px] shadow-lg">
              <div className="flex items-center justify-center gap-1.5 text-stone-400 text-xs font-bold">
                <Clock className="w-3.5 h-3.5 text-orange-400" />
                <span>الوقت المتبقي لانتهاء الأسبوع:</span>
              </div>

              <div className="flex items-center justify-center gap-2 font-mono tabular-nums font-black text-lg sm:text-xl text-[#F8F7F4]">
                <div className="p-1.5 rounded-xl bg-[#141418] border border-white/[0.07] min-w-[42px]">
                  <span className="text-orange-400">{timeRemaining.days}</span>
                  <div className="text-[9px] font-normal text-stone-400 font-sans">يوم</div>
                </div>
                <span className="text-stone-600">:</span>
                <div className="p-1.5 rounded-xl bg-[#141418] border border-white/[0.07] min-w-[42px]">
                  <span>{String(timeRemaining.hours).padStart(2, '0')}</span>
                  <div className="text-[9px] font-normal text-stone-400 font-sans">ساعة</div>
                </div>
                <span className="text-stone-600">:</span>
                <div className="p-1.5 rounded-xl bg-[#141418] border border-white/[0.07] min-w-[42px]">
                  <span>{String(timeRemaining.minutes).padStart(2, '0')}</span>
                  <div className="text-[9px] font-normal text-stone-400 font-sans">دقيقة</div>
                </div>
                <span className="text-stone-600">:</span>
                <div className="p-1.5 rounded-xl bg-[#141418] border border-white/[0.07] min-w-[42px]">
                  <span className="text-red-400">{String(timeRemaining.seconds).padStart(2, '0')}</span>
                  <div className="text-[9px] font-normal text-stone-400 font-sans">ثانية</div>
                </div>
              </div>
            </div>
          </div>

          {/* Progress Bar & Numerical Metrics */}
          <div className="p-5 rounded-2xl bg-[#0B0B0E] border border-white/[0.07] space-y-3">
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <div className="flex items-center gap-2">
                <span className="text-stone-300 font-bold">التقدم المنجز حتى الآن:</span>
                <span className="font-mono tabular-nums text-base font-black text-[#F8F7F4]">
                  {currentCount}{' '}
                  <span className="text-xs font-normal text-stone-400 font-sans">
                    / {activeChallenge.target} {activeChallenge.unit}
                  </span>
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span className="font-mono tabular-nums font-black text-orange-400 text-base">{percentage}%</span>
                {currentCount > 0 && (
                  <button
                    onClick={handleResetChallenge}
                    aria-label="إعادة تعيين التقدم"
                    className="p-1 text-stone-500 hover:text-red-400 transition cursor-pointer"
                    title="إعادة تعيين التقدم"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* High-Impact Visual Progress Bar */}
            <div className="relative w-full h-4 bg-[#18181D] rounded-full overflow-hidden p-0.5 border border-white/[0.08] shadow-inner">
              <div
                className={`h-full rounded-full transition-all duration-500 bg-gradient-to-r ${activeChallenge.accentGradient} relative`}
                style={{ width: `${percentage}%` }}
              />
            </div>

            {/* Milestone Checkpoints */}
            <div className="grid grid-cols-4 text-center text-[10px] text-stone-500 pt-1">
              <div className={`${percentage >= 25 ? 'text-orange-400 font-bold' : ''}`}>
                🥉 25% (بداية القوة)
              </div>
              <div className={`${percentage >= 50 ? 'text-amber-400 font-bold' : ''}`}>
                🥈 50% (نصف المسافة)
              </div>
              <div className={`${percentage >= 75 ? 'text-red-400 font-bold' : ''}`}>
                🥇 75% (الخطوة الأخيرة)
              </div>
              <div className={`${percentage >= 100 ? 'text-amber-300 font-bold' : ''}`}>
                👑 100% (المكافأة)
              </div>
            </div>
          </div>

          {/* Action Log Increment Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-stone-300 ml-1">تسجيل إنجاز سريع:</span>
              {activeChallenge.quickIncrements.map((inc) => (
                <button
                  key={inc}
                  onClick={() => handleAddProgress(inc)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-red-600 to-orange-500 hover:from-red-500 hover:to-orange-400 text-xs font-black text-white shadow-[0_4px_16px_rgba(220,38,38,0.3)] transition transform active:scale-95 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>
                    +{inc} {activeChallenge.unit}
                  </span>
                </button>
              ))}

              <button
                onClick={() => handleAddProgress(-activeChallenge.quickIncrements[0])}
                disabled={currentCount <= 0}
                className="px-3 py-2 rounded-xl bg-[#16161B] hover:bg-red-950/60 text-stone-400 hover:text-red-300 border border-white/[0.08] text-xs font-bold transition disabled:opacity-40 cursor-pointer"
                title="تراجع"
              >
                تراجع
              </button>
            </div>

            {isCompleted && (
              <button
                onClick={() => setShowCelebrationModal(true)}
                className="py-2.5 px-4 rounded-xl bg-gradient-to-r from-red-600 via-orange-500 to-amber-500 hover:from-red-500 hover:to-amber-400 text-white font-black text-xs flex items-center gap-1.5 shadow-[0_6px_20px_rgba(249,115,22,0.35)] transition transform active:scale-95 cursor-pointer"
              >
                <Award className="w-4 h-4" />
                <span>عرض شهادة الإنجاز والوسام 📜</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Select Other Weekly Challenges & Trophy Vault */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Weekly Challenges Carousel / Selector (8 COLS) */}
        <div className="lg:col-span-8 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-[#F8F7F4]">
              <Zap className="w-4 h-4 text-orange-400" />
              <span>تحديات اللياقة الأسبوعية المتاحة (اختر للتبديل):</span>
            </div>
            <span className="text-xs text-stone-400">{WEEKLY_CHALLENGES.length} تحديات</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {WEEKLY_CHALLENGES.map((challenge) => {
              const isSelected = challenge.id === activeChallenge.id;
              const count = progressMap[challenge.id] || 0;
              const completed = count >= challenge.target;
              const pct = Math.min(100, Math.round((count / challenge.target) * 100));

              return (
                <button
                  key={challenge.id}
                  type="button"
                  onClick={() => setSelectedChallengeId(challenge.id)}
                  className={`text-right cursor-pointer p-4 rounded-2xl border transition-all duration-200 relative flex flex-col justify-between ${
                    isSelected
                      ? 'bg-[#141112] border-orange-500/60 shadow-[0_6px_22px_rgba(249,115,22,0.16)] ring-1 ring-orange-500/35'
                      : 'bg-[#111114] border-white/[0.08] hover:border-orange-500/35 hover:bg-[#151519]'
                  }`}
                >
                  <div className="space-y-1.5 w-full">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-lg">{challenge.badgeIcon}</span>
                      {completed ? (
                        <span className="text-[10px] font-bold text-amber-300 bg-amber-500/15 px-2 py-0.5 rounded-lg border border-amber-500/30">
                          مكتمل 🏆
                        </span>
                      ) : (
                        <span className="text-[10px] text-stone-400 font-mono tabular-nums">
                          الهدف: {challenge.target} {challenge.unit}
                        </span>
                      )}
                    </div>

                    <h4 className="text-sm font-bold text-[#F8F7F4] truncate">{challenge.title}</h4>
                    <p className="text-[11px] text-stone-400 line-clamp-2 leading-relaxed">
                      {challenge.subtitle}
                    </p>
                  </div>

                  <div className="w-full pt-3 mt-2 border-t border-white/[0.07] flex items-center justify-between text-xs">
                    <span className="text-orange-400 font-mono tabular-nums font-bold">
                      {count} / {challenge.target} ({pct}%)
                    </span>
                    <span className="text-[11px] text-stone-400 font-medium">
                      {isSelected ? 'المحدد حالياً ✓' : 'اختيار التحدي'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Virtual Trophy Vault / خزنة الأوسمة والجوائز (4 COLS) */}
        <div className="lg:col-span-4 p-5 rounded-3xl bg-[#111114] border border-orange-500/25 shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
            <div className="flex items-center gap-2 text-[#F8F7F4] font-bold text-sm">
              <Trophy className="w-4 h-4 text-orange-400" />
              <span>خزنة الأوسمة الافتراضية</span>
            </div>
            <span className="text-[10px] bg-orange-500/15 text-orange-300 font-mono px-2 py-0.5 rounded-lg border border-orange-500/30">
              {unlockedTrophies.length} أوسمة مكتسبة
            </span>
          </div>

          <p className="text-xs text-stone-400 leading-relaxed">
            كل تحدٍ أسبوعي تكمله يمنحك وساماً رياضياً دائماً يضاف لملف إنجازاتك الرياضية مع نقاط XP.
          </p>

          <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
            {WEEKLY_CHALLENGES.map((challenge) => {
              const isUnlocked =
                unlockedTrophies.includes(challenge.id) ||
                (progressMap[challenge.id] || 0) >= challenge.target;

              return (
                <div
                  key={challenge.id}
                  className={`p-3 rounded-2xl border transition flex items-center gap-3 ${
                    isUnlocked
                      ? 'bg-orange-950/20 border-orange-500/40 shadow-sm'
                      : 'bg-[#0B0B0E] border-white/[0.06] opacity-55'
                  }`}
                >
                  <div className="text-2xl p-1.5 rounded-xl bg-[#16161B] border border-white/[0.08] shrink-0">
                    {challenge.badgeIcon}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h5 className="text-xs font-bold text-[#F8F7F4] truncate">{challenge.badgeName}</h5>
                      <span className="text-[10px] text-orange-400 font-mono font-bold">
                        +{challenge.xpPoints} XP
                      </span>
                    </div>
                    <div className="text-[10px] text-stone-400 mt-0.5">
                      {isUnlocked ? (
                        <span className="text-amber-300 font-bold flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>تم الإنجاز · لقب: {challenge.honorTitle}</span>
                        </span>
                      ) : (
                        <span>يتطلب إتمام: {challenge.target} {challenge.unit}</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {onAskCoach && (
            <button
              type="button"
              onClick={() =>
                onAskCoach(
                  `أنا أشارك حالياً في "${activeChallenge.title}" (الهدف: ${activeChallenge.target} ${activeChallenge.unit}). اعطني 3 نصائح تكنيك واستشفاء لإنهاء التحدي بدون إجهاد.`,
                  `خطة إنهاء ${activeChallenge.title}`
                )
              }
              className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-red-600/20 to-orange-500/20 hover:from-red-600 hover:to-orange-500 text-orange-300 hover:text-white text-xs font-bold transition flex items-center justify-center gap-1.5 border border-orange-500/35 cursor-pointer"
            >
              {aiAccess.allowed ? <Sparkles className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              <span>استشر فورمة FORMA لإنهاء التحدي</span>
              {!aiAccess.allowed && (
                <span className="px-1.5 py-0.5 rounded bg-orange-500/25 text-orange-200 border border-orange-400/40 text-[10px] font-black">
                  Pro
                </span>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Virtual Reward & Digital Achievement Certificate Modal */}
      {showCelebrationModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fadeIn">
          <div className="relative w-full max-w-lg bg-[#111114] border border-orange-500/45 rounded-3xl shadow-[0_30px_90px_rgba(239,68,68,0.22)] p-6 sm:p-8 text-center space-y-5 overflow-hidden">
            {/* Background Glow */}
            <div className="absolute top-0 left-1/2 transform -translate-x-1/2 w-64 h-64 bg-orange-500/15 rounded-full blur-3xl pointer-events-none" />

            <button
              onClick={() => setShowCelebrationModal(false)}
              aria-label="إغلاق الشهادة"
              className="absolute top-4 left-4 p-2 rounded-full bg-[#18181D] hover:bg-red-600/25 text-stone-400 hover:text-red-300 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Huge Animated Trophy */}
            <div className="relative inline-block animate-bounce-short">
              <div className="w-24 h-24 rounded-3xl bg-gradient-to-tr from-red-600 via-orange-500 to-amber-400 flex items-center justify-center text-5xl shadow-[0_0_45px_rgba(249,115,22,0.45)] mx-auto">
                {activeChallenge.badgeIcon}
              </div>
              <span className="absolute -bottom-2 -right-2 p-1.5 rounded-full bg-amber-400 text-[#08080A] shadow-md">
                <CheckCircle2 className="w-5 h-5 fill-current" />
              </span>
            </div>

            <div className="space-y-1">
              <span className="text-xs font-bold text-orange-400 uppercase tracking-wider">
                تهانينا الحارة يا بطل! 🎉
              </span>
              <h3 className="text-xl sm:text-2xl font-black text-[#F8F7F4]">
                تم إنجاز {activeChallenge.title}
              </h3>
              <p className="text-xs text-stone-300">
                أثبتّ إرادة وانضباطاً استثنائياً هذا الأسبوع وحققت الهدف المطلوب بالكامل!
              </p>
            </div>

            {/* Official Digital Certificate Card */}
            <div className="p-5 rounded-2xl bg-[#0B0B0E] border border-orange-500/35 shadow-inner text-right space-y-3">
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-2">
                <span className="text-[10px] font-bold text-orange-400 font-mono">FEKRA AI FITNESS CERTIFICATE</span>
                <span className="text-[10px] text-stone-400">الأسبوع #{currentWeekNumber}</span>
              </div>

              <div className="space-y-1 text-center py-1">
                <div className="text-xs text-stone-400">تُمنح هذه الشهادة الافتراضية والوسام إلى:</div>
                <div className="text-lg font-black text-[#F8F7F4] font-mono">{userName}</div>
                <div className="text-xs font-bold text-orange-300">
                  نظير إتمام: {activeChallenge.target} {activeChallenge.unit} ({activeChallenge.title})
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/[0.08] text-center text-xs">
                <div className="p-2 rounded-xl bg-[#111114] border border-white/[0.07]">
                  <div className="text-[10px] text-stone-400">اللقب المكتسب</div>
                  <div className="font-bold text-orange-400 mt-0.5">{activeChallenge.honorTitle}</div>
                </div>
                <div className="p-2 rounded-xl bg-[#111114] border border-white/[0.07]">
                  <div className="text-[10px] text-stone-400">نقاط الخبرة XP</div>
                  <div className="font-bold text-red-400 font-mono mt-0.5">+{activeChallenge.xpPoints} XP</div>
                </div>
              </div>
            </div>

            <div className="pt-2">
              <button
                onClick={() => setShowCelebrationModal(false)}
                className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-red-600 via-red-500 to-orange-500 hover:from-red-500 hover:via-orange-500 hover:to-amber-500 text-white font-black text-sm shadow-[0_8px_24px_rgba(220,38,38,0.35)] transition transform active:scale-95 cursor-pointer"
              >
                استلام المكافأة وإغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
