/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  Moon,
  Sun,
  BedDouble,
  Activity,
  Sparkles,
  CheckCircle2,
  Calendar,
  Trash2,
  TrendingUp,
  Zap,
  Info,
  Clock,
  BatteryCharging,
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { collection, doc, getDocs, setDoc, deleteDoc, query, orderBy, limit } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { UserStats } from '../utils/fitness-calculator';

export type SleepQuality = 'poor' | 'good' | 'excellent';

export interface SleepLogEntry {
  date: string; // YYYY-MM-DD
  userId: string;
  hours: number;
  quality: SleepQuality;
  notes?: string;
  updatedAt?: string;
}

const QUALITY_INFO = {
  poor: {
    label: 'سيء 😴',
    color: 'text-red-400',
    bg: 'bg-red-500/15',
    border: 'border-red-500/40',
    readinessScore: 50,
    desc: 'نوم متقطع أو قليل؛ تجنب الأوزان القصوى والتركيز على الكارديو الخفيف.',
  },
  good: {
    label: 'جيد 😊',
    color: 'text-orange-300',
    bg: 'bg-orange-500/15',
    border: 'border-orange-500/40',
    readinessScore: 80,
    desc: 'نوم مريح؛ جاهزية جيدة لإنجاز معظم تمارين الجدول بكفاءة.',
  },
  excellent: {
    label: 'ممتاز ⚡',
    color: 'text-amber-300',
    bg: 'bg-amber-500/20',
    border: 'border-amber-500/45',
    readinessScore: 100,
    desc: 'نوم عميق واستشفاء هرموني كامل؛ يوم مثالي لتحطيم أرقامك القياسية PRs!',
  },
};

// Starter demo data for the past 7 days if the user hasn't logged yet
function generateSampleLogs(): SleepLogEntry[] {
  const result: SleepLogEntry[] = [];
  const qualities: SleepQuality[] = ['good', 'excellent', 'good', 'poor', 'good', 'excellent', 'excellent'];
  const hoursList = [7.0, 8.5, 7.5, 5.5, 7.0, 8.0, 8.5];

  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    result.push({
      date: dateStr,
      userId: 'demo',
      hours: hoursList[6 - i],
      quality: qualities[6 - i],
      notes: i === 3 ? 'سهر متأخر وأرق خفيف' : i === 1 ? 'نوم عميق بعد تمرين أرجل' : 'نوم منتظم',
      updatedAt: new Date().toISOString(),
    });
  }
  return result;
}

interface SleepTrackerProps {
  userStats?: UserStats;
}

