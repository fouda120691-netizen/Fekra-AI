/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { safeFetchJson, streamChat } from '../lib/apiClient';
import {
  X,
  Send,
  Sparkles,
  Bot,
  User,
  Copy,
  Check,
  RotateCcw,
  Flame,
  Maximize2,
  Minimize2,
  Utensils,
  Dumbbell,
  Zap,
  Lock,
} from 'lucide-react';
import { UserStats, formatGoalLabel } from '../utils/fitness-calculator';
import { VAULT_COMMANDS, VaultCommand } from '../data/vault-commands';
import { useAuth } from '../context/AuthContext';
import { isVaultCommandUnlocked } from '../utils/subscription';

export interface ChatMessage {
  id: string;
  role: 'assistant' | 'user';
  content: string;
  timestamp: string;
  promptTitle?: string;
  domain?: string;
}

interface AICoachDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  userStats: UserStats;
  currentExtra: { workoutDays: number; location: string; budgetEGP: number };
  initialPrompt?: string;
  initialPromptTitle?: string;
  onRequireUpgrade?: (reason?: string) => void;
}

function renderMarkdownContent(text: string) {
  const lines = text.split('\n');

  return lines.map((line, lineIdx) => {
    const trimmed = line.trim();
    if (!trimmed) {
      return <div key={lineIdx} className="h-2" />;
    }

    if (trimmed.startsWith('### ') || trimmed.startsWith('## ') || trimmed.startsWith('# ')) {
      const headerText = trimmed.replace(/^#+\s*/, '');
      return (
        <h4 key={lineIdx} className="text-sm font-black text-orange-300 mt-2 mb-1">
          {headerText}
        </h4>
      );
    }

    if (trimmed.startsWith('• ') || trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      const itemContent = trimmed.replace(/^[-•*]\s*/, '');
      return (
        <div key={lineIdx} className="flex items-start gap-2 pr-2 my-1">
          <span className="text-orange-400 font-bold shrink-0 mt-0.5">•</span>
          <span className="text-stone-200">{parseInlineFormatting(itemContent)}</span>
        </div>
      );
    }

    const numberedMatch = trimmed.match(/^(\d+)[\.\)]\s*(.*)/);
    if (numberedMatch) {
      const num = numberedMatch[1];
      const rest = numberedMatch[2];
      return (
        <div key={lineIdx} className="flex items-start gap-2 pr-1 my-1.5">
          <span className="px-1.5 py-0.2 rounded bg-orange-500/20 text-orange-300 text-[11px] font-bold shrink-0 mt-0.5 border border-orange-500/30 font-mono">
            {num}
          </span>
          <span className="text-stone-200">{parseInlineFormatting(rest)}</span>
        </div>
      );
    }

    return (
      <p key={lineIdx} className="my-1 leading-relaxed text-stone-200">
        {parseInlineFormatting(line)}
      </p>
    );
  });
}

function parseInlineFormatting(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      const inner = part.slice(2, -2);
      return (
        <strong key={i} className="text-orange-300 font-bold">
          {inner}
        </strong>
      );
    }
    if (part.startsWith('*(') && part.endsWith(')*')) {
      return (
        <span key={i} className="text-stone-400 italic text-[11px]">
          {part.slice(1, -1)}
        </span>
      );
    }
    return part;
  });
}

