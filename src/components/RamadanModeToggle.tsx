/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Opt-in «وضع الصيام — رمضان» toggle (prototype). Off by default; turning
 * it on retimes nutrition around suhoor/iftar and shifts training guidance
 * to fasting-friendly hours. FORMA identity colours only.
 */

import React from 'react';
import { MoonStar } from 'lucide-react';
import { useRamadanMode } from '../utils/ramadan-mode';

interface RamadanModeToggleProps {
  /** Compact single-row variant (used on the gym page). */
  compact?: boolean;
}

export const RamadanModeToggle: React.FC<RamadanModeToggleProps> = ({ compact = false }) => {
  const [enabled, setEnabled] = useRamadanMode();

  const switchButton = (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      aria-label="وضع الصيام — رمضان"
      onClick={() => setEnabled(!enabled)}
      className={`relative shrink-0 w-14 h-8 rounded-full border transition-all duration-300 cursor-pointer ${
        enabled
          ? 'bg-gradient-to-r from-red-600 to-[#A3E635] border-orange-400/60 shadow-[0_4px_18px_rgba(163,230,53,0.45)]'
          : 'bg-[#18181D] border-white/[0.12] hover:border-orange-500/40'
      }`}
    >
      <span
        className={`absolute top-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center transition-all duration-300 ${
          enabled
            ? 'inset-inline-start-auto start-1 bg-[#0A0A0B] text-[#D4FF3F]'
            : 'start-7 bg-[#2A2A30] text-stone-400'
        }`}
        style={enabled ? { insetInlineStart: '0.25rem' } : { insetInlineStart: '1.75rem' }}
      >
        <MoonStar className="w-3.5 h-3.5" />
      </span>
    </button>
  );

  if (compact) {
    return (
      <div
        className={`p-4 rounded-2xl border flex items-center justify-between gap-3 transition-colors ${
          enabled
            ? 'bg-gradient-to-l from-[#1A120B] via-[#111114] to-[#0B0B0E] border-[#A3E635]/45'
            : 'bg-[#111114] border-white/[0.08]'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
              enabled
                ? 'bg-[#A3E635]/15 border-[#A3E635]/40 text-[#D4FF3F]'
                : 'bg-[#18181D] border-white/[0.08] text-stone-400'
            }`}
          >
            <MoonStar className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-black text-[#F8F7F4]">وضع الصيام — رمضان</div>
            <div className="text-[11px] text-stone-400 leading-relaxed">
              {enabled
                ? 'مفعّل: التمرين حوالين الإفطار والتراويح، والأكل على السحور والإفطار.'
                : 'فعّله عشان التمرين والأكل يتظبطوا على مواعيد الصيام.'}
            </div>
          </div>
        </div>
        {switchButton}
      </div>
    );
  }

  return (
    <div
      className={`p-5 sm:p-6 rounded-3xl border relative overflow-hidden transition-colors ${
        enabled
          ? 'bg-gradient-to-br from-[#1A120B] via-[#111114] to-[#0B0B0E] border-[#A3E635]/45 shadow-[0_16px_44px_rgba(0,0,0,0.6)]'
          : 'bg-[#111114] border-white/[0.08]'
      }`}
    >
      {enabled && (
        <div className="absolute -top-20 -left-20 w-56 h-56 bg-[#A3E635]/10 rounded-full blur-3xl pointer-events-none" />
      )}
      <div className="relative z-10 flex items-start justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div
            className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${
              enabled
                ? 'bg-[#A3E635]/15 border-[#A3E635]/40 text-[#D4FF3F] shadow-[0_6px_20px_rgba(163,230,53,0.3)]'
                : 'bg-[#18181D] border-white/[0.08] text-stone-400'
            }`}
          >
            <MoonStar className="w-6 h-6" />
          </div>
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base sm:text-lg font-black text-[#F8F7F4]">وضع الصيام — رمضان 🌙</h3>
              <span
                className={`px-2 py-0.5 rounded-lg text-[10px] font-black border ${
                  enabled
                    ? 'bg-[#D4FF3F]/15 text-[#D4FF3F] border-[#D4FF3F]/40'
                    : 'bg-white/[0.04] text-stone-400 border-white/[0.1]'
                }`}
              >
                {enabled ? 'مفعّل' : 'مقفول'}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-stone-300 leading-relaxed max-w-2xl">
              {enabled
                ? 'وجباتك دلوقتي متظبطة على السحور والإفطار ووجبة بعد الإفطار، والترطيب بين الإفطار والسحور، والتمرين في مواعيد مناسبة للصيام.'
                : 'فعّل الوضع ده في رمضان عشان وجباتك تتظبط على السحور والإفطار، وتمرينك يتنقل لمواعيد مناسبة للصيام. وانت قافله، كل حاجة بتفضل زي ما هي بالظبط.'}
            </p>
            <p className="text-[11px] text-stone-500">
              بداية رمضان المتوقعة في مصر: 8 أو 9 فبراير 2027 (تاريخ متوقع وليس مؤكداً).
            </p>
          </div>
        </div>
        {switchButton}
      </div>
    </div>
  );
};
