/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  NotificationSettings,
  InAppAlert,
  loadNotificationSettings,
  saveNotificationSettings,
  loadNotificationHistory,
  saveNotificationHistory,
  playNotificationChime,
  showBrowserNotification,
  requestBrowserNotificationPermission,
} from '../utils/notifications';

interface NotificationContextType {
  settings: NotificationSettings;
  updateSettings: (newSettings: NotificationSettings) => void;
  activeToast: InAppAlert | null;
  dismissToast: () => void;
  history: InAppAlert[];
  clearHistory: () => void;
  markAllAsRead: () => void;
  unreadCount: number;
  triggerTestAlert: (type?: 'meal' | 'water' | 'workout' | 'test') => void;
  requestPermission: () => Promise<NotificationPermission>;
  browserPermission: NotificationPermission;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<NotificationSettings>(() => loadNotificationSettings());
  const [history, setHistory] = useState<InAppAlert[]>(() => loadNotificationHistory());
  const [activeToast, setActiveToast] = useState<InAppAlert | null>(null);
  const [browserPermission, setBrowserPermission] = useState<NotificationPermission>(() => {
    return typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'default';
  });

  // Track triggers today to prevent repeated alerts during the same minute: e.g. "2025-01-01:meal:lunch"
  const triggeredKeysRef = useRef<Set<string>>(new Set());

  // Save settings when changed
  const updateSettings = useCallback((newSettings: NotificationSettings) => {
    setSettings(newSettings);
    saveNotificationSettings(newSettings);
  }, []);

  const dispatchAlert = useCallback(
    (alert: Omit<InAppAlert, 'id' | 'timestamp' | 'read'>) => {
      const fullAlert: InAppAlert = {
        ...alert,
        id: 'alert_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
        timestamp: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
        read: false,
      };

      // Set active in-app toast
      setActiveToast(fullAlert);

      // Play audio chime if enabled
      if (settings.soundEnabled) {
        playNotificationChime(fullAlert.type);
      }

      // Show native browser notification
      showBrowserNotification(fullAlert.title, fullAlert.message);

      // Update history
      setHistory((prev) => {
        const next = [fullAlert, ...prev].slice(0, 30);
        saveNotificationHistory(next);
        return next;
      });
    },
    [settings.soundEnabled]
  );

  const dismissToast = useCallback(() => {
    setActiveToast(null);
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
    saveNotificationHistory([]);
  }, []);

  const markAllAsRead = useCallback(() => {
    setHistory((prev) => {
      const next = prev.map((item) => ({ ...item, read: true }));
      saveNotificationHistory(next);
      return next;
    });
  }, []);

  const unreadCount = history.filter((h) => !h.read).length;

  const requestPermission = useCallback(async () => {
    const perm = await requestBrowserNotificationPermission();
    setBrowserPermission(perm);
    return perm;
  }, []);

  const triggerTestAlert = useCallback(
    (type: 'meal' | 'water' | 'workout' | 'test' = 'test') => {
      let title = '🔔 اختبار نظام الإشعارات والتنبيهات';
      let message = 'نظام التنبيهات المحلي يعمل بكفاءة مع النغمة الصوتية والإشعارات!';
      let actionType: InAppAlert['actionType'] = undefined;

      if (type === 'meal') {
        title = '🥗 تذكير موعد وجبة الغداء الصحية';
        message = 'حان وقت وجبة الغداء المتوازنة (بروتين + كارب معقد + طبق سلطة خضراء).';
        actionType = 'view_diet';
      } else if (type === 'water') {
        title = '💧 تذكير شرب كوب ماء طازج';
        message = 'اشرب كوب ماء (250 مل) الآن لتنشيط الحرق وحماية الكليتين ومفاصلك!';
        actionType = 'drink_water';
      } else if (type === 'workout') {
        title = '🏋️ حان موعد تمرينك اليومي!';
        message = 'ارتدِ حذاء التمرين واستعد لجلسة القوة وتحدي الأوزان اليومي.';
        actionType = 'view_gym';
      }

      dispatchAlert({
        type,
        title,
        message,
        actionType,
      });
    },
    [dispatchAlert]
  );

