/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo } from 'react';
import { Scale, HeartPulse, CheckCircle2, AlertTriangle, Info, Sparkles } from 'lucide-react';

interface BMICalculatorCardProps {
  weightKg: number;
  heightCm: number;
}

export type BMICategoryKey = 'underweight' | 'normal' | 'overweight' | 'obese';

export interface BMIData {
  bmi: number;
  key: BMICategoryKey;
  label: string;
  description: string;
  badgeBg: string;
  badgeText: string;
  borderColor: string;
  accentColor: string;
  zoneColor: string; // explicit hex, immune to theme scale remapping
  minHealthyWeight: number;
  maxHealthyWeight: number;
  weightDifferenceText: string;
}

export function getBMIData(weightKg: number, heightCm: number): BMIData {
  if (weightKg <= 0 || heightCm <= 0) {
    return {
      bmi: 0,
      key: 'normal',
      label: 'غير محدد',
      description: 'يرجى إدخال وزن وطول صالحين',
      badgeBg: 'bg-[#16161B]',
      badgeText: 'text-stone-400',
      borderColor: 'border-white/10',
      accentColor: 'text-stone-400',
      zoneColor: '#A8A29E',
      minHealthyWeight: 0,
      maxHealthyWeight: 0,
      weightDifferenceText: '',
    };
  }

  const heightM = heightCm / 100;
  const bmi = Number((weightKg / (heightM * heightM)).toFixed(1));

  // Healthy weight range for this height (BMI 18.5 - 24.9)
  const minHealthyWeight = Number((18.5 * heightM * heightM).toFixed(1));
  const maxHealthyWeight = Number((24.9 * heightM * heightM).toFixed(1));

  let key: BMICategoryKey = 'normal';
  let label = 'وزن طبيعي متناسق';
  let description = 'كتلة جسمك في النطاق الصحي المثالي. حافظ على نشاطك الرياضي وتوازن وجباتك.';
  let badgeBg = 'bg-emerald-500/20';
  let badgeText = 'text-emerald-300';
  let borderColor = 'border-emerald-500/40';
  let accentColor = 'text-emerald-400';
  let zoneColor = '#4ADE80';
  let weightDifferenceText = 'أنت في النطاق المثالي المستهدف!';

  if (bmi < 18.5) {
    key = 'underweight';
    label = 'نحافة (أقل من الطبيعي)';
    description = 'وزنك أقل من المعدل الطبيعي لطولك. يُنصح بزيادة السعرات الصحية وتمارين المقاومة لبناء كتلة عضلية.';
    badgeBg = 'bg-sky-500/20';
    badgeText = 'text-sky-300';
    borderColor = 'border-sky-500/40';
    accentColor = 'text-sky-400';
    zoneColor = '#A3E635';
    const diff = (minHealthyWeight - weightKg).toFixed(1);
    weightDifferenceText = `تحتاج زيادة حوالي ${diff} كجم للوصول للنطاق الطبيعي.`;
  } else if (bmi < 25) {
    key = 'normal';
    label = 'وزن طبيعي وصحي';
    description = 'ممتاز! وزنك مثالي ومتناسق مع طولك، مما يقلل من مخاطر الأمراض المزمنة ويمنحك مرونة حركية عالية.';
    badgeBg = 'bg-emerald-500/20';
    badgeText = 'text-emerald-300';
    borderColor = 'border-emerald-500/40';
    accentColor = 'text-emerald-400';
    weightDifferenceText = 'وزنك الحالي ضمن النطاق الصحي المثالي لطولك.';
  } else if (bmi < 30) {
    key = 'overweight';
    label = 'زيادة في الوزن';
    description = 'وزنك أعلى قليلاً من المعدل الطبيعي. مع عجز سعرات معتدل (300-500 سعرة) وزيادة الخطوات، ستصل للوزن المثالي سريعاً.';
    badgeBg = 'bg-amber-500/20';
    badgeText = 'text-amber-300';
    borderColor = 'border-amber-500/40';
    accentColor = 'text-amber-400';
    zoneColor = '#F97316';
    const diff = (weightKg - maxHealthyWeight).toFixed(1);
    weightDifferenceText = `ينصح بخسارة حوالي ${diff} كجم للوصول للنطاق المثالي.`;
  } else {
    key = 'obese';
    label = 'سمنة (تتطلب تنظيم نمط الحياة)';
    description = 'مؤشر كتلة جسمك يقع ضمن نطاق السمنة. البدء بخطة تغذية متوازنة منخفضة السكر وتمارين تدريجية سيُحدث فارقاً جذرياً في صحتك ومفاصلك.';
    badgeBg = 'bg-rose-500/20';
    badgeText = 'text-rose-300';
    borderColor = 'border-rose-500/40';
    accentColor = 'text-rose-400';
    zoneColor = '#DC2626';
    const diff = (weightKg - maxHealthyWeight).toFixed(1);
    weightDifferenceText = `ينصح بخسارة حوالي ${diff} كجم لاستعادة الوزن المتناسق وحماية المفاصل.`;
  }

  return {
    bmi,
    key,
    label,
    description,
    badgeBg,
    badgeText,
    borderColor,
    accentColor,
    zoneColor,
    minHealthyWeight,
    maxHealthyWeight,
    weightDifferenceText,
  };
}