export const AICoachDrawer: React.FC<AICoachDrawerProps> = ({
  isOpen,
  onClose,
  userStats,
  currentExtra,
  initialPrompt,
  initialPromptTitle,
  onRequireUpgrade,
}) => {
  const { effectiveTier, checkFeatureAccess, incrementAiUsage } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: `أهلاً بيك يا بطل في **فورمة FORMA**! أنا كوتش التغذية الرياضية والجيم الخاص بيك.
أنا متذكر بياناتك:
• **السن:** ${userStats.age} سنة | **الوزن:** ${userStats.weightKg} كجم | **الطول:** ${userStats.heightCm} سم
• **الهدف:** ${formatGoalLabel(userStats.goal)}
• **التمرين:** ${currentExtra.workoutDays} أيام أسبوعياً في ${currentExtra.location}
• **ميزانية الدايت:** حوالي ${currentExtra.budgetEGP} جنيه مصري.

أنا مبرمج للتفريق بين أسئلة **الأنظمة الغذائية والدايت المصري** وبين أسئلة **تمارين الجيم والمنزل والأداء الحركي**.
اختر من الاقتراحات السريعة أدناه أو اكتب سؤالك وسأرد عليك فوراً!`,
      timestamp: 'الآن',
      domain: 'تغذية وتمارين شاملة 🔥',
    },
  ]);

  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [quickFilter, setQuickFilter] = useState<'all' | 'nutrition' | 'gym'>('all');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  useEffect(() => {
    if (initialPrompt && isOpen) {
      handleRunPrompt(initialPrompt, initialPromptTitle);
    }
  }, [initialPrompt, isOpen]);

  // Helper to fill prompt templates with user data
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

  const handleRunPrompt = async (promptText: string, title?: string, cmdId?: number) => {
    if (cmdId && !isVaultCommandUnlocked(effectiveTier, cmdId)) {
      const vaultAccess = checkFeatureAccess('vault_commands');
      onRequireUpgrade?.(vaultAccess.reason);
      return;
    }

    const access = checkFeatureAccess('ai_chat');
    if (!access.allowed) {
      if (onRequireUpgrade) onRequireUpgrade(access.reason);
      return;
    }
    incrementAiUsage();

    const isNutrition = /(أكل|دايت|سعر|بروتين|وجب|فول|بيض|عيش|سلط|ميزانية|سوبرماركت|شراء|مشتريات)/i.test(promptText);
    const domain = isNutrition ? 'تغذية ودايت مصري 🥗' : 'جيم وتمارين حركية 🏋️';

    const userMsgId = `user-${Date.now()}`;
    const userMsg: ChatMessage = {
      id: userMsgId,
      role: 'user',
      content: promptText,
      timestamp: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
      promptTitle: title,
      domain,
    };

    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);

    try {
      const result = await safeFetchJson<{ success?: boolean; text?: string; domain?: string }>(
        '/api/coach/run-prompt',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            cmdNumber: cmdId,
            customPrompt: promptText,
            userData: {
              age: userStats.age,
              weight: userStats.weightKg,
              height: userStats.heightCm,
              goal: formatGoalLabel(userStats.goal),
              days: currentExtra.workoutDays,
              location: currentExtra.location,
              budget: currentExtra.budgetEGP,
            },
          }),
        },
        {
          success: true,
          text: isNutrition
            ? `🥗 **إرشاد التغذية المخصص لوزنك (${userStats.weightKg} كجم):**\n• الهدف: ${formatGoalLabel(userStats.goal)}\n• الميزانية المقدرة: ~${currentExtra.budgetEGP} جنيه مصري.\n• الوجبات تركز على الشبع بأكل البيت المصري الغني بالبروتين والنشويات المعقدة.`
            : `🏋️ **إرشاد التمرين المخصص لجدولك (${currentExtra.workoutDays} أيام في ${currentExtra.location}):**\n• التركيز الأساسي: إتقان المدى الحركي الكامل وتجنب الضغط الزائد على الأوتار.\n• التدرج في الأحمال وزيادة الأوزان بعد ثبات التكنيك لمدة أسبوعين.`,
        }
      );

      const botText = result.data?.text || 'تم تجهيز إرشادات الخطة بنجاح، استمر في الالتزام!';

      const botMsg: ChatMessage = {
        id: `bot-${Date.now()}`,
        role: 'assistant',
        content: botText,
        timestamp: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
        domain,
      };

      setMessages((prev) => [...prev, botMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-fallback-${Date.now()}`,
          role: 'assistant',
          content: isNutrition
            ? '🥗 تم تجهيز إرشادات التغذية المصرية وفق وزنك وهدفك، استمر في الالتزام!'
            : '🏋️ تم تجهيز إرشادات التمرين وجدول الجيم وفق بياناتك البدنية، استمر في متابعة تدريبك!',
          timestamp: 'الآن',
          domain,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim() || isLoading) return;

    const access = checkFeatureAccess('ai_chat');
    if (!access.allowed) {
      if (onRequireUpgrade) onRequireUpgrade(access.reason);
      return;
    }
    incrementAiUsage();

    const userText = inputMessage.trim();
    setInputMessage('');

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: userText,
      timestamp: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);

    const isNutrition = /(أكل|دايت|سعر|بروتين|وجب|فول|بيض|عيش|سلط|جوع|شبع|مطبخ|مشروب|مياه|كارب|دهون|سعرات|فطار|غدا|عشا|سناك)/i.test(userText);
    const fallbackReply = isNutrition
      ? `🥗 إرشاد الكوتش للتغذية: بخصوص "${userText}"، احرص على تناول البروتين الكافي من مصادرك الاقتصادية (بيض، جبنة قريش، فول) مع شرب لتر ماء إضافي، وتثبيت مواعيد وجباتك.`
      : `🏋️ إرشاد الكوتش للتمرين: بخصوص "${userText}"، التكنيك السليم هو الأساس. خذ راحة 60-90 ثانية بين المجموعات ولا تغتر بالأوزان قبل إتقان المدى الحركي الكامل.`;

    const botMsgId = `bot-${Date.now()}`;
    const botTimestamp = new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
    try {
      // Streamed reply: text appears progressively as the assistant generates it.
      let placeholderAdded = false;
      const streamed = await streamChat(
        '/api/coach/chat',
        {
          message: userText,
          history: messages.slice(-8),
          userData: {
            age: userStats.age,
            weight: userStats.weightKg,
            height: userStats.heightCm,
            goal: formatGoalLabel(userStats.goal),
            location: currentExtra.location,
            days: currentExtra.workoutDays,
            budget: currentExtra.budgetEGP,
          },
        },
        (accumulated) => {
          if (!placeholderAdded) {
            placeholderAdded = true;
            setMessages((prev) => [
              ...prev,
              { id: botMsgId, role: 'assistant', content: accumulated, timestamp: botTimestamp },
            ]);
          } else {
            setMessages((prev) =>
              prev.map((m) => (m.id === botMsgId ? { ...m, content: accumulated } : m))
            );
          }
        }
      );

      if (streamed?.reply) {
        setMessages((prev) => {
          const finalMsg = {
            id: botMsgId,
            role: 'assistant' as const,
            content: streamed.reply,
            timestamp: botTimestamp,
            domain: streamed.domain,
          };
          return placeholderAdded
            ? prev.map((m) => (m.id === botMsgId ? finalMsg : m))
            : [...prev, finalMsg];
        });
        return;
      }

      // Streaming unavailable (offline / older backend): local fallback.
      setMessages((prev) => [
        ...prev,
        {
          id: botMsgId,
          role: 'assistant',
          content: fallbackReply,
          timestamp: botTimestamp,
          domain: isNutrition ? 'تغذية ودايت مصري 🥗' : 'جيم وتمارين حركية 🏋️',
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-fallback-${Date.now()}`,
          role: 'assistant',
          content: fallbackReply,
          timestamp: 'الآن',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyContent = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Filter commands by Diet vs Gym
  const filteredQuickCommands = VAULT_COMMANDS.filter((cmd) => {
    if (quickFilter === 'nutrition') return cmd.category === 'الأكل';
    if (quickFilter === 'gym') return cmd.category === 'البداية' || cmd.category === 'التنفيذ' || cmd.category === 'المتابعة';
    return true;
  });

  // Dynamic coaching domain based on last message
  const latestDomain = [...messages].reverse().find((m) => m.domain)?.domain || 'لياقة وتغذية متكاملة 🔥';

  // Quick conversation suggestions with explicit command IDs
  const QUICK_SUGGESTIONS = [
    { label: '🍲 اقترح أكلة مصرية بديلة', prompt: 'اقترح عليا وجبة مصرية صحية بديلة وسهلة التحضير من أكل البيت تناسب سعراتي وهدفي.', cmdId: 4 },
    { label: '🦵 تجنب ألم الركبة في السكوات', prompt: 'ازاي أعمل تمرين السكوات بدون ما ركبتي توجعني؟ وايه الأخطاء الشائعة اللي اتجنبها؟', cmdId: 7 },
    { label: '📊 احسبلي السعرات والبروتين', prompt: 'احسبلي احتياجي الدقيق من السعرات والبروتين بالجرام لوزني وطولي وهدفي خطوة بخطوة.', cmdId: 5 },
    { label: '🏠 تمرين 20 دقيقة بالبيت', prompt: 'اعملي تمرينة سريعة 20 دقيقة في البيت بدون أي أجهزة تشغل كامل الجسم وتحرق دهون.', cmdId: 3 },
    { label: '🛒 قايمة مشتريات بميزانيتي', prompt: 'طلّعلي قايمة مشتريات الأسبوع للأكل الصحي بميزانية اقتصادية مع نصائح التجهيز المسبق Meal Prep.', cmdId: 6 },
    { label: '⚡ ازاي أكسر ثبات الوزن؟', prompt: 'وزني ثابت بقاله أسبوعين رغم الالتزام بالدايت والتمرين، ايه الحلول الذكية لكسر ثبات الوزن؟', cmdId: 9 },
    { label: '🔄 بديل لتمرين بالبار', prompt: 'لو تمرين بالبار بيعملي إجهاد في المفاصل، اقترحلي بدائل بالدمبلز أو أجهزة بنفس الفاعلية.', cmdId: 8 },
    { label: '🔥 خطة عودة بعد أسبوعين', prompt: 'أنا قطعت تمرين ودايت بقالي أسبوعين، اعملي خطة عودة سهلة وتدريجية من غير إحباط.', cmdId: 10 },
  ];

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm animate-fadeIn">
      {/* Click outside backdrop */}
      <div className="absolute inset-0" onClick={onClose} />

      <div
        className={`relative z-10 h-full bg-[#111114] border-r sm:border-r-0 sm:border-l border-orange-500/30 shadow-[0_0_60px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden transition-all duration-300 ${
          isExpanded ? 'w-full max-w-4xl' : 'w-full max-w-2xl'
        }`}
      >
        {/* Top Crimson-Orange Luxury Accent Bar */}
        <div className="h-0.5 w-full bg-gradient-to-r from-red-600 via-orange-500 to-amber-500 shrink-0" />

        {/* Drawer Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-gradient-to-r from-[#161214] via-[#111114] to-[#1A1311] border-b border-white/[0.08]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-600 via-red-500 to-orange-500 flex items-center justify-center text-white shadow-[0_6px_18px_rgba(101,163,13,0.4)] border border-orange-400/30">
              <Flame className="w-5 h-5 fill-white" />
            </div>

            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-black text-[#F8F7F4]">كوتش فورمة FORMA</h3>
                <span className="text-[10px] px-2 py-0.5 rounded-lg font-bold border bg-emerald-500/15 text-emerald-300 border-emerald-500/35">
                  {effectiveTier === 'vip' ? 'VIP · غير محدود ∞' : 'Pro · غير محدود ∞'}
                </span>
                <span
                  className={`text-[10px] px-2.5 py-0.5 rounded-lg font-bold border transition ${
                    latestDomain.includes('تغذية') || latestDomain.includes('دايت')
                      ? 'bg-orange-500/15 text-orange-300 border-orange-500/35'
                      : latestDomain.includes('جيم') || latestDomain.includes('تمارين')
                      ? 'bg-red-500/15 text-red-300 border-red-500/35'
                      : 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                  }`}
                >
                  {latestDomain.includes('تغذية') || latestDomain.includes('دايت')
                    ? '🥗 وضع استشاري التغذية والدايت المصري'
                    : latestDomain.includes('جيم') || latestDomain.includes('تمارين')
                    ? '🏋️ وضع كوتش التدريب وتكنيك الجيم'
                    : '🔥 وضع اللياقة والتغذية الشامل'}
                </span>
              </div>
              <p className="text-[11px] text-stone-400">يفهم الدايت المصري وتكنيك الجيم والمنزل بدون إصابات</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsExpanded(!isExpanded)}
              aria-label={isExpanded ? 'تضييق اللوحة' : 'توسيع اللوحة'}
              className="p-2 rounded-xl bg-[#16161B] hover:bg-[#221916] border border-white/10 text-stone-400 hover:text-[#F8F7F4] transition hidden sm:flex items-center justify-center cursor-pointer"
              title={isExpanded ? 'تضييق اللوحة' : 'توسيع اللوحة'}
            >
              {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setMessages([messages[0]]);
              }}
              aria-label="إعادة ضبط المحادثة"
              className="p-2 rounded-xl bg-[#16161B] hover:bg-red-950/60 border border-white/10 hover:border-red-500/40 text-stone-400 hover:text-red-300 transition cursor-pointer"
              title="إعادة ضبط المحادثة"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق اللوحة"
              className="p-2 rounded-xl bg-[#16161B] hover:bg-[#221916] border border-white/10 text-stone-400 hover:text-[#F8F7F4] transition cursor-pointer"
              title="إغلاق اللوحة"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Quick Suggestion Chips (The 10 Vault Auto-Replies) */}
        <div className="px-4 py-2.5 bg-[#0B0B0E] border-b border-white/[0.08]">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold text-stone-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-orange-400" />
              <span>اقتراحات الأوامر التلقائية الـ 10 (رد فوري بنقرة واحدة):</span>
            </span>

            {/* Quick Filter */}
            <div className="flex items-center gap-1 text-[10px]">
              <button
                type="button"
                onClick={() => setQuickFilter('all')}
                className={`px-2 py-0.5 rounded-md cursor-pointer transition ${
                  quickFilter === 'all'
                    ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white font-bold'
                    : 'text-stone-500 hover:text-stone-300'
                }`}
              >
                الكل
              </button>
              <button
                type="button"
                onClick={() => setQuickFilter('nutrition')}
                className={`px-2 py-0.5 rounded-md cursor-pointer transition ${
                  quickFilter === 'nutrition'
                    ? 'bg-orange-500/20 text-orange-300 border border-orange-500/40 font-bold'
                    : 'text-stone-500 hover:text-stone-300'
                }`}
              >
                دايت 🥗
              </button>
              <button
                type="button"
                onClick={() => setQuickFilter('gym')}
                className={`px-2 py-0.5 rounded-md cursor-pointer transition ${
                  quickFilter === 'gym'
                    ? 'bg-red-500/20 text-red-300 border border-red-500/40 font-bold'
                    : 'text-stone-500 hover:text-stone-300'
                }`}
              >
                جيم 🏋️
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {filteredQuickCommands.map((cmd) => {
              const unlocked = isVaultCommandUnlocked(effectiveTier, cmd.id);
              return (
                <button
                  key={cmd.id}
                  type="button"
                  onClick={() => handleRunPrompt(getFilledPrompt(cmd), cmd.title, cmd.id)}
                  disabled={isLoading}
                  className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[11px] transition active:scale-95 disabled:opacity-50 cursor-pointer ${
                    unlocked
                      ? 'bg-[#16161B] hover:bg-[#221916] border-white/10 hover:border-orange-500/50 text-stone-300 hover:text-[#F8F7F4]'
                      : 'bg-[#121216] border-orange-500/25 text-stone-400 hover:border-orange-500/50 hover:text-orange-200'
                  }`}
                  title={unlocked ? cmd.title : 'متاح في باقة Pro الاحترافية و VIP النخبة'}
                >
                  {!unlocked && <Lock className="w-3 h-3 text-orange-400 shrink-0" />}
                  <span>{cmd.icon}</span>
                  <span>{cmd.title}</span>
                  {!unlocked && (
                    <span className="text-[9px] font-black px-1 py-0.2 rounded bg-orange-500/20 text-orange-300">
                      Pro
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Messages Scroll Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-[#08080A]/60">
          {messages.map((msg) => {
            const isBot = msg.role === 'assistant';
            const isCopied = copiedId === msg.id;

            return (
              <div
                key={msg.id}
                className={`flex gap-3 ${isBot ? 'justify-start' : 'justify-end'} animate-fadeIn`}
              >
                {isBot && (
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-red-600/20 to-orange-500/20 border border-orange-500/40 flex items-center justify-center text-orange-400 shrink-0 mt-1">
                    <Bot className="w-4 h-4" />
                  </div>
                )}

                <div
                  className={`max-w-[88%] rounded-2xl p-4 sm:p-5 text-xs sm:text-sm leading-relaxed shadow-md ${
                    isBot
                      ? 'bg-[#141418] text-[#F8F7F4] border border-white/[0.08]'
                      : 'bg-gradient-to-r from-red-600 via-red-500 to-orange-500 text-white font-medium border border-orange-400/30 shadow-[0_8px_24px_rgba(101,163,13,0.28)]'
                  }`}
                >
                  {/* Domain Classification Badge */}
                  {msg.domain && (
                    <div
                      className={`text-[10px] font-bold px-2.5 py-0.5 rounded-lg inline-block mb-2 border ${
                        isBot
                          ? 'text-orange-300 bg-orange-500/15 border-orange-500/30'
                          : 'text-white bg-black/25 border-white/20'
                      }`}
                    >
                      {msg.domain}
                    </div>
                  )}

                  {/* Prompt Title Tag if available */}
                  {msg.promptTitle && (
                    <div className="text-[10px] font-bold text-amber-200 bg-black/30 px-2.5 py-0.5 rounded-lg inline-block mr-1 mb-2">
                      الأمر: {msg.promptTitle}
                    </div>
                  )}

                  {/* Rendered Markdown Content */}
                  <div className="space-y-1">
                    {renderMarkdownContent(msg.content)}
                  </div>

                  {/* Message Footer */}
                  <div
                    className={`mt-3 pt-2 border-t flex items-center justify-between text-[10px] ${
                      isBot ? 'border-white/[0.08] text-stone-400' : 'border-white/20 text-orange-100'
                    }`}
                  >
                    <span className="font-mono">{msg.timestamp}</span>
                    {isBot && (
                      <button
                        type="button"
                        onClick={() => handleCopyContent(msg.id, msg.content)}
                        className="flex items-center gap-1 hover:text-orange-300 transition cursor-pointer"
                        title="نسخ الإجابة"
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-3 h-3 text-orange-400" />
                            <span className="text-orange-400">تم النسخ</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>نسخ الرد</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {!isBot && (
                  <div className="w-8 h-8 rounded-xl bg-[#16161B] border border-orange-500/30 flex items-center justify-center text-orange-300 shrink-0 mt-1">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            );
          })}

          {/* Loading Indicator */}
          {isLoading && (
            <div className="flex gap-3 justify-start items-center">
              <div className="w-8 h-8 rounded-xl bg-orange-500/20 border border-orange-500/40 flex items-center justify-center text-orange-400 shrink-0">
                <Sparkles className="w-4 h-4 animate-spin" />
              </div>
              <div className="p-4 rounded-2xl bg-[#141418] border border-orange-500/30 text-xs text-orange-300 flex items-center gap-2">
                <span>كوتش فورمة FORMA يبحث ويحلل بياناتك لإعداد الإجابة الأنسب...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Quick Suggestion Bar */}
        <div className="px-4 py-2 bg-[#0B0B0E] border-t border-white/[0.08]">
          <div className="flex items-center justify-between mb-1 text-[11px] font-bold text-stone-400">
            <span className="flex items-center gap-1 text-orange-400">
              <Sparkles className="w-3.5 h-3.5 text-orange-400" />
              <span>اقتراحات أسئلة سريعة للكوتش (رد فوري بنقرة واحدة):</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {QUICK_SUGGESTIONS.map((sug, idx) => (
              <button
                key={idx}
                type="button"
                disabled={isLoading}
                onClick={() => handleRunPrompt(sug.prompt, sug.label, sug.cmdId)}
                className="shrink-0 flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-xl bg-[#16161B] hover:bg-[#221916] border border-white/10 hover:border-orange-500/50 text-stone-300 hover:text-[#F8F7F4] transition active:scale-95 disabled:opacity-50 cursor-pointer"
              >
                <span>{sug.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Input Bar */}
        <form onSubmit={handleSendMessage} className="p-3.5 bg-[#0B0B0E] border-t border-white/[0.08]">
          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="اسأل الكوتش عن أكلة مصرية بديلة، أو تمرين وجدول أسبوعي..."
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              disabled={isLoading}
              className="flex-1 bg-[#16161B] border border-white/10 focus:border-orange-500 rounded-2xl px-4 py-3 text-xs sm:text-sm text-[#F8F7F4] placeholder-stone-500 outline-none transition disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={isLoading || !inputMessage.trim()}
              aria-label="إرسال السؤال"
              className="p-3 rounded-2xl bg-gradient-to-r from-red-600 via-red-500 to-orange-500 hover:from-red-500 hover:via-orange-500 hover:to-amber-500 text-white font-black transition disabled:opacity-40 disabled:cursor-not-allowed shadow-[0_8px_24px_rgba(101,163,13,0.35)] border border-orange-400/30 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
          <div className="text-[10px] text-stone-500 mt-2 text-center">
            الكوتش يفرق تلقائياً بين استفسارات الدايت والتغذية وبين أسئلة الجيم وتكنيك التمارين.
          </div>
        </form>
      </div>
    </div>
  );
};
