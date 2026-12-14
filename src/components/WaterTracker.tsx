/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Droplets, Plus, Minus, RotateCcw, CheckCircle, Sparkles, Award, Edit3, Undo2, Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { UserStats } from '../utils/fitness-calculator';

interface WaterTrackerProps {
  userStats: UserStats;
}

export const WaterTracker: React.FC<WaterTrackerProps> = ({ userStats }) => {
  const { user } = useAuth();

  // Calculate recommended daily water intake: ~38ml per kg of bodyweight
  const calculatedTargetMl = Math.round((userStats.weightKg || 75) * 38);
  // Round to nearest 250ml
  const dailyTargetMl = Math.max(2000, Math.round(calculatedTargetMl / 250) * 250);

  const todayStr = new Date().toISOString().split('T')[0]; // YYYY-MM-DD

  const [consumedMl, setConsumedMl] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(`fekra_water_${todayStr}`);
      if (saved) return Number(saved) || 0;
    } catch (e) {
      // ignore
    }
    return 0;
  });

  const [syncedCloud, setSyncedCloud] = useState(false);
  const [lastAmountBeforeChange, setLastAmountBeforeChange] = useState<number | null>(null);
  const [showManualEdit, setShowManualEdit] = useState(false);
  const [manualInputVal, setManualInputVal] = useState('');

  // Load from Firestore on mount
  useEffect(() => {
    if (!user) return;
    const uid = user.uid;
    let isMounted = true;

    async function loadWaterLog() {
      try {
        const docRef = doc(db, 'users', uid, 'waterLogs', todayStr);
        const snap = await getDoc(docRef);

        if (isMounted && snap && snap.exists()) {
          const data = snap.data();
          if (typeof data.consumedMl === 'number') {
            setConsumedMl(data.consumedMl);
            try {
              localStorage.setItem(`fekra_water_${todayStr}`, String(data.consumedMl));
            } catch (e) {}
            setSyncedCloud(true);
          }
        }
      } catch (err) {
        console.warn('Could not fetch water log from cloud:', err);
      }
    }

    loadWaterLog();
    return () => {
      isMounted = false;
    };
  }, [user, todayStr]);

  // Persist update immediately to localStorage and asynchronously to Firestore
  const applyWaterAmount = (newAmount: number) => {
    const clamped = Math.max(0, Math.min(15000, Math.round(newAmount)));
    const cups = Math.round(clamped / 250);
    setConsumedMl(clamped);

    try {
      localStorage.setItem(`fekra_water_${todayStr}`, String(clamped));
    } catch (e) {}

    if (user) {
      const docRef = doc(db, 'users', user.uid, 'waterLogs', todayStr);
      const nowIso = new Date().toISOString();
      setDoc(
        docRef,
        {
          date: todayStr,
          userId: user.uid,
          consumedMl: clamped,
          targetMl: dailyTargetMl,
          cupsCount: cups,
          updatedAt: nowIso,
        },
        { merge: true }
      )
        .then(() => setSyncedCloud(true))
        .catch((err) => {
          console.warn('Water log sync notice:', err?.message || err);
        });
    }
  };

  const handleAddMl = (amount: number) => {
    setLastAmountBeforeChange(consumedMl);
    setConsumedMl((prev) => {
      const updated = Math.max(0, Math.min(15000, prev + amount));
      applyWaterAmount(updated);
      return updated;
    });
  };

  const handleReset = () => {
    setLastAmountBeforeChange(consumedMl);
    applyWaterAmount(0);
  };

  const handleUndo = () => {
    if (lastAmountBeforeChange !== null) {
      applyWaterAmount(lastAmountBeforeChange);
      setLastAmountBeforeChange(null);
    }
  };

  const handleSaveManual = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(manualInputVal);
    if (!isNaN(val) && val >= 0) {
      setLastAmountBeforeChange(consumedMl);
      applyWaterAmount(val);
      setShowManualEdit(false);
      setManualInputVal('');
    }
  };

  const percentage = Math.min(100, Math.round((consumedMl / dailyTargetMl) * 100));
  const cupsCount = Math.floor(consumedMl / 250);
  const totalCupsTarget = Math.round(dailyTargetMl / 250);
  const isGoalReached = consumedMl >= dailyTargetMl;

  return (
    <div className="relative overflow-hidden rounded-3xl bg-[#111114] border border-orange-500/25 p-4 sm:p-6 shadow-[0_14px_40px_rgba(0,0,0,0.65)]">
      {/* Subtle warm ambient glow */}
      <div className="absolute -top-16 -right-16 w-60 h-60 bg-orange-500/8 rounded-full blur-3xl pointer-events-none" />

      {/* Header Bar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-red-600 to-orange-500 flex items-center justify-center text-white shadow-[0_0_20px_rgba(163,230,53,0.35)] shrink-0">
            <Droplets className="w-6 h-6 fill-current" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base sm:text-lg font-black text-[#F8F7F4]">متابعة شرب المياه اليومي</h3>
            </div>
            <p className="text-xs text-stone-400">
              الهدف محسوب لوزنك ({userStats.weightKg} كجم): <span className="text-orange-400 font-mono font-bold">{dailyTargetMl} مل</span> (~{totalCupsTarget} أكواب)
            </p>
          </div>
        </div>

        {/* Undo, Manual Edit & Reset Actions */}
        <div className="flex items-center gap-2 flex-wrap">
          {syncedCloud && (
            <span className="text-[10px] text-orange-300 bg-orange-500/10 px-2.5 py-1 rounded-lg border border-orange-500/25 flex items-center gap-1">
              <CheckCircle className="w-3 h-3" />
              <span>محفوظ سحابياً</span>
            </span>
          )}

          {/* Undo Button if user changed or reset recently */}
          {lastAmountBeforeChange !== null && (
            <button
              type="button"
              onClick={handleUndo}
              className="px-2.5 py-1.5 rounded-xl text-orange-300 bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/35 transition text-xs flex items-center gap-1 font-bold cursor-pointer"
              title="تراجع عن آخر تعديل"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>تراجع ({lastAmountBeforeChange} مل)</span>
            </button>
          )}

          {/* Manual Edit Toggle Button */}
          <button
            type="button"
            onClick={() => {
              setShowManualEdit(!showManualEdit);
              setManualInputVal(String(consumedMl));
            }}
            className={`px-2.5 py-1.5 rounded-xl transition text-xs flex items-center gap-1 border cursor-pointer font-bold ${
              showManualEdit
                ? 'bg-orange-500/20 text-orange-300 border-orange-500/45'
                : 'text-stone-300 hover:text-white bg-[#16161B] border-white/10 hover:border-orange-500/40'
            }`}
            title="تعديل الكمية يدوياً"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">تعديل دقيق</span>
          </button>

          {/* Reset Button */}
          {consumedMl > 0 && (
            <button
              type="button"
              onClick={handleReset}
              className="px-2.5 py-1.5 rounded-xl text-red-300 hover:text-white bg-red-950/60 hover:bg-red-600 border border-red-500/35 transition text-xs flex items-center gap-1 font-bold cursor-pointer"
              title="إعادة التعيين والتصفير"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>تصفير</span>
            </button>
          )}
        </div>
      </div>

      {/* Manual Input Dialog / Expandable Form */}
      {showManualEdit && (
        <form
          onSubmit={handleSaveManual}
          className="relative z-10 mb-4 p-3.5 bg-[#0B0B0E] rounded-2xl border border-orange-500/40 flex flex-wrap items-center gap-3 animate-fadeIn"
        >
          <div className="flex items-center gap-2 flex-1 min-w-[200px]">
            <span className="text-xs font-bold text-orange-300">أدخل الكمية المستهلكة اليوم بالضبط:</span>
            <input
              type="number"
              min="0"
              max="15000"
              step="50"
              value={manualInputVal}
              onChange={(e) => setManualInputVal(e.target.value)}
              placeholder="مثلاً: 1250"
              className="w-28 px-3 py-1.5 rounded-xl bg-[#141418] border border-orange-500/40 text-white font-mono text-sm focus:border-orange-400 outline-none text-center"
              autoFocus
            />
            <span className="text-xs text-stone-400">مل</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-red-600 to-orange-500 hover:from-red-500 hover:to-orange-400 text-white font-black text-xs flex items-center gap-1 transition cursor-pointer"
            >
              <Check className="w-3.5 h-3.5 stroke-[3]" />
              <span>تطبيق التعديل</span>
            </button>
            <button
              type="button"
              onClick={() => setShowManualEdit(false)}
              className="px-3 py-1.5 rounded-xl bg-[#18181D] hover:bg-[#222228] text-stone-400 hover:text-white text-xs transition cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        </form>
      )}

      {/* Progress & Visual Metrics Row */}
      <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-4 items-center bg-[#0B0B0E] p-4 rounded-2xl border border-white/[0.07] mb-5">
        {/* Metric 1: Consumed VS Target */}
        <div className="text-center md:text-right space-y-1">
          <div className="text-xs text-stone-400 font-medium">الكمية المستهلكة اليوم:</div>
          <div className="text-2xl sm:text-3xl font-black text-orange-400 font-mono tabular-nums flex items-baseline justify-center md:justify-start gap-1">
            <span>{(consumedMl / 1000).toFixed(2)}</span>
            <span className="text-sm font-normal text-stone-400 font-sans">لتر</span>
            <span className="text-xs text-stone-600 mx-1">/</span>
            <span className="text-sm text-stone-300">{(dailyTargetMl / 1000).toFixed(1)} لتر</span>
          </div>
          <div className="text-[11px] text-stone-400">
            تعادل حوالي <strong className="text-[#F8F7F4] font-mono tabular-nums">{cupsCount}</strong> أكواب (سعة 250 مل)
          </div>
        </div>

        {/* Metric 2: Progress Bar & Milestone */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-stone-300">نسبة الإنجاز</span>
            <span className={`font-mono tabular-nums ${isGoalReached ? 'text-amber-400' : 'text-orange-400'}`}>
              {percentage}%
            </span>
          </div>

          <div className="w-full h-3.5 bg-[#18181D] rounded-full overflow-hidden p-0.5 border border-white/[0.08]">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                isGoalReached
                  ? 'bg-gradient-to-r from-red-500 via-orange-500 to-amber-400 shadow-[0_0_12px_rgba(163,230,53,0.7)]'
                  : 'bg-gradient-to-r from-red-600 via-orange-500 to-amber-500 shadow-[0_0_10px_rgba(101,163,13,0.45)]'
              }`}
              style={{ width: `${percentage}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[10px] text-stone-500 font-mono tabular-nums">
            <span>0 مل</span>
            <span className="text-amber-400/90 font-semibold font-sans">نصف الهدف: {dailyTargetMl / 2} مل</span>
            <span className="text-orange-300 font-sans">الهدف: {dailyTargetMl} مل</span>
          </div>
        </div>

        {/* Metric 3: Health Status & Coach Tip */}
        <div className="p-3 rounded-xl bg-[#141418] border border-white/[0.07] text-xs">
          {isGoalReached ? (
            <div className="flex items-center gap-2 text-amber-300 font-bold">
              <Award className="w-5 h-5 text-amber-400 shrink-0" />
              <span>أحسنت يا بطل! حققت الهدف اليومي الكامل للترطيب وصحة الكليتين.</span>
            </div>
          ) : percentage >= 50 ? (
            <div className="flex items-start gap-2 text-orange-200">
              <Sparkles className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
              <span>نصف الطريق مكتمل! كوب ماء إضافي قبل التمرين ينشط الحرق 20%.</span>
            </div>
          ) : (
            <div className="flex items-start gap-2 text-stone-300">
              <Droplets className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>حافظ على كوب ماء كل ساعة؛ نقص الماء 2% يقلل قوة العضلات 10%!</span>
            </div>
          )}
        </div>
      </div>

      {/* Visual Cup Grid (Interactive: Click to add or correct) */}
      <div className="relative z-10 mb-5">
        <div className="text-xs text-stone-300 font-bold mb-2 flex items-center justify-between">
          <span>سجل الأكواب التفاعلي (اضغط لتحديد أو تعديل كمية الأكواب فوراً):</span>
          <span className="text-[11px] text-orange-400 font-mono tabular-nums">
            {cupsCount} / {totalCupsTarget} كوب
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5 sm:gap-2">
          {Array.from({ length: Math.max(totalCupsTarget, cupsCount + 1) }).map((_, index) => {
            const isFilled = index < cupsCount;
            return (
              <button
                key={index}
                type="button"
                onClick={() => {
                  setLastAmountBeforeChange(consumedMl);
                  if (index === cupsCount - 1) {
                    applyWaterAmount(index * 250);
                  } else {
                    applyWaterAmount((index + 1) * 250);
                  }
                }}
                className={`relative group flex flex-col items-center justify-center p-2 rounded-xl transition-all duration-200 transform hover:scale-105 active:scale-95 border cursor-pointer ${
                  isFilled
                    ? 'bg-gradient-to-b from-red-600/25 to-orange-500/20 border-orange-500/60 text-orange-300 shadow-[0_0_12px_rgba(163,230,53,0.2)]'
                    : 'bg-[#0B0B0E] border-white/[0.07] text-stone-500 hover:border-orange-500/35 hover:text-stone-300'
                }`}
                title={`كوب ${index + 1} (250 مل) - اضغط للتحديد أو الإلغاء`}
              >
                <Droplets className={`w-4 h-4 ${isFilled ? 'fill-orange-400 text-orange-400' : 'text-stone-600'}`} />
                <span className="text-[9px] font-mono mt-0.5">{index + 1}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Action Buttons: Add / Subtract Water Increments */}
      <div className="relative z-10 flex flex-wrap items-center gap-2 pt-3 border-t border-white/[0.08]">
        <span className="text-xs text-stone-400 font-bold ml-1">إضافة سريعة:</span>

        {/* + 1 Glass (250ml) */}
        <button
          type="button"
          onClick={() => handleAddMl(250)}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-red-600 to-orange-500 hover:from-red-500 hover:to-orange-400 text-white font-black text-xs shadow-[0_4px_16px_rgba(101,163,13,0.3)] transition transform active:scale-95 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>+ كوب (250 مل)</span>
        </button>

        {/* + 1 Bottle (500ml) */}
        <button
          type="button"
          onClick={() => handleAddMl(500)}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-500 hover:to-red-500 text-white font-black text-xs shadow-[0_4px_16px_rgba(132,204,22,0.28)] transition transform active:scale-95 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>+ زجاجة (500 مل)</span>
        </button>

        {/* + 1 Large Bottle (1000ml) */}
        <button
          type="button"
          onClick={() => handleAddMl(1000)}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#16161B] hover:bg-[#221916] text-orange-300 border border-orange-500/35 hover:border-orange-400/60 font-bold text-xs transition transform active:scale-95 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>+ لتر (1000 مل)</span>
        </button>

        {/* Subtraction Controls for Easy Correction */}
        {consumedMl > 0 && (
          <div className="flex items-center gap-1.5 mr-auto">
            <button
              type="button"
              onClick={() => handleAddMl(-125)}
              className="flex items-center gap-1 px-2.5 py-2 rounded-xl bg-[#141418] hover:bg-red-950/50 text-stone-400 hover:text-orange-300 border border-white/[0.08] font-medium text-xs transition cursor-pointer"
              title="خصم نصف كوب (125 مل) للتعديل"
            >
              <Minus className="w-3 h-3" />
              <span>- 125 مل</span>
            </button>

            <button
              type="button"
              onClick={() => handleAddMl(-250)}
              className="flex items-center gap-1 px-2.5 py-2 rounded-xl bg-[#141418] hover:bg-red-950/60 text-stone-400 hover:text-red-300 border border-white/[0.08] font-medium text-xs transition cursor-pointer"
              title="تراجع عن كوب (خصم 250 مل)"
            >
              <Minus className="w-3 h-3" />
              <span>- كوب (250)</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