export const BMICalculatorCard: React.FC<BMICalculatorCardProps> = ({ weightKg, heightCm }) => {
  const data = useMemo(() => getBMIData(weightKg, heightCm), [weightKg, heightCm]);

  // Position on gauge: BMI scale typically runs from 15 to 35
  const gaugePercent = useMemo(() => {
    if (!data.bmi || data.bmi <= 0) return 0;
    const minScale = 14;
    const maxScale = 36;
    const clamped = Math.max(minScale, Math.min(maxScale, data.bmi));
    return ((clamped - minScale) / (maxScale - minScale)) * 100;
  }, [data.bmi]);

  return (
    <div
      className="rounded-2xl p-4 sm:p-5 transition-all duration-300 border bg-[#0B0B0E] shadow-lg space-y-4 relative overflow-hidden"
      style={{ borderColor: `${data.zoneColor}66` }}
    >
      {/* Subtle background glow matching category */}
      <div
        className="absolute -top-12 -right-12 w-36 h-36 rounded-full blur-3xl opacity-20 pointer-events-none"
        style={{ backgroundColor: data.zoneColor }}
      />

      {/* Header Row */}
      <div className="relative z-10 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#16161B] border border-white/10 flex items-center justify-center text-orange-400">
            <HeartPulse className="w-5 h-5 text-red-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-bold text-[#F8F7F4]">مؤشر كتلة الجسم (BMI)</h4>
              <span className="text-[10px] text-stone-500 font-mono">تلقائي فوري</span>
            </div>
            <p className="text-[11px] text-stone-400">محسوب بناءً على الوزن ({weightKg} كجم) والطول ({heightCm} سم)</p>
          </div>
        </div>

        {/* BMI Value Badge & Category */}
        <div className="flex items-center gap-2">
          <div className="text-right">
            <span className="text-xl sm:text-2xl font-black font-mono tabular-nums" style={{ color: data.zoneColor }}>
              {data.bmi}
            </span>
            <span className="text-[10px] text-stone-400 mr-1">كجم/م²</span>
          </div>

          <div
            className="px-3 py-1 rounded-xl text-xs font-bold border"
            style={{ borderColor: `${data.zoneColor}80`, backgroundColor: `${data.zoneColor}26`, color: data.zoneColor }}
          >
            {data.label}
          </div>
        </div>
      </div>

      {/* Visual Spectrum Gauge */}
      <div className="relative z-10 space-y-1.5 pt-1">
        <div className="flex items-center justify-between text-[10px] text-stone-400 font-medium">
          <span style={{ color: '#A3E635' }}>نحافة (&lt; 18.5)</span>
          <span style={{ color: '#22C55E' }}>طبيعي (18.5 - 24.9)</span>
          <span className="font-bold" style={{ color: '#F97316' }}>وزن زائد (25 - 29.9)</span>
          <span className="font-bold" style={{ color: '#EF4444' }}>سمنة (&ge; 30)</span>
        </div>

        {/* 4 Colored Bar Segments */}
        <div className="relative h-3 w-full rounded-full overflow-hidden flex bg-[#18181D] p-0.5 border border-white/[0.08]">
          <div className="h-full w-[25%] rounded-r-full transition-all" style={{ backgroundColor: '#A3E635', opacity: data.key === 'underweight' ? 1 : 0.45, boxShadow: data.key === 'underweight' ? '0 0 10px #A3E635' : 'none' }} title="نحافة" />
          <div className="h-full w-[35%] transition-all" style={{ backgroundColor: '#22C55E', opacity: data.key === 'normal' ? 1 : 0.45, boxShadow: data.key === 'normal' ? '0 0 10px #22C55E' : 'none' }} title="وزن طبيعي" />
          <div className="h-full w-[20%] transition-all" style={{ backgroundColor: '#F97316', opacity: data.key === 'overweight' ? 1 : 0.55, boxShadow: data.key === 'overweight' ? '0 0 12px #F97316' : 'none' }} title="وزن زائد" />
          <div className="h-full w-[20%] rounded-l-full transition-all" style={{ backgroundColor: '#DC2626', opacity: data.key === 'obese' ? 1 : 0.55, boxShadow: data.key === 'obese' ? '0 0 12px #DC2626' : 'none' }} title="سمنة" />
        </div>

        {/* Pointer Pin representing current BMI */}
        <div className="relative h-4 w-full">
          <div
            className="absolute top-0 transform translate-x-1/2 flex flex-col items-center transition-all duration-500"
            style={{ right: `${Math.max(4, Math.min(96, gaugePercent))}%` }}
          >
            <div className="w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-b-[6px] border-b-white" />
            <span className="text-[9px] font-mono font-bold text-white bg-[#18181D] px-1 rounded border shadow-sm" style={{ borderColor: data.zoneColor, color: data.zoneColor }}>
              {data.bmi}
            </span>
          </div>
        </div>
      </div>

      {/* Health Info & Guidance */}
      <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
        {/* Ideal Weight Card */}
        <div className="p-3 rounded-xl bg-[#111114] border border-white/[0.07] space-y-1">
          <div className="text-[11px] text-stone-400 flex items-center gap-1.5 font-medium">
            <Scale className="w-3.5 h-3.5 text-orange-400" />
            <span>النطاق الصحي المثالي لطولك ({heightCm} سم):</span>
          </div>
          <div className="text-xs font-bold text-orange-400 font-mono">
            {data.minHealthyWeight} كجم - {data.maxHealthyWeight} كجم
          </div>
          <div className="text-[10px] text-stone-400">{data.weightDifferenceText}</div>
        </div>

        {/* Status Tip */}
        <div className="p-3 rounded-xl bg-[#111114] border border-white/[0.07] space-y-1">
          <div className="text-[11px] text-stone-400 flex items-center gap-1.5 font-medium">
            <Sparkles className="w-3.5 h-3.5 text-red-400" />
            <span>نصيحة فورمة FORMA لنتيجتك:</span>
          </div>
          <p className="text-[11px] text-stone-300 leading-relaxed">{data.description}</p>
        </div>
      </div>
    </div>
  );
};
