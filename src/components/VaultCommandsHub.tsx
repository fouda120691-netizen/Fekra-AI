/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Sparkles,
  Copy,
  Check,
  ChevronRight,
  Lightbulb,
  AlertTriangle,
  Play,
  RotateCcw,
  Zap,
  ArrowLeft,
  Compass,
} from 'lucide-react';
import {
  VAULT_COMMANDS,
  VaultCommand,
  THREE_RULES,
  FOUR_MISTAKES,
  PATH_RECOMMENDATIONS,
} from '../data/vault-commands';
import { UserStats, formatGoalLabel } from '../utils/fitness-calculator';

interface VaultCommandsHubProps {
  userStats: UserStats;
  currentExtra: { workoutDays: number; location: string; budgetEGP: number };
  onRunCommand: (command: VaultCommand, filledPrompt: string) => void;
  onOpenProfile: () => void;
}

export const VaultCommandsHub: React.FC<VaultCommandsHubProps> = ({
  userStats,
  currentExtra,
  onRunCommand,
  onOpenProfile,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('الكل');
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [activePathFilter, setActivePathFilter] = useState<string | null>(null);

  // Helper to replace brackets with actual user stats
  const getFilledPrompt = (cmd: VaultCommand): string => {
    return cmd.promptTemplate
      .replace(/\[السن\]/g, String(userStats.age))
      .replace(/\[الوزن\]/g, String(userStats.weightKg))
      .replace(/\[الطول\]/g, String(userStats.heightCm))
      .replace(/\[هدفك\]/g, formatGoalLabel(userStats.goal))
      .replace(/\[عدد الأيام\]/g, String(currentExtra.workoutDays || 4))
      .replace(/\[مدة التمرينة\]/g, '45')
      .replace(/\[جيم \/ البيت\]/g, currentExtra.location || 'الجيم')
      .replace(/\[الميزانية\]/g, String(currentExtra.budgetEGP || 500))
      .replace(/\[اسم التمرين\]/g, 'السكوات (Barbell Squat)')
      .replace(/\[السبب: مفيش جهاز \/ بيوجعني ركبتي\]/g, 'بيوجعني ركبتي في النزول')
      .replace(/\[الوزن الجديد\]/g, String(userStats.weightKg - 1))
      .replace(/\[عدد\] تمرينات من \[عدد\]/g, `${currentExtra.workoutDays} تمرينات من ${currentExtra.workoutDays}`)
      .replace(/\[نسبة\]٪/g, '85%')
      .replace(/\[اكتب\]/g, 'صعوبة شرب الماء الكافي في الشتاء')
      .replace(/\[مدة الانقطاع\]/g, 'أسبوعين');
  };

  const handleCopy = (cmd: VaultCommand) => {
    const text = getFilledPrompt(cmd);
    navigator.clipboard.writeText(text);
    setCopiedId(cmd.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const filteredCommands = VAULT_COMMANDS.filter((cmd) => {
    if (selectedCategory !== 'الكل' && cmd.category !== selectedCategory) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Hero Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#141418] via-[#111114] to-[#1C1210] border border-orange-500/30 p-6 sm:p-8 shadow-[0_14px_50px_rgba(0,0,0,0.7)]">
        <div className="absolute top-0 left-0 w-96 h-96 bg-red-600/10 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2 pointer-events-none" />
        <div className="absolute bottom-0 right-0 w-80 h-80 bg-orange-500/10 rounded-full blur-3xl translate-x-1/3 translate-y-1/3 pointer-events-none" />

        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-orange-500/15 text-orange-300 border border-orange-500/30 text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>الخزنة السرية المعتمدة لـ فورمة FORMA</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-black text-[#F8F7F4] leading-tight">
            أهلاً بيك يا بطل في <span className="bg-gradient-to-l from-red-500 via-orange-400 to-amber-300 bg-clip-text text-transparent">الخزنة السرية</span> 🔥
          </h1>

          <p className="text-sm sm:text-base text-stone-300 leading-relaxed">
            10 أوامر ذكية جاهزة ومُفصلة خصيصاً على بياناتك البدنية الحالية. الأوامر مكتوبة بالعربي الدارج وسهلة الفهم؛ اضغط على زر <strong className="text-orange-400">«تشغيل فوري»</strong> ليقوم فورمة FORMA بالإجابة فوراً، أو انسخ البرومبت واستخدمه.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <div className="text-xs bg-[#0B0B0E] px-3.5 py-2 rounded-xl border border-white/10 text-stone-300 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-orange-500" />
              <span>بياناتك الحالية:</span>
              <strong className="text-[#F8F7F4] font-mono tabular-nums">
                {userStats.age} سنة · {userStats.weightKg} كجم · {userStats.heightCm} سم · {formatGoalLabel(userStats.goal)}
              </strong>
            </div>

            <button
              type="button"
              onClick={onOpenProfile}
              className="text-xs text-orange-300 hover:text-orange-200 underline font-semibold transition cursor-pointer"
            >
              تعديل بياناتك الآن
            </button>
          </div>
        </div>
      </div>

      {/* 3 Rules Before You Start */}
      <div>
        <div className="flex items-center gap-2.5 mb-4">
          <Compass className="w-5 h-5 text-orange-400" />
          <h2 className="text-lg font-black text-[#F8F7F4]">قبل ما تبدأ — ٣ قواعد للنجاح الحقيقي</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {THREE_RULES.map((rule) => (
            <div
              key={rule.number}
              className="relative p-5 rounded-2xl bg-[#111114] border border-white/[0.08] hover:border-orange-500/40 transition duration-300 group shadow-md"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-2xl">{rule.icon}</span>
                <span className="text-xs font-black text-orange-300 bg-orange-500/15 px-2.5 py-0.5 rounded-lg border border-orange-500/30 font-mono">
                  قاعدة #{rule.number}
                </span>
              </div>
              <h3 className="text-base font-bold text-[#F8F7F4] mb-1.5 group-hover:text-orange-300 transition">
                {rule.title}
              </h3>
              <p className="text-xs text-stone-400 leading-relaxed">{rule.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Recommended Path Selector ("خد اللي على قدك") */}
      <div className="p-5 rounded-2xl bg-[#111114] border border-white/[0.08]">
        <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-orange-400" />
            <span className="text-sm font-bold text-[#F8F7F4]">🧩 خد اللي على قدك (مسارات سريعة مقترحة):</span>
          </div>
          {activePathFilter && (
            <button
              type="button"
              onClick={() => setActivePathFilter(null)}
              className="text-xs text-stone-400 hover:text-[#F8F7F4] flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>إلغاء التحديد</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {PATH_RECOMMENDATIONS.map((rec) => {
            const isSelected = activePathFilter === rec.profile;
            return (
              <button
                key={rec.profile}
                type="button"
                onClick={() => setActivePathFilter(isSelected ? null : rec.profile)}
                className={`text-right cursor-pointer p-3.5 rounded-xl border transition duration-200 ${
                  isSelected
                    ? 'bg-gradient-to-br from-red-950/60 to-orange-950/40 border-orange-400 shadow-md ring-1 ring-orange-400/30'
                    : rec.color
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-bold text-[#F8F7F4]">{rec.profile}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-black/50 text-stone-300">{rec.badge}</span>
                </div>
                <div className="text-[11px] text-stone-300 font-medium">
                  {rec.path.join(' ← ')}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Category Filter Bar */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 max-w-full">
          {['الكل', 'البداية', 'الأكل', 'التنفيذ', 'المتابعة'].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap border cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-gradient-to-r from-red-600 via-red-500 to-orange-500 text-white border-orange-400/40 shadow-[0_6px_18px_rgba(101,163,13,0.3)] font-black'
                  : 'bg-[#16161B] text-stone-400 border-white/10 hover:text-[#F8F7F4] hover:border-orange-500/40'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <div className="text-xs text-stone-400">
          عرض <strong className="text-orange-400 font-mono">{filteredCommands.length}</strong> من 10 أوامر ذكية
        </div>
      </div>

      {/* The 10 Vault Commands Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {filteredCommands.map((cmd) => {
          const filledPrompt = getFilledPrompt(cmd);
          const isCopied = copiedId === cmd.id;

          return (
            <div
              key={cmd.id}
              className="group relative flex flex-col justify-between rounded-3xl bg-[#111114] border border-white/[0.08] hover:border-orange-500/45 p-6 transition-all duration-300 shadow-[0_6px_28px_rgba(0,0,0,0.45)]"
            >
              {/* Card Header with Icon Badge */}
              <div>
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <div className="w-12 h-12 rounded-2xl bg-[#16161B] border border-white/10 flex items-center justify-center text-2xl shadow-md transform group-hover:scale-105 transition duration-300">
                        {cmd.icon}
                      </div>
                      <span className="absolute -bottom-1 -left-1 w-5 h-5 rounded-full bg-gradient-to-r from-red-600 to-orange-500 text-white text-[10px] font-black font-mono flex items-center justify-center border-2 border-[#111114]">
                        {cmd.id}
                      </span>
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] px-2 py-0.5 rounded-lg font-bold bg-[#16161B] text-stone-400 border border-white/10">
                          {cmd.category}
                        </span>
                      </div>
                      <h3 className="text-base sm:text-lg font-bold text-[#F8F7F4] group-hover:text-orange-300 transition mt-0.5">
                        {cmd.title}
                      </h3>
                    </div>
                  </div>
                </div>

                {/* Description & Why it Works */}
                <div className="space-y-2 mb-4 text-xs">
                  <div className="text-stone-300 flex items-start gap-1.5">
                    <span className="text-orange-400 font-bold shrink-0">الهدف:</span>
                    <span>{cmd.description}</span>
                  </div>
                  <div className="text-stone-400 flex items-start gap-1.5">
                    <span className="text-red-400 font-bold shrink-0">ليه بيشتغل:</span>
                    <span>{cmd.whyItWorks}</span>
                  </div>
                </div>

                {/* Dynamic Prompt Box with replaced user stats */}
                <div className="relative mb-4 p-3.5 rounded-2xl bg-[#0B0B0E] border border-white/[0.08] text-xs text-stone-200 leading-relaxed select-all max-h-36 overflow-y-auto">
                  <div className="text-[10px] uppercase font-bold tracking-wider text-stone-500 mb-1 flex items-center justify-between">
                    <span>البرومبت الجاهز للذكاء الاصطناعي:</span>
                    <span className="text-orange-400 font-normal">مُعد بالبيانات الفعلية ✓</span>
                  </div>
                  <p className="text-xs text-stone-200 whitespace-pre-wrap">{filledPrompt}</p>
                </div>

                {/* Tip box */}
                <div className="flex items-center gap-2 p-2.5 rounded-xl bg-orange-500/10 border border-orange-500/25 text-xs text-orange-200 mb-4">
                  <Lightbulb className="w-4 h-4 text-orange-400 shrink-0" />
                  <span>
                    <strong>نصيحة سريعة:</strong> {cmd.tips}
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 pt-3 border-t border-white/[0.08]">
                {/* 1-Click Run with AI Coach */}
                <button
                  type="button"
                  onClick={() => onRunCommand(cmd, filledPrompt)}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-gradient-to-r from-red-600 via-red-500 to-orange-500 hover:from-red-500 hover:via-orange-500 hover:to-amber-500 text-white font-black text-xs shadow-[0_8px_20px_rgba(101,163,13,0.35)] border border-orange-400/30 transition transform active:scale-98 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-white" />
                  <span>تشغيل فوري في فورمة FORMA</span>
                </button>

                {/* Copy Button */}
                <button
                  type="button"
                  onClick={() => handleCopy(cmd)}
                  className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border text-xs font-bold transition cursor-pointer ${
                    isCopied
                      ? 'bg-orange-500/20 text-orange-300 border-orange-500/50'
                      : 'bg-[#16161B] hover:bg-[#221916] text-stone-300 border-white/10 hover:border-orange-500/40'
                  }`}
                  title="نسخ البرومبت إلى الحافظة"
                >
                  {isCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-orange-400" />
                      <span>تم النسخ!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-stone-400" />
                      <span>نسخ</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* 4 Fatal Mistakes to Avoid */}
      <div className="p-6 rounded-3xl bg-gradient-to-br from-[#1C1012] via-[#111114] to-[#0B0B0E] border border-red-500/30 shadow-lg">
        <div className="flex items-center gap-2.5 mb-4">
          <AlertTriangle className="w-5 h-5 text-red-400" />
          <h2 className="text-lg font-black text-[#F8F7F4]">احذر: ٤ غلطات بتبوّظ الخطة وبتوقفك</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {FOUR_MISTAKES.map((item) => (
            <div
              key={item.id}
              className="p-4 rounded-2xl bg-[#0B0B0E] border border-red-500/20 text-right space-y-1.5"
            >
              <div className="flex items-center gap-2 text-red-400 font-bold text-sm">
                <span className="w-5 h-5 rounded-full bg-red-500/20 flex items-center justify-center text-xs font-mono">
                  {item.id}
                </span>
                <span>{item.title}</span>
              </div>
              <p className="text-xs text-stone-300 leading-relaxed">{item.text}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
