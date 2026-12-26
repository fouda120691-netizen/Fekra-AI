import React, { useState } from 'react';
import { ClipboardList, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { UserStats, Goal, ActivityLevel, Gender } from '../utils/fitness-calculator';

interface Props {
  userStats: UserStats;
  onSave: (stats: UserStats) => void;
}

export function PersonalDataCard({ userStats, onSave }: Props) {
  const { updateProfile } = useAuth();
  const [done, setDone] = useState(() => localStorage.getItem('fekra_personal_data_done') === '1');
  const [form, setForm] = useState<UserStats>({ ...userStats });
  const [saving, setSaving] = useState(false);

  if (done) return null;

  const set = <K extends keyof UserStats>(key: K, value: UserStats[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const submit = async () => {
    setSaving(true);
    try {
      onSave(form);
      await updateProfile({
        weightKg: form.weightKg,
        heightCm: form.heightCm,
        age: form.age,
        gender: form.gender,
        activityLevel: form.activityLevel,
        goal: form.goal,
      });
      localStorage.setItem('fekra_personal_data_done', '1');
      setDone(true);
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    'w-full rounded-xl bg-black/40 border border-emerald-400/30 px-3 py-2.5 text-white font-bold outline-none focus:border-emerald-300';
  const labelCls = 'block text-xs font-black text-emerald-200 mb-1';

  return (
    <section dir="rtl" className="mb-6 rounded-3xl border border-emerald-400/40 bg-emerald-950/60 backdrop-blur p-4 sm:p-6 shadow-[0_0_40px_rgba(16,185,129,0.25)]">
      <div className="flex items-center gap-2 mb-1">
        <ClipboardList className="w-6 h-6 text-emerald-300" />
        <h2 className="text-lg sm:text-xl font-black text-white">أول خطوة: املأ بياناتك الشخصية</h2>
      </div>
      <p className="text-sm text-emerald-100/80 mb-4">
        عشان فورمة يحسب سعراتك وخطتك على مقاسك ويبدأ يساعدك صح من أول يوم.
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div>
          <label className={labelCls}>الوزن (كجم)</label>
          <input type="number" min={30} max={300} className={inputCls} value={form.weightKg}
            onChange={(e) => set('weightKg', Number(e.target.value))} />
        </div>
        <div>
          <label className={labelCls}>الطول (سم)</label>
          <input type="number" min={100} max={250} className={inputCls} value={form.heightCm}
            onChange={(e) => set('heightCm', Number(e.target.value))} />
        </div>
        <div>
          <label className={labelCls}>السن</label>
          <input type="number" min={12} max={90} className={inputCls} value={form.age}
            onChange={(e) => set('age', Number(e.target.value))} />
        </div>
        <div>
          <label className={labelCls}>النوع</label>
          <select className={inputCls} value={form.gender} onChange={(e) => set('gender', e.target.value as Gender)}>
            <option value="male">ذكر</option>
            <option value="female">أنثى</option>
          </select>
        </div>
        <div>
          <label className={labelCls}>هدفك</label>
          <select className={inputCls} value={form.goal} onChange={(e) => set('goal', e.target.value as Goal)}>
            <option value="fat_loss">خسارة دهون</option>
            <option value="muscle_gain">بناء عضلات</option>
            <option value="recomp">إعادة تشكيل الجسم</option>
            <option value="fitness">لياقة عامة</option>
          </select>
        </div>
        <div>
          <label className={labelCls}>نشاطك اليومي</label>
          <select className={inputCls} value={form.activityLevel} onChange={(e) => set('activityLevel', e.target.value as ActivityLevel)}>
            <option value="sedentary">قليل الحركة</option>
            <option value="light">نشاط خفيف</option>
            <option value="moderate">نشاط متوسط</option>
            <option value="active">نشاط عالي</option>
            <option value="very_active">نشاط عالي جدًا</option>
          </select>
        </div>
      </div>
      <button
        type="button"
        disabled={saving}
        onClick={submit}
        className="mt-4 w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-emerald-400 text-emerald-950 font-black px-8 py-3 hover:bg-emerald-300 transition cursor-pointer disabled:opacity-60"
      >
        <CheckCircle2 className="w-5 h-5" />
        {saving ? 'بيتحفظ…' : 'احفظ بياناتي وابدأ'}
      </button>
    </section>
  );
}
