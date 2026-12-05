/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  Dumbbell,
  Clock,
  Play,
  Pause,
  RotateCcw,
  AlertCircle,
  Volume2,
  Sparkles,
  Layers,
  Home,
  CheckCircle2,
  X,
  Zap,
  TrendingUp,
  Trophy,
  Lock,
  Crown,
} from 'lucide-react';
import { ALL_EXERCISES, HOME_EXERCISES, GYM_EXERCISES, Exercise } from '../data/exercises-data';
import { CartoonExerciseIllustration } from './CartoonExerciseIllustration';
import { WorkoutStrengthTracker } from './WorkoutStrengthTracker';
import { WeeklyChallenge } from './WeeklyChallenge';
import { UserStats, formatGoalLabel } from '../utils/fitness-calculator';
import { useAuth } from '../context/AuthContext';

interface GymPageProps {
  userStats: UserStats;
  currentExtra: { workoutDays: number; location: string; budgetEGP: number };
  onAskCoach: (prompt: string, title?: string) => void;
  onOpenProfile: () => void;
  onRequireUpgrade?: (reason?: string) => void;
}

export const GymPage: React.FC<GymPageProps> = ({
  userStats,
  currentExtra,
  onAskCoach,
  onOpenProfile,
  onRequireUpgrade,
}) => {
  const { checkFeatureAccess } = useAuth();
  const strengthAccess = checkFeatureAccess('strength_analytics');
  const aiAccess = checkFeatureAccess('ai_chat');
  const [selectedCategory, setSelectedCategory] = useState<'all' | 'home' | 'gym'>('gym');
  const [selectedMuscle, setSelectedMuscle] = useState<string>('الكل');
  const [selectedExercise, setSelectedExercise] = useState<Exercise | null>(null);

  // Rest Timer State
  const [timerSeconds, setTimerSeconds] = useState<number>(60);
  const [initialTime, setInitialTime] = useState<number>(60);
  const [isTimerRunning, setIsTimerRunning] = useState<boolean>(false);

  // Sub Tab: Challenge vs Tracker vs Library vs Splits vs Rest Timer
  const [gymSubTab, setGymSubTab] = useState<'challenge' | 'tracker' | 'library' | 'splits' | 'timer'>('challenge');

  // Timer interval
  useEffect(() => {
    let interval: any = null;
    if (isTimerRunning && timerSeconds > 0) {
      interval = setInterval(() => {
        setTimerSeconds((prev) => prev - 1);
      }, 1000);
    } else if (timerSeconds === 0 && isTimerRunning) {
      setIsTimerRunning(false);
      playTimerBeep();
    }
    return () => clearInterval(interval);
  }, [isTimerRunning, timerSeconds]);

  const playTimerBeep = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.8);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.8);
    } catch (e) {
      // Audio not permitted
    }
  };

  const handleSetTimer = (secs: number) => {
    setInitialTime(secs);
    setTimerSeconds(secs);
    setIsTimerRunning(false);
  };

  // Filter exercises
  const getExercisesPool = () => {
    if (selectedCategory === 'home') return HOME_EXERCISES;
    if (selectedCategory === 'gym') return GYM_EXERCISES;
    return ALL_EXERCISES;
  };

  const filteredExercises = getExercisesPool().filter((ex) => {
    if (selectedMuscle !== 'الكل' && ex.muscleGroup !== selectedMuscle) return false;
    return true;
  });

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Gym Hero Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-[#191010] via-[#111114] to-[#0B0B0E] border border-red-500/30 shadow-[0_20px_50px_rgba(0,0,0,0.65)] relative overflow-hidden">
        <div className="absolute -top-24 -left-24 w-72 h-72 bg-red-600/14 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-72 h-72 bg-orange-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="max-w-3xl space-y-3 relative z-10">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-orange-400">
            <Dumbbell className="w-4 h-4 text-red-500" />
            <span>قسم الجيم والتمارين وتتبع القوة</span>
          </div>

          <h2 className="text-2xl sm:text-3xl font-black text-[#F8F7F4] tracking-tight">
            سجل أوزانك وتطور قوتك اليومي + تمارين مشروحة بصور 3D أيقونية
          </h2>

          <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
            تابع زيادة أوزانك أسبوعياً مع رسم بياني لتطور القوة (1RM)، بالإضافة لمكتبة تضم <strong className="text-red-400">10 تمارين جيم</strong> و <strong className="text-orange-400">10 تمارين منزلية</strong> مع صور 3D أيقونية توضح شكل التمرين والعضلة المستهدفة بدقة لتفادي الإصابات.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <div className="text-xs bg-[#0B0B0E] px-3.5 py-2 rounded-xl border border-white/[0.08] text-stone-300">
              مكان تمرينك الحالي: <strong className="text-orange-400 font-bold">{currentExtra.location}</strong>
            </div>
            <div className="text-xs bg-[#0B0B0E] px-3.5 py-2 rounded-xl border border-white/[0.08] text-stone-300">
              الأيام المتاحة: <strong className="text-red-400 font-bold">{currentExtra.workoutDays} أيام أسبوعياً</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Quick AI Command Chips for Gym (Pro & VIP Only) */}
      <div className="p-4 rounded-2xl bg-[#111114] border border-white/[0.08] space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 text-xs font-bold text-orange-400">
            <Zap className="w-4 h-4 text-red-500" />
            <span>أوامر التمارين السريعة (كوتش فورمة FORMA):</span>
          </div>
          {!aiAccess.allowed && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-orange-500/15 text-orange-300 border border-orange-500/35 text-[10px] font-black">
              <Lock className="w-3 h-3" />
              متاح في Pro و VIP فقط
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => onAskCoach(`كيف أطبق مبدأ الزيادة التدريجية (Progressive Overload) في الأوزان أسبوعياً دون التعرض لإصابة؟`, 'مبدأ زيادة الأوزان')}
            className="shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#16161B] hover:bg-gradient-to-r hover:from-red-600/20 hover:to-orange-500/20 border border-orange-500/25 hover:border-orange-500/50 text-xs font-bold text-stone-200 hover:text-orange-200 transition cursor-pointer"
          >
            {!aiAccess.allowed && <Lock className="w-3 h-3 text-orange-400" />}
            <span>📈</span>
            <span>طريقة زيادة الأوزان أسبوعياً</span>
          </button>

          <button
            type="button"
            onClick={() => onAskCoach(`اعملي جدول تمرين لمدة 4 أسابيع: ${currentExtra.workoutDays} أيام في الأسبوع في ${currentExtra.location} لهدف ${formatGoalLabel(userStats.goal)}.`, 'جدول تمرين 4 أسابيع')}
            className="shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#16161B] hover:bg-gradient-to-r hover:from-red-600/20 hover:to-orange-500/20 border border-orange-500/25 hover:border-orange-500/50 text-xs font-bold text-stone-200 hover:text-orange-200 transition cursor-pointer"
          >
            {!aiAccess.allowed && <Lock className="w-3 h-3 text-orange-400" />}
            <span>🏋️</span>
            <span>جدول تمرين 4 أسابيع</span>
          </button>

          <button
            type="button"
            onClick={() => onAskCoach(`اعملي تمرينة 20 دقيقة في البيت من غير أي أجهزة إطلاقاً لمستوى مبتدئ إلى متوسط لهدف ${formatGoalLabel(userStats.goal)}.`, 'تمرين منزلي 20 دقيقة')}
            className="shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#16161B] hover:bg-gradient-to-r hover:from-red-600/20 hover:to-orange-500/20 border border-orange-500/25 hover:border-orange-500/50 text-xs font-bold text-stone-200 hover:text-orange-200 transition cursor-pointer"
          >
            {!aiAccess.allowed && <Lock className="w-3 h-3 text-orange-400" />}
            <span>🏠</span>
            <span>تمرين 20 دقيقة بالبيت</span>
          </button>

          <button
            type="button"
            onClick={() => onAskCoach(`اشرحلي تكنيك تمرين السكوات بالتفصيل وأخطر 3 أخطاء تسبب إصابة للركبة والظهر.`, 'شرح تكنيك السكوات')}
            className="shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#16161B] hover:bg-gradient-to-r hover:from-red-600/20 hover:to-orange-500/20 border border-orange-500/25 hover:border-orange-500/50 text-xs font-bold text-stone-200 hover:text-orange-200 transition cursor-pointer"
          >
            {!aiAccess.allowed && <Lock className="w-3 h-3 text-orange-400" />}
            <span>🎯</span>
            <span>شرح الحركة الصح وتجنب الإصابات</span>
          </button>
        </div>
      </div>

      {/* Sub Tabs Selector */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {[
            { id: 'challenge', label: '🏆 تحدي الأسبوع', icon: Trophy },
            { id: 'tracker', label: '📊 سجل الأوزان وتطور القوة', icon: TrendingUp },
            { id: 'library', label: '🏋️‍♂️ التمارين وشكل الحركة 3D', icon: Dumbbell },
            { id: 'splits', label: '📋 جداول التقسيم (3 / 4 / 5 أيام)', icon: Layers },
            { id: 'timer', label: '⏱️ مؤقت الراحة التفاعلي', icon: Clock },
          ].map((tab) => {
            const isActive = gymSubTab === tab.id;
            const isLockedTracker = tab.id === 'tracker' && !strengthAccess.allowed;
            return (
              <button
                key={tab.id}
                onClick={() => setGymSubTab(tab.id as any)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold whitespace-nowrap transition border cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white border-orange-400/40 shadow-[0_6px_20px_rgba(220,38,38,0.3)]'
                    : 'bg-[#111114] text-stone-400 border-white/[0.08] hover:text-white hover:border-orange-500/35 hover:bg-[#16161B]'
                }`}
              >
                <span>{tab.label}</span>
                {isLockedTracker && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-orange-500/20 text-orange-300 border border-orange-500/40 text-[10px] font-black">
                    <Lock className="w-2.5 h-2.5" />
                    Pro
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* VIEW: WEEKLY CHALLENGE */}
      {gymSubTab === 'challenge' && (
        <WeeklyChallenge userStats={userStats} onAskCoach={onAskCoach} />
      )}

      {/* VIEW: WORKOUT STRENGTH TRACKER & RECHARTS (PRO / VIP) */}
      {gymSubTab === 'tracker' && (
        strengthAccess.allowed ? (
          <WorkoutStrengthTracker userStats={userStats} />
        ) : (
          <div className="p-6 sm:p-10 rounded-3xl bg-gradient-to-br from-[#181113] via-[#111115] to-[#0B0B0E] border border-orange-500/35 shadow-[0_20px_60px_rgba(0,0,0,0.7)] text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-red-600 to-orange-500 flex items-center justify-center mx-auto shadow-[0_10px_30px_rgba(220,38,38,0.4)] border border-orange-300/30">
              <Lock className="w-7 h-7 text-white" />
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-orange-500/15 border border-orange-500/35 text-orange-300 text-xs font-black">
              <Crown className="w-3.5 h-3.5" />
              <span>ميزة حصرية لباقة Pro الاحترافية و VIP النخبة</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-black text-[#F8F7F4]">
              سجل الأوزان وتطور القوة الأسبوعي (1RM)
            </h3>
            <p className="text-xs sm:text-sm text-stone-400 max-w-xl mx-auto leading-relaxed">
              {strengthAccess.reason} تتبّع أوزانك في كل جلسة، احسب أقصى وزن تقديري (1RM) تلقائياً، وشاهد تطور قوتك العضلية عبر رسوم بيانية تفاعلية محفوظة سحابياً.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => onRequireUpgrade?.(strengthAccess.reason)}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-red-600 via-orange-600 to-amber-500 hover:from-red-500 hover:to-amber-400 text-white font-black text-sm shadow-[0_8px_28px_rgba(234,88,12,0.4)] transition cursor-pointer"
              >
                <Crown className="w-4 h-4" />
                <span>ترقية إلى باقة Pro لفتح سجل القوة</span>
              </button>
            </div>
          </div>
        )
      )}

      {/* VIEW 1: EXERCISE LIBRARY (10 HOME + 10 GYM) */}
      {gymSubTab === 'library' && (
        <div className="space-y-6">
          {/* Main Category Switcher (Home 10 vs Gym 10) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-[#111114] p-1.5 rounded-2xl border border-white/[0.08]">
            <button
              onClick={() => setSelectedCategory('home')}
              className={`flex items-center justify-center gap-2 py-3 px-3 rounded-xl font-black text-xs sm:text-sm transition cursor-pointer ${
                selectedCategory === 'home'
                  ? 'bg-gradient-to-r from-orange-600 to-red-600 text-white shadow-[0_4px_16px_rgba(234,88,12,0.3)]'
                  : 'text-stone-400 hover:text-white hover:bg-[#18181D]'
              }`}
            >
              <Home className="w-4 h-4" />
              <span>التمارين المنزلية (10 تمارين)</span>
            </button>

            <button
              onClick={() => setSelectedCategory('gym')}
              className={`flex items-center justify-center gap-2 py-3 px-3 rounded-xl font-black text-xs sm:text-sm transition cursor-pointer ${
                selectedCategory === 'gym'
                  ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white shadow-[0_4px_16px_rgba(220,38,38,0.35)]'
                  : 'text-stone-400 hover:text-white hover:bg-[#18181D]'
              }`}
            >
              <Dumbbell className="w-4 h-4" />
              <span>تمارين الجيم (10 تمارين)</span>
            </button>

            <button
              onClick={() => setSelectedCategory('all')}
              className={`flex items-center justify-center gap-2 py-3 px-3 rounded-xl font-bold text-xs sm:text-sm transition cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-[#1D1716] text-orange-300 border border-orange-500/40'
                  : 'text-stone-400 hover:text-white hover:bg-[#18181D]'
              }`}
            >
              <span>عرض الكل (20 تمريناً)</span>
            </button>
          </div>

          {/* Muscle Group Filter */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 p-2 rounded-2xl bg-[#111114] border border-white/[0.08]">
            {['الكل', 'الصدر', 'الظهر', 'الأرجل', 'الأكتاف', 'الذراعين', 'البطن والكور', 'شامل وحرق دهون'].map((m) => (
              <button
                key={m}
                onClick={() => setSelectedMuscle(m)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap border cursor-pointer ${
                  selectedMuscle === m
                    ? 'bg-orange-500/20 text-orange-300 border-orange-500/50 shadow-sm'
                    : 'bg-[#16161B] text-stone-400 border-white/[0.06] hover:text-white hover:border-orange-500/30'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          {/* Exercise Grid with Cartoon Illustrations */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-5">
            {filteredExercises.map((ex) => (
              <button
                key={ex.id}
                type="button"
                onClick={() => setSelectedExercise(ex)}
                className="text-right cursor-pointer group p-5 rounded-3xl bg-[#111114] border border-white/[0.08] hover:border-orange-500/50 transition-all duration-300 shadow-[0_8px_24px_rgba(0,0,0,0.5)] hover:shadow-[0_12px_32px_rgba(239,68,68,0.12)] flex flex-col justify-between"
              >
                <div className="flex items-start gap-4 w-full">
                  {/* 3D Iconic Exercise Illustration */}
                  <div className="shrink-0 p-1 rounded-2xl bg-[#0B0B0E] border border-orange-500/20 group-hover:border-orange-500/55 shadow-[0_8px_22px_rgba(0,0,0,0.65)] transition overflow-hidden">
                    <CartoonExerciseIllustration
                      iconType={ex.cartoonIcon}
                      alt={ex.nameAr}
                      className="w-24 h-24 sm:w-28 sm:h-28"
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-[#18181D] text-orange-300 border border-orange-500/25">
                        {ex.category === 'home' ? 'تمرين منزلي 🏠' : 'تمرين جيم 🏋️'}
                      </span>
                      <span className="text-[10px] text-stone-400 font-mono tabular-nums">
                        {ex.sets} · {ex.reps}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-[#F8F7F4] group-hover:text-orange-300 transition truncate">
                      {ex.nameAr}
                    </h3>
                    <div className="text-[11px] font-mono text-stone-500 mb-2 truncate">{ex.nameEn}</div>

                    <div className="text-xs text-stone-300 space-y-0.5">
                      <div>
                        <strong className="text-red-400">العضلة:</strong> {ex.targetMuscle}
                      </div>
                      <div className="text-[11px] text-stone-400">
                        <strong>الأدوات:</strong> {ex.equipment}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="w-full mt-4 pt-3 border-t border-white/[0.07] flex items-center justify-between text-xs text-orange-400 font-bold group-hover:text-orange-300">
                  <span>عرض خطوات الحركة والتنفس والبدائل</span>
                  <span className="text-lg">←</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* VIEW 2: SPLITS */}
      {gymSubTab === 'splits' && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-[#111114] border border-white/[0.08]">
            <h3 className="text-base font-bold text-[#F8F7F4] mb-1">
              جداول تقسيم التمرين الأسبوعية الموصى بها حسب أيامك ({currentExtra.workoutDays} أيام)
            </h3>
            <p className="text-xs text-stone-400">
              اختر الجدول المناسب لنمط حياتك والتزم به لمدة 4 أسابيع متتالية مع زيادة الأوزان تدريجياً.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="p-5 rounded-3xl bg-[#111114] border border-orange-500/30 space-y-3">
              <span className="text-xs font-bold text-orange-300 bg-orange-500/15 px-2.5 py-0.5 rounded-lg border border-orange-500/30 inline-block">
                3 أيام أسبوعياً
              </span>
              <h4 className="text-base font-bold text-[#F8F7F4]">جدول الجسم كامل (Full Body)</h4>
              <p className="text-xs text-stone-300 leading-relaxed">
                أفضل جدول علمياً للمبتدئين ولأي شخص وقته ضيق. يحفز العضلات 3 مرات في الأسبوع دون إجهاد عصبي.
              </p>
            </div>

            <div className="p-5 rounded-3xl bg-[#111114] border border-red-500/35 space-y-3">
              <span className="text-xs font-bold text-red-300 bg-red-500/15 px-2.5 py-0.5 rounded-lg border border-red-500/30 inline-block">
                4 أيام أسبوعياً
              </span>
              <h4 className="text-base font-bold text-[#F8F7F4]">علوي / سفلي (Upper / Lower)</h4>
              <p className="text-xs text-stone-300 leading-relaxed">
                المعيار الذهبي لبناء العضلات والقوة. يومين للجزء العلوي ويومين للجزء السفلي مع استشفاء مثالي.
              </p>
            </div>

            <div className="p-5 rounded-3xl bg-[#111114] border border-amber-500/30 space-y-3">
              <span className="text-xs font-bold text-amber-300 bg-amber-500/15 px-2.5 py-0.5 rounded-lg border border-amber-500/30 inline-block">
                5 أيام أسبوعياً
              </span>
              <h4 className="text-base font-bold text-[#F8F7F4]">دفع / سحب / أرجل (PPL)</h4>
              <p className="text-xs text-stone-300 leading-relaxed">
                للمستوى المتوسط والمتقدم. يعزل زوايا الحركة ويزيد من حجم التمرين لكل عضلة على حدة.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 3: REST TIMER */}
      {gymSubTab === 'timer' && (
        <div className="max-w-xl mx-auto p-6 sm:p-8 rounded-3xl bg-[#111114] border border-orange-500/30 shadow-[0_20px_50px_rgba(0,0,0,0.75)] text-center space-y-6">
          <div className="flex items-center justify-center gap-2 text-orange-400">
            <Clock className="w-6 h-6 text-red-500" />
            <h3 className="text-xl font-bold text-[#F8F7F4]">مؤقت الراحة التفاعلي بين المجموعات</h3>
          </div>

          <div className="relative w-40 h-40 sm:w-48 sm:h-48 mx-auto flex items-center justify-center rounded-full bg-[#0B0B0E] border-4 border-orange-500/45 shadow-[0_0_35px_rgba(239,68,68,0.2)]">
            <div className="text-center">
              <div className="text-4xl sm:text-5xl font-mono tabular-nums font-black text-[#F8F7F4]">
                {Math.floor(timerSeconds / 60)}:{String(timerSeconds % 60).padStart(2, '0')}
              </div>
              <div className="text-[11px] text-orange-400 font-bold uppercase mt-1">
                {isTimerRunning ? 'وقت الراحة جارٍ...' : timerSeconds === 0 ? 'انتهت الراحة! ابدأ مجموعتك 💪' : 'جاهز'}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-center gap-2 flex-wrap">
            {[30, 45, 60, 90, 120].map((secs) => (
              <button
                key={secs}
                onClick={() => handleSetTimer(secs)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition border cursor-pointer ${
                  initialTime === secs
                    ? 'bg-orange-500/20 text-orange-300 border-orange-500/60'
                    : 'bg-[#16161B] text-stone-400 border-white/[0.08] hover:text-white'
                }`}
              >
                {secs} ثانية
              </button>
            ))}
          </div>

          <div className="flex items-center justify-center gap-3">
            <button
              onClick={() => setIsTimerRunning(!isTimerRunning)}
              className="py-3 px-6 rounded-2xl bg-gradient-to-r from-red-600 via-red-500 to-orange-500 hover:from-red-500 hover:via-orange-500 hover:to-amber-500 text-white font-black text-sm flex items-center gap-2 shadow-[0_8px_24px_rgba(220,38,38,0.38)] border border-orange-400/30 transition transform active:scale-95 cursor-pointer"
            >
              {isTimerRunning ? <Pause className="w-4 h-4 fill-white" /> : <Play className="w-4 h-4 fill-white" />}
              <span>{isTimerRunning ? 'إيقاف مؤقت' : 'بدء الراحة'}</span>
            </button>

            <button
              onClick={() => handleSetTimer(initialTime)}
              className="py-3 px-4 rounded-2xl bg-[#16161B] hover:bg-[#221A18] text-stone-300 hover:text-orange-200 font-bold text-xs flex items-center gap-1.5 transition border border-white/10 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>إعادة ضبط</span>
            </button>
          </div>
        </div>
      )}

      {/* EXERCISE DETAIL MODAL WITH CARTOON ILLUSTRATION */}
      {selectedExercise && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fadeIn">
          <div className="relative w-full max-w-2xl bg-[#111114] border border-orange-500/35 rounded-3xl shadow-[0_25px_70px_rgba(0,0,0,0.95)] overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 bg-[#0B0B0E] border-b border-white/[0.08]">
              <div className="flex items-center gap-3">
                <CartoonExerciseIllustration
                  iconType={selectedExercise.cartoonIcon}
                  alt={selectedExercise.nameAr}
                  className="w-12 h-12"
                />
                <div>
                  <h3 className="text-lg font-bold text-[#F8F7F4]">{selectedExercise.nameAr}</h3>
                  <div className="text-xs font-mono text-stone-500">{selectedExercise.nameEn}</div>
                </div>
              </div>
              <button
                onClick={() => setSelectedExercise(null)}
                aria-label="إغلاق تفاصيل التمرين"
                className="w-8 h-8 rounded-full bg-[#18181D] hover:bg-red-600/25 text-stone-400 hover:text-red-300 flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto text-xs sm:text-sm">
              {/* Prominent 3D Form Showcase */}
              <div className="flex flex-col sm:flex-row items-center gap-5 p-4 rounded-2xl bg-[#0B0B0E] border border-orange-500/25">
                <div className="shrink-0 rounded-2xl overflow-hidden border border-orange-500/30 shadow-[0_12px_36px_rgba(220,38,38,0.2)]">
                  <CartoonExerciseIllustration
                    iconType={selectedExercise.cartoonIcon}
                    alt={`شرح شكل تمرين ${selectedExercise.nameAr} ثلاثي الأبعاد`}
                    className="w-44 h-44 sm:w-48 sm:h-48"
                  />
                </div>
                <div className="flex-1 w-full grid grid-cols-2 gap-2.5">
                  <div className="p-3 rounded-xl bg-[#111114] border border-white/[0.07] text-center">
                    <div className="text-[10px] text-stone-400">العضلة الأساسية</div>
                    <div className="font-bold text-red-400 mt-0.5 text-xs">{selectedExercise.targetMuscle}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#111114] border border-white/[0.07] text-center">
                    <div className="text-[10px] text-stone-400">المكان والأدوات</div>
                    <div className="font-bold text-orange-400 mt-0.5 text-xs">{selectedExercise.equipment}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#111114] border border-white/[0.07] text-center">
                    <div className="text-[10px] text-stone-400">المجموعات والعدات</div>
                    <div className="font-bold text-[#F8F7F4] font-mono mt-0.5 text-xs">{selectedExercise.sets} · {selectedExercise.reps}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#111114] border border-white/[0.07] text-center">
                    <div className="text-[10px] text-stone-400">وقت الراحة</div>
                    <div className="font-bold text-amber-400 font-mono mt-0.5 text-xs">{selectedExercise.restSeconds} ثانية</div>
                  </div>
                </div>
              </div>

              {/* Step 1: Setup */}
              <div className="p-4 rounded-2xl bg-[#0B0B0E] border border-white/[0.07] space-y-1.5">
                <div className="text-xs font-bold text-orange-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-orange-400" />
                  <span>1. وضع البداية والتموضع الصحيح</span>
                </div>
                <p className="text-stone-300 leading-relaxed text-xs">{selectedExercise.setup}</p>
              </div>

              {/* Step 2: Execution */}
              <div className="p-4 rounded-2xl bg-[#0B0B0E] border border-white/[0.07] space-y-1.5">
                <div className="text-xs font-bold text-orange-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-orange-400" />
                  <span>2. مسار الحركة والانقباض العضلي الكامل</span>
                </div>
                <p className="text-stone-300 leading-relaxed text-xs">{selectedExercise.execution}</p>
              </div>

              {/* Step 3: Breathing */}
              <div className="p-4 rounded-2xl bg-orange-950/20 border border-orange-500/25 space-y-1.5">
                <div className="text-xs font-bold text-orange-300 flex items-center gap-1.5">
                  <Volume2 className="w-4 h-4 text-orange-400" />
                  <span>3. تكنيك النَفَس السليم (شهيق وزفير)</span>
                </div>
                <p className="text-stone-200 leading-relaxed text-xs">{selectedExercise.breathing}</p>
              </div>

              {/* Fatal Mistakes Warnings */}
              <div className="p-4 rounded-2xl bg-red-950/30 border border-red-500/35 space-y-1.5">
                <div className="text-xs font-bold text-red-400 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-red-400" />
                  <span>أخطر ٣ أخطاء شائعة (تجنبها فوراً لمنع الإصابة)</span>
                </div>
                <ul className="space-y-1 text-xs text-stone-300 list-disc list-inside">
                  {selectedExercise.fatalMistakes.map((m, idx) => (
                    <li key={idx} className="leading-relaxed">{m}</li>
                  ))}
                </ul>
              </div>

              {/* Safe Alternatives */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-stone-300">
                  🔄 بدائل جاهزة لنفس العضلة (في حال عدم توفر الجهاز أو وجود ألم):
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {selectedExercise.alternatives.map((alt, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-[#0B0B0E] border border-white/[0.07] flex items-center justify-between text-xs">
                      <div>
                        <strong className="text-[#F8F7F4] block">{alt.name}</strong>
                        <span className="text-stone-400 text-[11px]">{alt.reason}</span>
                      </div>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-[#18181D] text-orange-300 border border-orange-500/25">
                        {alt.difficulty}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Action Button */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onAskCoach(`اشرحلي تمرين ${selectedExercise.nameAr} بالتفصيل وقولي إزاي أعمله صح واقترح بديل إضافي.`, `استشارة ${selectedExercise.nameAr}`);
                    setSelectedExercise(null);
                  }}
                  className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-red-600 via-red-500 to-orange-500 hover:from-red-500 hover:via-orange-500 hover:to-amber-500 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(220,38,38,0.35)] transition cursor-pointer"
                >
                  {aiAccess.allowed ? <Sparkles className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                  <span>استشارة فورمة FORMA حول تكنيك هذا التمرين</span>
                  {!aiAccess.allowed && (
                    <span className="px-1.5 py-0.5 rounded bg-black/35 text-amber-200 border border-amber-300/35 text-[10px] font-black">
                      Pro
                    </span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
