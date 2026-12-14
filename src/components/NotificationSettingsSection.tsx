/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Bell,
  Volume2,
  VolumeX,
  Clock,
  Droplets,
  Utensils,
  Dumbbell,
  Sparkles,
  Check,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { useNotifications } from '../context/NotificationContext';
import { NotificationSettings } from '../utils/notifications';

interface NotificationSettingsSectionProps {
  // If the parent wants to manage local state before form submit
  settings: NotificationSettings;
  onChange: (updated: NotificationSettings) => void;
}

export const NotificationSettingsSection: React.FC<NotificationSettingsSectionProps> = ({
  settings,
  onChange,
}) => {
  const { triggerTestAlert, requestPermission, browserPermission } = useNotifications();

  const handleToggle = (field: keyof NotificationSettings) => {
    onChange({
      ...settings,
      [field]: !settings[field],
    });
  };

  const handleChangeTime = (field: keyof NotificationSettings, value: string) => {
    onChange({
      ...settings,
      [field]: value,
    });
  };

  return (
    <div className="rounded-2xl p-4 sm:p-5 bg-[#0B0B0E] border border-orange-500/25 shadow-lg space-y-4">
      {/* Section Header */}
      <div className="flex items-center justify-between gap-2 flex-wrap border-b border-white/[0.08] pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-red-600/20 to-orange-500/20 border border-orange-500/35 flex items-center justify-center text-orange-400">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-[#F8F7F4] flex items-center gap-2 flex-wrap">
              <span>نظام التنبيهات والإشعارات المحلية</span>
              <span className="text-[10px] px-2 py-0.5 rounded-lg bg-orange-500/15 text-orange-300 border border-orange-500/30 font-mono">
                وجبات · مياه · تمرين
              </span>
            </h4>
            <p className="text-[11px] text-stone-400">
              تذكيرات صوتية وبصرية دقيقة لالتزامك بمواعيد وجباتك وشرب الماء وجدول تمرينك
            </p>
          </div>
        </div>

        {/* Global Master Switch */}
        <label className="relative inline-flex items-center cursor-pointer">
          <input
            type="checkbox"
            checked={settings.enabled}
            onChange={() => handleToggle('enabled')}
            className="sr-only peer"
          />
          <div className="w-11 h-6 bg-[#1A1A20] border border-white/10 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-gradient-to-r peer-checked:from-red-600 peer-checked:to-orange-500"></div>
          <span className="mr-2 text-xs font-bold text-stone-300">
            {settings.enabled ? 'مفعل' : 'معطل'}
          </span>
        </label>
      </div>

      {settings.enabled && (
        <div className="space-y-4 animate-fadeIn">
          {/* General Audio & Browser Permissions Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#111114] p-3 rounded-xl border border-white/[0.08]">
            {/* Audio Toggle */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-stone-300 font-semibold">
                {settings.soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-orange-400" />
                ) : (
                  <VolumeX className="w-4 h-4 text-stone-500" />
                )}
                <span>نغمة التنبيه الصوتية</span>
              </div>
              <button
                type="button"
                onClick={() => handleToggle('soundEnabled')}
                className={`px-3 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                  settings.soundEnabled
                    ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white border-orange-400/40'
                    : 'bg-[#16161B] text-stone-400 border-white/10 hover:text-[#F8F7F4]'
                }`}
              >
                {settings.soundEnabled ? 'صوت مفعل 🔔' : 'صامت 🔕'}
              </button>
            </div>

            {/* Native Browser Notification Request */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-stone-300 font-semibold">
                <Smartphone className="w-4 h-4 text-red-400" />
                <span>إشعارات المتصفح المنبثقة</span>
              </div>
              {browserPermission === 'granted' ? (
                <span className="text-[10px] text-orange-300 font-bold flex items-center gap-1 bg-orange-500/15 px-2 py-1 rounded-lg border border-orange-500/30">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>مسموح بها</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={requestPermission}
                  className="px-2.5 py-1 rounded-lg bg-[#16161B] hover:bg-[#221916] text-orange-300 border border-orange-500/35 hover:border-orange-400/60 text-xs font-bold transition cursor-pointer"
                >
                  طلب الإذن
                </button>
              )}
            </div>
          </div>

          {/* 1. Meal Reminders Settings */}
          <div className="p-3.5 rounded-xl bg-[#111114] border border-orange-500/20 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-orange-400">
                <Utensils className="w-4 h-4" />
                <span>مواعيد وجبات الدايت (4 وجبات يومية)</span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.mealsEnabled}
                  onChange={() => handleToggle('mealsEnabled')}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-[#1A1A20] border border-white/10 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-gradient-to-r peer-checked:from-red-600 peer-checked:to-orange-500"></div>
              </label>
            </div>

            {settings.mealsEnabled && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 animate-fadeIn">
                <div className="space-y-1">
                  <label className="text-[11px] text-stone-400 block">الإفطار 🍳</label>
                  <input
                    type="time"
                    value={settings.breakfastTime}
                    onChange={(e) => handleChangeTime('breakfastTime', e.target.value)}
                    className="w-full bg-[#0B0B0E] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-[#F8F7F4] font-mono focus:border-orange-500 focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] text-stone-400 block">الغداء 🥗</label>
                  <input
                    type="time"
                    value={settings.lunchTime}
                    onChange={(e) => handleChangeTime('lunchTime', e.target.value)}
                    className="w-full bg-[#0B0B0E] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-[#F8F7F4] font-mono focus:border-orange-500 focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] text-stone-400 block">سناك قبل التمرين 🍎</label>
                  <input
                    type="time"
                    value={settings.snackTime}
                    onChange={(e) => handleChangeTime('snackTime', e.target.value)}
                    className="w-full bg-[#0B0B0E] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-[#F8F7F4] font-mono focus:border-orange-500 focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] text-stone-400 block">العشاء 🥣</label>
                  <input
                    type="time"
                    value={settings.dinnerTime}
                    onChange={(e) => handleChangeTime('dinnerTime', e.target.value)}
                    className="w-full bg-[#0B0B0E] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-[#F8F7F4] font-mono focus:border-orange-500 focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 2. Water Drinking Reminders */}
          <div className="p-3.5 rounded-xl bg-[#111114] border border-red-500/20 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-red-400">
                <Droplets className="w-4 h-4 fill-red-400/20" />
                <span>تذكير شرب المياه الدوري</span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.waterEnabled}
                  onChange={() => handleToggle('waterEnabled')}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-[#1A1A20] border border-white/10 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-gradient-to-r peer-checked:from-red-600 peer-checked:to-orange-500"></div>
              </label>
            </div>

            {settings.waterEnabled && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 animate-fadeIn">
                <div className="space-y-1">
                  <label className="text-[11px] text-stone-400 block">تكرار التذكير</label>
                  <select
                    value={settings.waterIntervalMinutes}
                    onChange={(e) =>
                      onChange({ ...settings, waterIntervalMinutes: Number(e.target.value) })
                    }
                    className="w-full bg-[#0B0B0E] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-[#F8F7F4] focus:border-orange-500 focus:outline-none"
                  >
                    <option value={45}>كل 45 دقيقة</option>
                    <option value={60}>كل ساعة (60 دقيقة)</option>
                    <option value={90}>كل ساعة ونصف (90 دقيقة)</option>
                    <option value={120}>كل ساعتين (120 دقيقة)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] text-stone-400 block">من الساعة (صباحاً)</label>
                  <input
                    type="time"
                    value={settings.waterStartTime}
                    onChange={(e) => handleChangeTime('waterStartTime', e.target.value)}
                    className="w-full bg-[#0B0B0E] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-[#F8F7F4] font-mono focus:border-orange-500 focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] text-stone-400 block">إلى الساعة (مساءً)</label>
                  <input
                    type="time"
                    value={settings.waterEndTime}
                    onChange={(e) => handleChangeTime('waterEndTime', e.target.value)}
                    className="w-full bg-[#0B0B0E] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-[#F8F7F4] font-mono focus:border-orange-500 focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 3. Workout Reminder Settings */}
          <div className="p-3.5 rounded-xl bg-[#111114] border border-amber-500/20 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-400">
                <Dumbbell className="w-4 h-4" />
                <span>تذكير موعد التمرين الرياضي</span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.workoutEnabled}
                  onChange={() => handleToggle('workoutEnabled')}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-[#1A1A20] border border-white/10 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-gradient-to-r peer-checked:from-red-600 peer-checked:to-orange-500"></div>
              </label>
            </div>

            {settings.workoutEnabled && (
              <div className="flex items-center gap-3 pt-1 animate-fadeIn">
                <div className="space-y-1 flex-1">
                  <label className="text-[11px] text-stone-400 block">توقيت بدء التمرين اليومي:</label>
                  <input
                    type="time"
                    value={settings.workoutTime}
                    onChange={(e) => handleChangeTime('workoutTime', e.target.value)}
                    className="w-full sm:w-48 bg-[#0B0B0E] border border-white/10 rounded-lg px-3 py-1.5 text-xs text-[#F8F7F4] font-mono focus:border-orange-500 focus:outline-none"
                  />
                </div>
                <div className="text-[11px] text-stone-400 flex-1 pt-4">
                  سيتم تنبيهك قبل موعد التمرين للاستعداد وتناول وجبة الطاقة مسبقاً.
                </div>
              </div>
            )}
          </div>

          {/* Test Buttons Row */}
          <div className="pt-2 border-t border-white/[0.08]">
            <div className="text-[11px] text-stone-400 font-semibold mb-2 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-orange-400" />
              <span>اختبار التنبيه والنغمة فورياً:</span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => triggerTestAlert('water')}
                className="px-3 py-1.5 rounded-xl bg-[#16161B] hover:bg-[#221916] border border-red-500/35 hover:border-red-400/60 text-red-300 text-xs font-bold transition flex items-center gap-1 cursor-pointer"
              >
                <Droplets className="w-3.5 h-3.5" />
                <span>تجربة تنبيه الماء</span>
              </button>

              <button
                type="button"
                onClick={() => triggerTestAlert('meal')}
                className="px-3 py-1.5 rounded-xl bg-[#16161B] hover:bg-[#221916] border border-orange-500/35 hover:border-orange-400/60 text-orange-300 text-xs font-bold transition flex items-center gap-1 cursor-pointer"
              >
                <Utensils className="w-3.5 h-3.5" />
                <span>تجربة تنبيه الوجبة</span>
              </button>

              <button
                type="button"
                onClick={() => triggerTestAlert('workout')}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-red-600 to-orange-500 hover:from-red-500 hover:to-amber-500 border border-orange-400/30 text-white text-xs font-bold transition flex items-center gap-1 cursor-pointer shadow-[0_6px_18px_rgba(101,163,13,0.3)]"
              >
                <Dumbbell className="w-3.5 h-3.5" />
                <span>تجربة تنبيه التمرين</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
