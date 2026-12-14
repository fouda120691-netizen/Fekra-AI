/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { Bell, X, Droplets, Utensils, Dumbbell, Sparkles, Check } from 'lucide-react';
import { useNotifications } from '../context/NotificationContext';

interface NotificationToastProps {
  onNavigateTab?: (tab: 'nutrition' | 'gym') => void;
}

export const NotificationToast: React.FC<NotificationToastProps> = ({ onNavigateTab }) => {
  const { activeToast, dismissToast } = useNotifications();

  useEffect(() => {
    if (!activeToast) return;
    const timer = setTimeout(() => {
      dismissToast();
    }, 9000);
    return () => clearTimeout(timer);
  }, [activeToast, dismissToast]);

  if (!activeToast) return null;

  const getIcon = () => {
    switch (activeToast.type) {
      case 'water':
        return <Droplets className="w-5 h-5 text-red-400 fill-red-400/20" />;
      case 'meal':
        return <Utensils className="w-5 h-5 text-orange-400" />;
      case 'workout':
        return <Dumbbell className="w-5 h-5 text-amber-400" />;
      default:
        return <Bell className="w-5 h-5 text-orange-400" />;
    }
  };

  const getBorderAndBg = () => {
    switch (activeToast.type) {
      case 'water':
        return 'border-red-500/45 from-[#111114] via-[#1B1112] to-[#111114] shadow-[0_12px_36px_rgba(101,163,13,0.28)]';
      case 'meal':
        return 'border-orange-500/45 from-[#111114] via-[#1B1510] to-[#111114] shadow-[0_12px_36px_rgba(132,204,22,0.28)]';
      case 'workout':
        return 'border-amber-500/45 from-[#111114] via-[#1A140F] to-[#111114] shadow-[0_12px_36px_rgba(190,242,100,0.25)]';
      default:
        return 'border-orange-500/40 from-[#111114] via-[#181214] to-[#111114] shadow-[0_12px_36px_rgba(101,163,13,0.25)]';
    }
  };

  const handleAction = () => {
    if (activeToast.actionType === 'view_diet' && onNavigateTab) {
      onNavigateTab('nutrition');
    } else if (activeToast.actionType === 'view_gym' && onNavigateTab) {
      onNavigateTab('gym');
    } else if (activeToast.actionType === 'drink_water' && onNavigateTab) {
      onNavigateTab('nutrition');
    }
    dismissToast();
  };

  return (
    <div className="fixed top-4 left-1/2 transform -translate-x-1/2 z-50 w-11/12 max-w-md animate-bounce-short">
      <div
        className={`p-4 rounded-2xl bg-gradient-to-r ${getBorderAndBg()} border backdrop-blur-xl flex items-start gap-3.5`}
      >
        <div className="p-2.5 rounded-xl bg-[#0B0B0E] border border-white/10 shrink-0 mt-0.5">
          {getIcon()}
        </div>

        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs sm:text-sm font-black text-[#F8F7F4] truncate">{activeToast.title}</h4>
            <span className="text-[10px] text-stone-400 font-mono shrink-0">{activeToast.timestamp}</span>
          </div>
          <p className="text-xs text-stone-300 leading-relaxed">{activeToast.message}</p>

          {/* Action Button */}
          <div className="pt-1.5 flex items-center gap-2">
            {activeToast.actionType && (
              <button
                type="button"
                onClick={handleAction}
                className="px-3 py-1 rounded-lg bg-gradient-to-r from-red-600 to-orange-500 hover:from-red-500 hover:to-amber-500 text-white font-bold text-[11px] border border-orange-400/30 transition flex items-center gap-1 cursor-pointer"
              >
                <Check className="w-3 h-3 text-white" />
                <span>
                  {activeToast.actionType === 'drink_water'
                    ? 'فتح سجل المياه 💧'
                    : activeToast.actionType === 'view_diet'
                    ? 'عرض وجبات الدايت 🥗'
                    : 'عرض تمارين الجيم 🏋️'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={dismissToast}
              className="text-[11px] text-stone-400 hover:text-[#F8F7F4] px-2 py-1 transition cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={dismissToast}
          aria-label="إغلاق التنبيه"
          className="text-stone-400 hover:text-[#F8F7F4] p-1 rounded-lg hover:bg-[#1C1C22] transition shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