export const SleepTracker: React.FC<SleepTrackerProps> = ({ userStats }) => {
  const { user } = useAuth();
  const todayStr = new Date().toISOString().split('T')[0];

  const [logs, setLogs] = useState<SleepLogEntry[]>(() => {
    try {
      const cached = localStorage.getItem('fekra_sleep_logs_v1');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return generateSampleLogs();
  });

  const [logDate, setLogDate] = useState<string>(todayStr);
  const [hours, setHours] = useState<number>(7.5);
  const [quality, setQuality] = useState<SleepQuality>('good');
  const [notes, setNotes] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [successMessage, setSuccessMessage] = useState<string>('');
  const [isSynced, setIsSynced] = useState<boolean>(false);

  // Load from Firestore on mount
  useEffect(() => {
    if (!user) return;
    const uid = user.uid;
    let isMounted = true;

    async function fetchSleepLogs() {
      try {
        const sleepCol = collection(db, 'users', uid, 'sleepLogs');
        const q = query(sleepCol, orderBy('date', 'desc'), limit(14));
        let snap;
        try {
          snap = await getDocs(q);
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `users/${uid}/sleepLogs`);
        }

        if (isMounted && snap && !snap.empty) {
          const fetched: SleepLogEntry[] = [];
          snap.forEach((docSnap) => {
            fetched.push(docSnap.data() as SleepLogEntry);
          });
          // Sort ascending by date
          fetched.sort((a, b) => a.date.localeCompare(b.date));
          setLogs(fetched);
          localStorage.setItem('fekra_sleep_logs_v1', JSON.stringify(fetched));
          setIsSynced(true);
        }
      } catch (err) {
        console.warn('Could not load sleep logs from Firestore:', err);
      }
    }

    fetchSleepLogs();
    return () => {
      isMounted = false;
    };
  }, [user]);

  // Handle Save Sleep Log
  const handleSaveSleep = async (e: React.FormEvent) => {
    e.preventDefault();
    if (hours < 0 || hours > 24) return;

    const trimmedNotes = notes.trim();
    const entry: SleepLogEntry = {
      date: logDate,
      userId: user?.uid || 'guest',
      hours: Number(hours),
      quality,
      updatedAt: new Date().toISOString(),
      ...(trimmedNotes ? { notes: trimmedNotes } : {}),
    };

    // Optimistic update
    const filtered = logs.filter((l) => l.date !== logDate);
    const updated = [...filtered, entry].sort((a, b) => a.date.localeCompare(b.date));
    setLogs(updated);
    localStorage.setItem('fekra_sleep_logs_v1', JSON.stringify(updated));

    if (user) {
      setIsSaving(true);
      try {
        const docRef = doc(db, 'users', user.uid, 'sleepLogs', logDate);
        const payload = Object.fromEntries(
          Object.entries(entry).filter(([_, val]) => val !== undefined)
        );
        await setDoc(docRef, payload);
        setIsSynced(true);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/sleepLogs/${logDate}`);
      } finally {
        setIsSaving(false);
      }
    }

    setSuccessMessage(`تم تسجيل نوم يوم ${logDate} بنجاح!`);
    setTimeout(() => setSuccessMessage(''), 4000);
  };

  // Delete log entry
  const handleDeleteLog = async (dateToDelete: string) => {
    const updated = logs.filter((l) => l.date !== dateToDelete);
    setLogs(updated);
    localStorage.setItem('fekra_sleep_logs_v1', JSON.stringify(updated));

    if (user) {
      try {
        const docRef = doc(db, 'users', user.uid, 'sleepLogs', dateToDelete);
        await deleteDoc(docRef);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}/sleepLogs/${dateToDelete}`);
      }
    }
  };

  // Prepare weekly chart data (Last 7 logs or current week)
  const chartData = useMemo(() => {
    const last7 = logs.slice(-7);
    return last7.map((item) => {
      const qScore = QUALITY_INFO[item.quality]?.readinessScore || 70;
      // Correlated Workout Performance Readiness: based on sleep hours and quality
      // 8h + excellent = 100%, 7h + good = 85%, <6h + poor = 50%
      const hoursFactor = Math.min(1.2, item.hours / 8);
      const performanceScore = Math.min(100, Math.round(qScore * 0.6 + hoursFactor * 40));

      const dayName = new Date(item.date).toLocaleDateString('ar-EG', { weekday: 'short' });

      return {
        date: item.date.slice(5), // MM-DD
        dayName,
        hours: item.hours,
        performanceScore,
        quality: item.quality,
        qualityLabel: QUALITY_INFO[item.quality]?.label || item.quality,
        notes: item.notes,
      };
    });
  }, [logs]);

  // Weekly Stats Summary
  const weeklyStats = useMemo(() => {
    const recent = logs.slice(-7);
    if (recent.length === 0) {
      return { avgHours: 0, qualityRatingPct: 0, readinessAvg: 0 };
    }
    const totalHours = recent.reduce((sum, item) => sum + item.hours, 0);
    const avgHours = Number((totalHours / recent.length).toFixed(1));

    const goodOrExcellentCount = recent.filter((r) => r.quality === 'good' || r.quality === 'excellent').length;
    const qualityRatingPct = Math.round((goodOrExcellentCount / recent.length) * 100);

    const readinessAvg = Math.round(
      recent.reduce((sum, item) => sum + (QUALITY_INFO[item.quality]?.readinessScore || 70), 0) /
        recent.length
    );

    return { avgHours, qualityRatingPct, readinessAvg };
  }, [logs]);

  return (
    <div className="rounded-2xl p-4 sm:p-5 bg-[#0B0B0E] border border-orange-500/25 shadow-xl space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 flex-wrap border-b border-white/[0.08] pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-red-600 to-orange-500 flex items-center justify-center text-white shadow-[0_0_16px_rgba(163,230,53,0.28)]">
            <Moon className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm sm:text-base font-bold text-[#F8F7F4]">
              تتبع ساعات النوم والاستشفاء اليومي
            </h4>
            <p className="text-[11px] text-stone-400">
              سجّل نومك وجودته؛ فالنوم هو المسؤول عن 95% من إفراز هرمون النمو (GH) والاستشفاء العضلي
            </p>
          </div>
        </div>

        {isSynced && (
          <span className="text-[11px] text-orange-300 bg-orange-500/10 px-2.5 py-1 rounded-lg border border-orange-500/25 flex items-center gap-1 font-bold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>محفوظ سحابياً</span>
          </span>
        )}
      </div>

      {/* Main Grid: Form on Left/Top, Chart on Right/Bottom */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LOG FORM (5 COLS) */}
        <form onSubmit={handleSaveSleep} className="lg:col-span-5 space-y-4 p-4 rounded-xl bg-[#111114] border border-white/[0.08]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-orange-400 flex items-center gap-1.5">
              <BedDouble className="w-4 h-4 text-red-400" />
              <span>تسجيل نوم الليلة:</span>
            </span>
            <span className="text-[10px] text-stone-400 font-mono">{logDate}</span>
          </div>

          {successMessage && (
            <div className="p-2.5 rounded-xl bg-orange-950/35 border border-orange-500/35 text-orange-200 text-xs font-bold flex items-center gap-1.5 animate-fadeIn">
              <CheckCircle2 className="w-4 h-4 text-orange-400 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* Date Picker */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-stone-300 flex items-center gap-1">
              <Calendar className="w-3 h-3 text-orange-400" />
              <span>تاريخ النوم:</span>
            </label>
            <input
              type="date"
              value={logDate}
              onChange={(e) => setLogDate(e.target.value)}
              className="w-full bg-[#0B0B0E] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-[#F8F7F4] font-mono focus:border-orange-500 focus:outline-none"
              required
            />
          </div>

          {/* Hours Slept */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label className="font-bold text-stone-300">ساعات النوم:</label>
              <span className="font-mono font-bold text-orange-400 text-sm">{hours} ساعات</span>
            </div>
            <input
              type="number"
              min="0"
              max="24"
              step="0.5"
              value={hours}
              onChange={(e) => setHours(parseFloat(e.target.value) || 0)}
              className="w-full bg-[#0B0B0E] border border-white/10 rounded-xl px-3 py-2 text-[#F8F7F4] font-mono text-sm font-bold focus:border-orange-500 focus:outline-none"
              required
            />
            {/* Quick chips */}
            <div className="flex items-center gap-1.5 pt-1 overflow-x-auto pb-1 no-scrollbar">
              {[5, 6, 7, 7.5, 8, 9].map((h) => (
                <button
                  type="button"
                  key={h}
                  onClick={() => setHours(h)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-mono transition border cursor-pointer ${
                    hours === h
                      ? 'bg-orange-500/20 text-orange-300 border-orange-500 font-bold'
                      : 'bg-[#16161B] text-stone-400 border-white/[0.08] hover:text-white'
                  }`}
                >
                  {h} س
                </button>
              ))}
            </div>
          </div>

          {/* Sleep Quality Selector */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-stone-300 block">جودة النوم المُدركة:</label>
            <div className="grid grid-cols-3 gap-2">
              {(['poor', 'good', 'excellent'] as SleepQuality[]).map((q) => {
                const info = QUALITY_INFO[q];
                const isSelected = quality === q;
                return (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setQuality(q)}
                    className={`py-2 px-2 rounded-xl text-xs font-bold text-center border transition flex flex-col items-center gap-1 cursor-pointer ${
                      isSelected
                        ? `${info.bg} ${info.color} ${info.border} shadow-sm ring-1 ring-orange-500/40`
                        : 'bg-[#16161B] text-stone-400 border-white/[0.08] hover:text-white'
                    }`}
                  >
                    <span>{info.label}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-[10px] text-stone-400 leading-tight pt-0.5">
              {QUALITY_INFO[quality].desc}
            </p>
          </div>

          {/* Optional Notes */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-stone-300 block">ملاحظات إضافية (اختياري):</label>
            <input
              type="text"
              placeholder="مثال: شربت بابونج، أرق خفيف، نوم عميق..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={150}
              className="w-full bg-[#0B0B0E] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-[#F8F7F4] placeholder-stone-600 focus:border-orange-500 focus:outline-none"
            />
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={isSaving}
            className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-red-600 via-red-500 to-orange-500 hover:from-red-500 hover:via-orange-500 hover:to-amber-500 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-[0_6px_20px_rgba(101,163,13,0.3)] transition transform active:scale-95 disabled:opacity-50 cursor-pointer"
          >
            <Moon className="w-4 h-4 fill-current" />
            <span>{isSaving ? 'جارٍ الحفظ...' : 'حفظ تسجيل النوم'}</span>
          </button>
        </form>

        {/* CHART & CORRELATION INSIGHTS (7 COLS) */}
        <div className="lg:col-span-7 space-y-4">
          {/* Weekly Stat Metrics */}
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-3 rounded-xl bg-[#111114] border border-white/[0.08]">
              <div className="text-[10px] text-stone-400 font-medium">متوسط النوم الأسبوعي</div>
              <div className="text-base font-black text-orange-400 font-mono tabular-nums mt-0.5">
                {weeklyStats.avgHours} <span className="text-[11px] font-normal text-stone-400 font-sans">ساعة/يوم</span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#111114] border border-white/[0.08]">
              <div className="text-[10px] text-stone-400 font-medium">نسبة جودة النوم</div>
              <div className="text-base font-black text-amber-400 font-mono tabular-nums mt-0.5">
                {weeklyStats.qualityRatingPct}%
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#111114] border border-white/[0.08]">
              <div className="text-[10px] text-stone-400 font-medium">معدل جاهزية التمرين</div>
              <div className="text-base font-black text-red-400 font-mono tabular-nums mt-0.5">
                {weeklyStats.readinessAvg}%
              </div>
            </div>
          </div>

          {/* Recharts Correlation: Sleep Hours VS Workout Performance Readiness */}
          <div className="p-4 rounded-xl bg-[#111114] border border-white/[0.08] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#F8F7F4] flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-orange-400" />
                <span>الرسم البياني الأسبوعي (ساعات النوم vs جاهزية التمرين):</span>
              </span>
              <span className="text-[10px] text-stone-400">آخر 7 أيام</span>
            </div>

            <div className="h-56 w-full pt-1">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#26262B" />
                  <XAxis dataKey="dayName" stroke="#78716C" fontSize={11} tickLine={false} />
                  {/* Left Y Axis: Sleep Hours */}
                  <YAxis
                    yAxisId="left"
                    stroke="#A3E635"
                    fontSize={11}
                    tickLine={false}
                    domain={[0, 12]}
                    unit="س"
                  />
                  {/* Right Y Axis: Performance Readiness % */}
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    stroke="#65A30D"
                    fontSize={11}
                    tickLine={false}
                    domain={[0, 100]}
                    unit="%"
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#111114',
                      borderColor: '#292524',
                      borderRadius: '12px',
                      color: '#F8F7F4',
                      fontSize: '11px',
                    }}
                    formatter={(val: any, name: any) => {
                      if (name === 'hours') return [`${val} ساعات`, 'ساعات النوم'];
                      if (name === 'performanceScore') return [`${val}%`, 'جاهزية التمرين'];
                      return [val, name];
                    }}
                    labelFormatter={(label, payload) => {
                      const item = payload?.[0]?.payload;
                      return item ? `${item.dayName} (${item.date}) - الجودة: ${item.qualityLabel}` : label;
                    }}
                  />
                  <Legend
                    verticalAlign="top"
                    height={28}
                    formatter={(value) => {
                      if (value === 'hours') return <span className="text-orange-400 text-xs font-bold">ساعات النوم (بالساعات)</span>;
                      if (value === 'performanceScore') return <span className="text-red-400 text-xs font-bold">معدل أداء وجاهزية التمرين (%)</span>;
                      return value;
                    }}
                  />
                  {/* Bars for Sleep Hours */}
                  <Bar
                    yAxisId="left"
                    dataKey="hours"
                    fill="#84CC16"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={30}
                  />
                  {/* Line for Workout Performance */}
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="performanceScore"
                    stroke="#65A30D"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#65A30D' }}
                    activeDot={{ r: 6, fill: '#BEF264' }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Scientific Coach Insight on Sleep & Gains */}
          <div className="p-3 rounded-xl bg-orange-950/20 border border-orange-500/25 text-xs text-stone-300 space-y-1">
            <div className="flex items-center gap-1.5 text-orange-300 font-bold">
              <Sparkles className="w-3.5 h-3.5 text-orange-400" />
              <span>العلاقة العلمية بين النوم وبناء العضلات:</span>
            </div>
            <p className="text-[11px] text-stone-400 leading-relaxed">
              قلة النوم لأقل من 6 ساعات ترفع هرمون الكورتيزول الهادم بنسبة 35% وتقلل من حساسية الأنسولين، بينما النوم بين 7 إلى 8.5 ساعات يرفع أداء الرفعات بنسبة 15-20% ويحمي الأوتار من الإصابات.
            </p>
          </div>
        </div>
      </div>

      {/* Recent Sleep Logs List */}
      <div className="space-y-2 pt-2 border-t border-white/[0.08]">
        <div className="flex items-center justify-between text-xs text-stone-400 font-bold">
          <span>سجل آخر الأيام المسجلة:</span>
          <span>{logs.length} تسجيلات</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
          {logs
            .slice()
            .reverse()
            .slice(0, 8)
            .map((entry) => {
              const qInfo = QUALITY_INFO[entry.quality];
              return (
                <div
                  key={entry.date}
                  className="p-2.5 rounded-xl bg-[#111114] border border-white/[0.07] flex items-center justify-between text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-[#F8F7F4]">{entry.date}</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-bold border ${qInfo.bg} ${qInfo.color} ${qInfo.border}`}>
                        {qInfo.label}
                      </span>
                    </div>
                    <div className="text-[11px] text-stone-400">
                      <strong className="text-orange-400 font-mono">{entry.hours} س</strong>
                      {entry.notes && <span className="mr-2 text-stone-500">· {entry.notes}</span>}
                    </div>
                  </div>

                  <button
                    onClick={() => handleDeleteLog(entry.date)}
                    aria-label={`حذف سجل نوم ${entry.date}`}
                    className="p-1.5 text-stone-500 hover:text-red-400 transition cursor-pointer"
                    title="حذف"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
};