  // Background Schedule Monitor running every 20 seconds
  useEffect(() => {
    if (!settings.enabled) return;

    const interval = setInterval(() => {
      const now = new Date();
      const hours = String(now.getHours()).padStart(2, '0');
      const minutes = String(now.getMinutes()).padStart(2, '0');
      const currentTimeStr = `${hours}:${minutes}`;
      const dateKey = now.toISOString().split('T')[0];

      // 1. Meal Check
      if (settings.mealsEnabled) {
        const mealSchedule = [
          { time: settings.breakfastTime, key: 'breakfast', title: '🍳 موعد وجبة الإفطار', message: 'ابدأ يومك بوجبة إفطار غنية بالبروتين (بيض/فول مع خبز بلدي).' },
          { time: settings.lunchTime, key: 'lunch', title: '🥗 موعد وجبة الغداء', message: 'حان وقت الغداء الصحي المتكامل لتغذية العضلات وتجديد الطاقة.' },
          { time: settings.snackTime, key: 'snack', title: '🍎 موعد السناك الخفيف', message: 'تناول حصة بروتين خفيفة أو ثمرة فاكهة قبل موعد تمرينك.' },
          { time: settings.dinnerTime, key: 'dinner', title: '🥣 موعد وجبة العشاء', message: 'وجبة عشاء خفيفة (زبادي/جبن قريش) لتعزيز الاستشفاء العضلي الليلي.' },
        ];

        for (const meal of mealSchedule) {
          if (meal.time === currentTimeStr) {
            const triggerKey = `${dateKey}_meal_${meal.key}_${meal.time}`;
            if (!triggeredKeysRef.current.has(triggerKey)) {
              triggeredKeysRef.current.add(triggerKey);
              dispatchAlert({
                type: 'meal',
                title: meal.title,
                message: meal.message,
                actionType: 'view_diet',
              });
            }
          }
        }
      }

      // 2. Workout Check
      if (settings.workoutEnabled && settings.workoutTime === currentTimeStr) {
        const triggerKey = `${dateKey}_workout_${settings.workoutTime}`;
        if (!triggeredKeysRef.current.has(triggerKey)) {
          triggeredKeysRef.current.add(triggerKey);
          dispatchAlert({
            type: 'workout',
            title: '🏋️ موعد تمرينك الرياضي اليوم',
            message: 'حان موعد التمرين! جهّز زجاجة المياه وافتح صفحة الجيم لمتابعة مجموعاتك.',
            actionType: 'view_gym',
          });
        }
      }

      // 3. Water Reminder Check (Interval based between start and end time)
      if (settings.waterEnabled) {
        if (currentTimeStr >= settings.waterStartTime && currentTimeStr <= settings.waterEndTime) {
          const totalMinutes = now.getHours() * 60 + now.getMinutes();
          const [startH, startM] = settings.waterStartTime.split(':').map(Number);
          const startTotalMinutes = startH * 60 + startM;
          const diffMinutes = totalMinutes - startTotalMinutes;

          if (diffMinutes >= 0 && diffMinutes % settings.waterIntervalMinutes === 0) {
            const triggerKey = `${dateKey}_water_${currentTimeStr}`;
            if (!triggeredKeysRef.current.has(triggerKey)) {
              triggeredKeysRef.current.add(triggerKey);
              dispatchAlert({
                type: 'water',
                title: '💧 تذكير شرب الماء الدوري',
                message: 'مرت فترة منذ آخر كوب ماء! اشرب 250 مل الآن للحفاظ على نشاطك وترطيب جسمك.',
                actionType: 'drink_water',
              });
            }
          }
        }
      }
    }, 20000); // Check every 20 seconds

    return () => clearInterval(interval);
  }, [settings, dispatchAlert]);

  return (
    <NotificationContext.Provider
      value={{
        settings,
        updateSettings,
        activeToast,
        dismissToast,
        history,
        clearHistory,
        markAllAsRead,
        unreadCount,
        triggerTestAlert,
        requestPermission,
        browserPermission,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
}
