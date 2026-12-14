/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  TrendingUp,
  Plus,
  Trash2,
  Trophy,
  Dumbbell,
  Calendar,
  Sparkles,
  CheckCircle,
  Activity,
  History,
  Filter,
  Flame,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import {
  collection,
  doc,
  getDocs,
  setDoc,
  deleteDoc,
  query,
  orderBy,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { UserStats } from '../utils/fitness-calculator';

export interface WorkoutLogEntry {
  logId: string;
  userId: string;
  exerciseId: string;
  exerciseName: string;
  date: string; // YYYY-MM-DD
  weightKg: number;
  reps: number;
  sets: number;
  estimated1RM: number;
  notes?: string;
  createdAt?: string;
}

const PRESET_EXERCISES = [
  { id: 'gym-bench-press', name: 'بنش برس بالبار (Bench Press)' },
  { id: 'gym-squat', name: 'السكوات الخلفي (Barbell Squat)' },
  { id: 'gym-deadlift', name: 'الرفعة الميتة (Deadlift)' },
  { id: 'gym-overhead-press', name: 'ضغط الأكتاف بالبار (Overhead Press)' },
  { id: 'gym-barbell-row', name: 'التجديف بالبار (Barbell Row)' },
  { id: 'gym-lat-pulldown', name: 'سحب ظهر أمامي (Lat Pulldown)' },
  { id: 'gym-incline-dumbbell', name: 'تجميع دمبل مائل (Incline DB Press)' },
  { id: 'gym-leg-press', name: 'دفع أرجل بالماكينة (Leg Press)' },
  { id: 'custom', name: '➕ تمرين مخصص آخر...' },
];

// Starter demo data shown when the user has not logged workouts yet
const SAMPLE_LOGS: WorkoutLogEntry[] = [
  {
    logId: 'sample-1',
    userId: 'demo',
    exerciseId: 'gym-bench-press',
    exerciseName: 'بنش برس بالبار (Bench Press)',
    date: '2025-01-05',
    weightKg: 60,
    reps: 8,
    sets: 3,
    estimated1RM: 76,
    notes: 'بداية التدريب - تكنيك هادئ',
  },
  {
    logId: 'sample-2',
    userId: 'demo',
    exerciseId: 'gym-bench-press',
    exerciseName: 'بنش برس بالبار (Bench Press)',
    date: '2025-01-12',
    weightKg: 65,
    reps: 8,
    sets: 3,
    estimated1RM: 82,
    notes: 'تحسن في الثبات والتحكم',
  },
  {
    logId: 'sample-3',
    userId: 'demo',
    exerciseId: 'gym-bench-press',
    exerciseName: 'بنش برس بالبار (Bench Press)',
    date: '2025-01-19',
    weightKg: 70,
    reps: 6,
    sets: 4,
    estimated1RM: 84,
    notes: 'زيادة وزن موفقة مع سبوتر',
  },
  {
    logId: 'sample-4',
    userId: 'demo',
    exerciseId: 'gym-bench-press',
    exerciseName: 'بنش برس بالبار (Bench Press)',
    date: '2025-01-26',
    weightKg: 75,
    reps: 6,
    sets: 4,
    estimated1RM: 90,
    notes: 'رقم قياسي جديد PR 🚀',
  },
  {
    logId: 'sample-5',
    userId: 'demo',
    exerciseId: 'gym-squat',
    exerciseName: 'السكوات الخلفي (Barbell Squat)',
    date: '2025-01-07',
    weightKg: 80,
    reps: 6,
    sets: 3,
    estimated1RM: 96,
  },
  {
    logId: 'sample-6',
    userId: 'demo',
    exerciseId: 'gym-squat',
    exerciseName: 'السكوات الخلفي (Barbell Squat)',
    date: '2025-01-14',
    weightKg: 85,
    reps: 6,
    sets: 4,
    estimated1RM: 102,
  },
  {
    logId: 'sample-7',
    userId: 'demo',
    exerciseId: 'gym-squat',
    exerciseName: 'السكوات الخلفي (Barbell Squat)',
    date: '2025-01-21',
    weightKg: 92.5,
    reps: 5,
    sets: 4,
    estimated1RM: 108,
  },
];

interface WorkoutStrengthTrackerProps {
  userStats: UserStats;
}

export const WorkoutStrengthTracker: React.FC<WorkoutStrengthTrackerProps> = ({
  userStats,
}) => {
  const { user } = useAuth();
  const todayStr = new Date().toISOString().split('T')[0];

  // Logs state
  const [logs, setLogs] = useState<WorkoutLogEntry[]>(() => {
    try {
      const cached = localStorage.getItem('fekra_workout_logs');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return SAMPLE_LOGS;
  });

  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSynced, setIsSynced] = useState(false);

  // Form state
  const [selectedPreset, setSelectedPreset] = useState<string>('gym-bench-press');
  const [customExerciseName, setCustomExerciseName] = useState<string>('');
  const [logDate, setLogDate] = useState<string>(todayStr);
  const [weightKg, setWeightKg] = useState<number>(60);
  const [reps, setReps] = useState<number>(8);
  const [sets, setSets] = useState<number>(3);
  const [notes, setNotes] = useState<string>('');
  const [formSuccessMessage, setFormSuccessMessage] = useState<string>('');

  // Active filter for charts and history
  const [chartExerciseFilter, setChartExerciseFilter] = useState<string>('gym-bench-press');

  // Epley 1RM formula calculation
  const calculated1RM = useMemo(() => {
    if (weightKg <= 0 || reps <= 0) return 0;
    if (reps === 1) return weightKg;
    return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
  }, [weightKg, reps]);

  // Load from Firestore
  useEffect(() => {
    if (!user) return;
    const uid = user.uid;
    let isMounted = true;

    async function fetchLogs() {
      setIsLoading(true);
      try {
        const logsCol = collection(db, 'users', uid, 'workoutLogs');
        const q = query(logsCol, orderBy('date', 'asc'));
        let snap;
        try {
          snap = await getDocs(q);
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `users/${uid}/workoutLogs`);
        }

        if (isMounted && snap && !snap.empty) {
          const fetchedLogs: WorkoutLogEntry[] = [];
          snap.forEach((docSnap) => {
            fetchedLogs.push(docSnap.data() as WorkoutLogEntry);
          });
          setLogs(fetchedLogs);
          localStorage.setItem('fekra_workout_logs', JSON.stringify(fetchedLogs));
          setIsSynced(true);
        }
      } catch (err) {
        console.warn('Could not load workout logs from Firestore:', err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    fetchLogs();
    return () => {
      isMounted = false;
    };
  }, [user]);

  // Handle Log Submission
  const handleAddWorkoutLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (weightKg < 0 || reps <= 0 || sets <= 0) return;

    let targetExerciseId = selectedPreset;
    let targetExerciseName = '';

    if (selectedPreset === 'custom') {
      const cleanCustom = customExerciseName.trim();
      if (!cleanCustom) return;
      targetExerciseId = 'custom-' + cleanCustom.toLowerCase().replace(/[^a-z0-9]/g, '-').slice(0, 30);
      targetExerciseName = cleanCustom;
    } else {
      const preset = PRESET_EXERCISES.find((p) => p.id === selectedPreset);
      targetExerciseName = preset ? preset.name : selectedPreset;
    }

    const uniqueLogId = 'log_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
    const trimmedNotes = notes.trim();
    const newEntry: WorkoutLogEntry = {
      logId: uniqueLogId,
      userId: user?.uid || 'guest',
      exerciseId: targetExerciseId,
      exerciseName: targetExerciseName,
      date: logDate,
      weightKg: Number(weightKg),
      reps: Number(reps),
      sets: Number(sets),
      estimated1RM: calculated1RM,
      createdAt: new Date().toISOString(),
      ...(trimmedNotes ? { notes: trimmedNotes } : {}),
    };

    // Optimistic state update
    const updated = [...logs, newEntry].sort((a, b) => a.date.localeCompare(b.date));
    setLogs(updated);
    localStorage.setItem('fekra_workout_logs', JSON.stringify(updated));
    setChartExerciseFilter(targetExerciseId);

    // Persist to Firestore if user is authenticated
    if (user) {
      setIsSaving(true);
      try {
        const docRef = doc(db, 'users', user.uid, 'workoutLogs', uniqueLogId);
        // Ensure no undefined properties exist in Firestore payload
        const firestorePayload = Object.fromEntries(
          Object.entries(newEntry).filter(([_, val]) => val !== undefined)
        );
        await setDoc(docRef, firestorePayload);
        setIsSynced(true);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/workoutLogs/${uniqueLogId}`);
      } finally {
        setIsSaving(false);
      }
    }

    setFormSuccessMessage(`تم تسجيل جلسة ${targetExerciseName} بنجاح!`);
    setNotes('');
    setTimeout(() => setFormSuccessMessage(''), 4000);
  };

  // Delete log entry
  const handleDeleteLog = async (logId: string) => {
    const filtered = logs.filter((l) => l.logId !== logId);
    setLogs(filtered);
    localStorage.setItem('fekra_workout_logs', JSON.stringify(filtered));

    if (user && !logId.startsWith('sample-')) {
      try {
        const docRef = doc(db, 'users', user.uid, 'workoutLogs', logId);
        await deleteDoc(docRef);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}/workoutLogs/${logId}`);
      }
    }
  };

  // Unique exercises present in logs
  const availableExerciseFilters = useMemo(() => {
    const map = new Map<string, string>();
    logs.forEach((l) => {
      if (!map.has(l.exerciseId)) {
        map.set(l.exerciseId, l.exerciseName);
      }
    });
    // Ensure the default presets are represented
    PRESET_EXERCISES.forEach((p) => {
      if (p.id !== 'custom' && !map.has(p.id)) {
        map.set(p.id, p.name);
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [logs]);

  // Filtered dataset for Recharts
  const chartData = useMemo(() => {
    return logs
      .filter((l) => l.exerciseId === chartExerciseFilter)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((item) => ({
        date: item.date.slice(5), // MM-DD for clean axis
        fullDate: item.date,
        weightKg: item.weightKg,
        estimated1RM: item.estimated1RM,
        reps: item.reps,
        sets: item.sets,
        volumeKg: item.weightKg * item.reps * item.sets,
      }));
  }, [logs, chartExerciseFilter]);

  // Strength Insights for active filter
  const statsSummary = useMemo(() => {
    const activeLogs = logs
      .filter((l) => l.exerciseId === chartExerciseFilter)
      .sort((a, b) => a.date.localeCompare(b.date));

    if (activeLogs.length === 0) {
      return {
        maxWeight: 0,
        max1RM: 0,
        totalSets: 0,
        totalVolumeKg: 0,
        improvementPercent: 0,
        sessionsCount: 0,
      };
    }

    const maxWeight = Math.max(...activeLogs.map((l) => l.weightKg));
    const max1RM = Math.max(...activeLogs.map((l) => l.estimated1RM));
    const totalSets = activeLogs.reduce((acc, curr) => acc + curr.sets, 0);
    const totalVolumeKg = activeLogs.reduce((acc, curr) => acc + curr.weightKg * curr.reps * curr.sets, 0);

    const firstWeight = activeLogs[0].weightKg;
    const latestWeight = activeLogs[activeLogs.length - 1].weightKg;
    const improvementPercent =
      firstWeight > 0 ? Math.round(((latestWeight - firstWeight) / firstWeight) * 100) : 0;

    return {
      maxWeight,
      max1RM,
      totalSets,
      totalVolumeKg,
      improvementPercent,
      sessionsCount: activeLogs.length,
    };
  }, [logs, chartExerciseFilter]);

  const activeExerciseName =
    availableExerciseFilters.find((f) => f.id === chartExerciseFilter)?.name ||
    'التمرين المحدد';

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-br from-[#191010] via-[#111114] to-[#0B0B0E] border border-orange-500/30 shadow-[0_14px_40px_rgba(0,0,0,0.65)] relative overflow-hidden">
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-orange-400">
              <TrendingUp className="w-4 h-4 text-red-500" />
              <span>متابعة تطور الأوزان والقوة البدنية</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-black text-[#F8F7F4]">
              سجل أوزان التمارين ومخطط تطور القوة (1RM & PRs)
            </h3>
            <p className="text-xs text-stone-300 max-w-2xl leading-relaxed">
              سجّل أوزانك ومجموعاتك بعد كل تمرينة؛ يقوم النظام بحساب أقصى وزن تقديري لعدة واحدة (1RM) بناءً على معادلة إيبلي، ورسم بياني تفاعلي يوضح تطور منحنى قوتك بمرور الأسابيع.
            </p>
          </div>

          <div className="flex flex-col items-end gap-1.5">
            {isSynced && (
              <span className="text-xs text-orange-300 bg-orange-500/10 px-3 py-1 rounded-xl border border-orange-500/30 flex items-center gap-1.5 font-bold">
                <CheckCircle className="w-3.5 h-3.5" />
                <span>مزامنة سحابية نشطة</span>
              </span>
            )}
            <div className="text-[11px] text-stone-400">
              إجمالي الجلسات المسجلة: <strong className="text-orange-400 font-mono tabular-nums">{logs.length}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid: Form on Left/Right and Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* WORKOUT LOG FORM (5 COLS) */}
        <div className="lg:col-span-5 bg-[#111114] border border-orange-500/25 p-5 sm:p-6 rounded-3xl shadow-xl space-y-5">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
            <div className="flex items-center gap-2 text-orange-400 font-bold text-sm">
              <Plus className="w-4 h-4 text-red-500" />
              <span>تسجيل جلسة تمرين جديدة</span>
            </div>
            <span className="text-[10px] text-stone-400 bg-[#0B0B0E] px-2.5 py-1 rounded-lg border border-white/[0.08] font-mono">
              اليوم: {logDate}
            </span>
          </div>

          {formSuccessMessage && (
            <div className="p-3 rounded-2xl bg-orange-950/35 border border-orange-500/40 text-orange-200 text-xs font-bold flex items-center gap-2 animate-fadeIn">
              <CheckCircle className="w-4 h-4 shrink-0 text-orange-400" />
              <span>{formSuccessMessage}</span>
            </div>
          )}

          <form onSubmit={handleAddWorkoutLog} className="space-y-4 text-xs sm:text-sm">
            {/* Exercise Selector */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-stone-300">اختر التمرين:</label>
              <select
                value={selectedPreset}
                onChange={(e) => setSelectedPreset(e.target.value)}
                className="w-full bg-[#0B0B0E] border border-white/10 rounded-xl px-3.5 py-2.5 text-[#F8F7F4] font-medium focus:border-orange-500 focus:outline-none transition"
              >
                {PRESET_EXERCISES.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Custom Exercise Input if selected */}
            {selectedPreset === 'custom' && (
              <div className="space-y-1.5 animate-fadeIn">
                <label className="block text-xs font-bold text-orange-400">اسم التمرين المخصص:</label>
                <input
                  type="text"
                  placeholder="مثال: ديدليفت روماني بالدمبل..."
                  value={customExerciseName}
                  onChange={(e) => setCustomExerciseName(e.target.value)}
                  className="w-full bg-[#0B0B0E] border border-orange-500/50 rounded-xl px-3.5 py-2.5 text-[#F8F7F4] placeholder-stone-500 focus:outline-none"
                  required
                />
              </div>
            )}

            {/* Date Picker */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-stone-300 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-orange-400" />
                <span>تاريخ التمرينة:</span>
              </label>
              <input
                type="date"
                value={logDate}
                onChange={(e) => setLogDate(e.target.value)}
                className="w-full bg-[#0B0B0E] border border-white/10 rounded-xl px-3.5 py-2 text-[#F8F7F4] font-mono focus:border-orange-500 focus:outline-none"
                required
              />
            </div>

            {/* Weight (Kg) with quick adjustment chips */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-stone-300">الوزن المحمول (كجم):</label>
                <span className="text-orange-400 font-mono tabular-nums font-bold text-xs">{weightKg} كجم</span>
              </div>
              <input
                type="number"
                min="0"
                max="500"
                step="0.5"
                value={weightKg}
                onChange={(e) => setWeightKg(parseFloat(e.target.value) || 0)}
                className="w-full bg-[#0B0B0E] border border-white/10 rounded-xl px-3.5 py-2.5 text-[#F8F7F4] font-mono text-base font-bold focus:border-orange-500 focus:outline-none"
                required
              />
              <div className="flex items-center gap-1.5 pt-1 overflow-x-auto pb-1 no-scrollbar">
                {[1.25, 2.5, 5, 10].map((increment) => (
                  <button
                    type="button"
                    key={increment}
                    onClick={() => setWeightKg((prev) => Math.round((prev + increment) * 10) / 10)}
                    className="px-2.5 py-1 rounded-lg bg-[#16161B] hover:bg-orange-500/20 text-[11px] font-mono text-orange-300 border border-orange-500/25 transition cursor-pointer"
                  >
                    +{increment}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setWeightKg((prev) => Math.max(0, Math.round((prev - 2.5) * 10) / 10))}
                  className="px-2.5 py-1 rounded-lg bg-red-950/50 hover:bg-red-900/60 text-[11px] font-mono text-red-300 border border-red-500/30 transition mr-auto cursor-pointer"
                >
                  -2.5
                </button>
              </div>
            </div>

            {/* Reps and Sets in a 2-column row */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-stone-300">العدات (Reps):</label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={reps}
                  onChange={(e) => setReps(parseInt(e.target.value) || 1)}
                  className="w-full bg-[#0B0B0E] border border-white/10 rounded-xl px-3 py-2 text-[#F8F7F4] font-mono font-bold focus:border-orange-500 focus:outline-none"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-stone-300">المجموعات (Sets):</label>
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={sets}
                  onChange={(e) => setSets(parseInt(e.target.value) || 1)}
                  className="w-full bg-[#0B0B0E] border border-white/10 rounded-xl px-3 py-2 text-[#F8F7F4] font-mono font-bold focus:border-orange-500 focus:outline-none"
                  required
                />
              </div>
            </div>

            {/* Live 1RM Estimation Card */}
            <div className="p-3.5 rounded-2xl bg-[#0B0B0E] border border-orange-500/25 flex items-center justify-between">
              <div>
                <span className="text-[11px] text-stone-300 block font-bold">أقصى وزن تقديري لعدة واحدة (1RM):</span>
                <span className="text-[10px] text-stone-500 font-mono">معادلة إيبلي: الوزن × (1 + العدات ÷ 30)</span>
              </div>
              <div className="text-right">
                <span className="text-lg font-black text-red-400 font-mono tabular-nums">{calculated1RM}</span>
                <span className="text-xs text-stone-400 mr-1">كجم</span>
              </div>
            </div>

            {/* Optional Notes */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-stone-300">ملاحظات التمرينة (اختياري):</label>
              <input
                type="text"
                placeholder="مثال: RPE 8.5، تكنيك عميق، سرعة رفع ممتازة..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={200}
                className="w-full bg-[#0B0B0E] border border-white/10 rounded-xl px-3.5 py-2 text-[#F8F7F4] placeholder-stone-600 focus:border-orange-500 focus:outline-none"
              />
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSaving}
              className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-red-600 via-red-500 to-orange-500 hover:from-red-500 hover:via-orange-500 hover:to-amber-500 text-white font-black text-sm flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(101,163,13,0.35)] border border-orange-400/30 transition transform active:scale-95 disabled:opacity-50 cursor-pointer"
            >
              <Dumbbell className="w-4 h-4" />
              <span>{isSaving ? 'جارٍ الحفظ...' : 'تسجيل التمرينة وحفظ التقدم'}</span>
            </button>
          </form>
        </div>

        {/* PROGRESS CHART & STATS (7 COLS) */}
        <div className="lg:col-span-7 space-y-5">
          {/* Chart Controls & Filter */}
          <div className="p-5 rounded-3xl bg-[#111114] border border-white/[0.08] shadow-xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-[#F8F7F4] font-bold text-sm">
                <Activity className="w-4 h-4 text-orange-400" />
                <span>رسم بياني لتطور القوة</span>
              </div>

              {/* Exercise Dropdown Filter for Chart */}
              <div className="flex items-center gap-2">
                <Filter className="w-3.5 h-3.5 text-stone-400" />
                <select
                  value={chartExerciseFilter}
                  onChange={(e) => setChartExerciseFilter(e.target.value)}
                  className="bg-[#0B0B0E] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-orange-300 font-bold focus:border-orange-500 focus:outline-none"
                >
                  {availableExerciseFilters.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Quick Metrics Bar for Selected Exercise */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
              <div className="p-3 rounded-2xl bg-[#0B0B0E] border border-white/[0.07] text-center">
                <div className="text-[10px] text-stone-400 font-medium">أعلى وزن (PR)</div>
                <div className="text-base font-black text-orange-400 font-mono tabular-nums mt-0.5">
                  {statsSummary.maxWeight} <span className="text-xs font-normal text-stone-400 font-sans">كجم</span>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-[#0B0B0E] border border-white/[0.07] text-center">
                <div className="text-[10px] text-stone-400 font-medium">أعلى 1RM تقديري</div>
                <div className="text-base font-black text-red-400 font-mono tabular-nums mt-0.5">
                  {statsSummary.max1RM} <span className="text-xs font-normal text-stone-400 font-sans">كجم</span>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-[#0B0B0E] border border-white/[0.07] text-center">
                <div className="text-[10px] text-stone-400 font-medium">نسبة التطور</div>
                <div className={`text-base font-black font-mono tabular-nums mt-0.5 ${statsSummary.improvementPercent >= 0 ? 'text-amber-400' : 'text-red-400'}`}>
                  {statsSummary.improvementPercent > 0 ? `+${statsSummary.improvementPercent}%` : `${statsSummary.improvementPercent}%`}
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-[#0B0B0E] border border-white/[0.07] text-center">
                <div className="text-[10px] text-stone-400 font-medium">حجم التدريب التراكمي</div>
                <div className="text-base font-black text-stone-200 font-mono tabular-nums mt-0.5">
                  {Math.round(statsSummary.totalVolumeKg).toLocaleString()} <span className="text-[10px] text-stone-400 font-sans">كجم</span>
                </div>
              </div>
            </div>

            {/* The Recharts Strength Chart */}
            <div className="pt-2">
              {chartData.length > 0 ? (
                <div className="h-64 sm:h-72 w-full pt-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#26262B" />
                      <XAxis
                        dataKey="date"
                        stroke="#78716C"
                        fontSize={11}
                        tickLine={false}
                      />
                      <YAxis
                        stroke="#78716C"
                        fontSize={11}
                        tickLine={false}
                        domain={['dataMin - 5', 'dataMax + 10']}
                        unit="kg"
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#111114',
                          borderColor: '#292524',
                          borderRadius: '14px',
                          color: '#F8F7F4',
                          fontSize: '12px',
                          boxShadow: '0 10px 25px rgba(0,0,0,0.65)',
                        }}
                        formatter={(value: any, name: any) => {
                          if (name === 'weightKg') return [`${value} كجم`, 'الوزن المحمول'];
                          if (name === 'estimated1RM') return [`${value} كجم`, 'أقصى عدة (1RM)'];
                          return [value, name];
                        }}
                        labelFormatter={(label) => `التاريخ: ${label}`}
                      />
                      <Legend
                        verticalAlign="top"
                        height={36}
                        formatter={(value) => {
                          if (value === 'weightKg') return <span className="text-orange-400 text-xs font-bold">الوزن المحمول (كجم)</span>;
                          if (value === 'estimated1RM') return <span className="text-red-400 text-xs font-bold">أقصى عدة تقديرية 1RM</span>;
                          return value;
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="weightKg"
                        stroke="#A3E635"
                        strokeWidth={3}
                        dot={{ r: 5, fill: '#A3E635', stroke: '#0B0B0E', strokeWidth: 2 }}
                        activeDot={{ r: 7, fill: '#D4FF3F' }}
                      />
                      <Line
                        type="monotone"
                        dataKey="estimated1RM"
                        stroke="#65A30D"
                        strokeWidth={2.5}
                        strokeDasharray="4 4"
                        dot={{ r: 4, fill: '#65A30D', stroke: '#0B0B0E', strokeWidth: 2 }}
                        activeDot={{ r: 6, fill: '#BEF264' }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="py-16 text-center text-stone-500 text-xs">
                  لا توجد سجلات مسجلة لهذا التمرين حتى الآن. ابدأ بتسجيل أول جلسة من النموذج أعلاه!
                </div>
              )}
            </div>
          </div>

          {/* RECENT SESSIONS TABLE / LIST */}
          <div className="p-5 rounded-3xl bg-[#111114] border border-white/[0.08] shadow-xl space-y-3">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-2.5">
              <div className="flex items-center gap-2 text-[#F8F7F4] font-bold text-xs sm:text-sm">
                <History className="w-4 h-4 text-orange-400" />
                <span>سجل الجلسات السابقة ({activeExerciseName}):</span>
              </div>
              <span className="text-[11px] text-stone-400 font-mono">{chartData.length} جلسات</span>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {logs
                .filter((l) => l.exerciseId === chartExerciseFilter)
                .sort((a, b) => b.date.localeCompare(a.date))
                .map((log) => (
                  <div
                    key={log.logId}
                    className="p-3 rounded-2xl bg-[#0B0B0E] border border-white/[0.07] hover:border-orange-500/35 flex items-center justify-between gap-3 transition"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-[#F8F7F4]">{log.date}</span>
                        {log.notes && (
                          <span className="text-[10px] text-stone-400 bg-[#16161B] px-2 py-0.5 rounded-md truncate max-w-[140px] sm:max-w-xs">
                            💬 {log.notes}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-stone-300">
                        <strong className="text-orange-400 font-mono text-sm">{log.weightKg} كجم</strong>
                        <span className="text-stone-600 mx-1.5">×</span>
                        <span className="font-mono">{log.reps} عدات</span>
                        <span className="text-stone-600 mx-1.5">×</span>
                        <span className="font-mono">{log.sets} مجموعات</span>
                        <span className="text-stone-600 mx-2">|</span>
                        <span className="text-red-400 text-[11px] font-mono">1RM: {log.estimated1RM} كجم</span>
                      </div>
                    </div>

                    <button
                      onClick={() => handleDeleteLog(log.logId)}
                      aria-label={`حذف جلسة ${log.date}`}
                      className="p-2 rounded-xl text-stone-500 hover:text-red-400 hover:bg-red-950/40 transition cursor-pointer"
                      title="حذف الجلسة"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}

              {logs.filter((l) => l.exerciseId === chartExerciseFilter).length === 0 && (
                <div className="py-6 text-center text-stone-500 text-xs">
                  لا توجد جلسات مسجلة لهذا التمرين بعد.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
