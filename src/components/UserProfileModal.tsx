/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { X, Check, Activity, Target, MapPin, Calendar, DollarSign, Scale, Ruler, Moon, Bell, User, Trash2, ShieldAlert } from 'lucide-react';
import { UserStats, Goal, ActivityLevel, Gender } from '../utils/fitness-calculator';
import { BMICalculatorCard } from './BMICalculatorCard';
import { SleepTracker } from './SleepTracker';
import { NotificationSettingsSection } from './NotificationSettingsSection';
import { useNotifications } from '../context/NotificationContext';
import { useAuth } from '../context/AuthContext';
import { ADMIN_EMAIL } from '../utils/subscription';

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  userStats: UserStats;
  onSave: (newStats: UserStats & { workoutDays: number; location: string; budgetEGP: number }) => void;
  currentExtra: { workoutDays: number; location: string; budgetEGP: number };
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  isOpen,
  onClose,
  userStats,
  onSave,
  currentExtra,
}) => {
  const [age, setAge] = useState(userStats.age);
  const [weight, setWeight] = useState(userStats.weightKg);
  const [height, setHeight] = useState(userStats.heightCm);
  const [gender, setGender] = useState<Gender>(userStats.gender);
  const [goal, setGoal] = useState<Goal>(userStats.goal);
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(userStats.activityLevel);
  const [workoutDays, setWorkoutDays] = useState(currentExtra.workoutDays || 4);
  const [location, setLocation] = useState(currentExtra.location || 'الجيم');
  const [budgetEGP, setBudgetEGP] = useState(currentExtra.budgetEGP || 500);

  // Local notification settings state
  const { settings: globalNotificationSettings, updateSettings } = useNotifications();
  const [localNotificationSettings, setLocalNotificationSettings] = useState(globalNotificationSettings);

  // Tab navigation state: Profile vs Sleep vs Notifications
  const [activeProfileTab, setActiveProfileTab] = useState<'profile' | 'sleep' | 'notifications'>('profile');
  const [justSaved, setJustSaved] = useState(false);

  const { user, deleteAccount } = useAuth();
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  const isOwnerAccount = (user?.email || '').trim().toLowerCase() === ADMIN_EMAIL;
  const needsPasswordForDeletion = Boolean(
    user?.providerData.some((provider) => provider.providerId === 'password')
  );
  const canConfirmDeletion =
    deleteConfirmation.trim() === 'حذف' &&
    (!needsPasswordForDeletion || deletePassword.length > 0) &&
    !isDeletingAccount;

  // CRITICAL: Synchronize all local input states whenever modal opens or parent stats change
  React.useEffect(() => {
    if (isOpen) {
      setAge(userStats.age);
      setWeight(userStats.weightKg);
      setHeight(userStats.heightCm);
      setGender(userStats.gender);
      setGoal(userStats.goal);
      setActivityLevel(userStats.activityLevel);
      setWorkoutDays(currentExtra.workoutDays || 4);
      setLocation(currentExtra.location || 'الجيم');
      setBudgetEGP(currentExtra.budgetEGP || 500);
      setLocalNotificationSettings(globalNotificationSettings);
      setJustSaved(false);
      setIsDeleteDialogOpen(false);
      setDeleteConfirmation('');
      setDeletePassword('');
      setDeleteError(null);
      setIsDeletingAccount(false);
    }
  }, [isOpen, userStats, currentExtra, globalNotificationSettings]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(localNotificationSettings);
    onSave({
      age: Number(age) || 25,
      weightKg: Number(weight) || 75,
      heightCm: Number(height) || 175,
      gender,
      goal,
      activityLevel,
      workoutDays: Number(workoutDays) || 3,
      location,
      budgetEGP: Number(budgetEGP) || 500,
    });
    setJustSaved(true);
    setTimeout(() => {
      onClose();
    }, 400);
  };

  const closeDeleteDialog = () => {
    if (isDeletingAccount) return;
    setIsDeleteDialogOpen(false);
    setDeleteConfirmation('');
    setDeletePassword('');
    setDeleteError(null);
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canConfirmDeletion) return;

    setIsDeletingAccount(true);
    setDeleteError(null);
    const result = await deleteAccount(needsPasswordForDeletion ? deletePassword : undefined);

    if (result.success) {
      setDeletePassword('');
      setDeleteConfirmation('');
      setIsDeleteDialogOpen(false);
      onClose();
      return;
    }

    setDeleteError(result.error || 'حدث خطأ أثناء حذف الحساب. حاول مرة أخرى.');
    setIsDeletingAccount(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fadeIn">
      <div className="relative w-full max-w-2xl sm:max-w-3xl bg-[#111114] border border-orange-500/30 rounded-3xl shadow-[0_25px_70px_rgba(0,0,0,0.95)] overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#0B0B0E] border-b border-white/[0.08]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-red-600 to-orange-500 flex items-center justify-center text-white shadow-[0_0_16px_rgba(163,230,53,0.3)]">
              <Target className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#F8F7F4]">الملف الشخصي وإعدادات فورمة FORMA</h2>
              <p className="text-xs text-stone-400">بياناتك الصحية، مؤشر BMI، تتبع ساعات النوم، والتنبيهات</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="إغلاق الملف الشخصي"
            className="w-8 h-8 rounded-full bg-[#18181D] hover:bg-red-600/25 text-stone-400 hover:text-red-300 flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs Bar */}
        <div className="flex items-center gap-1.5 px-6 pt-3 bg-[#111114] border-b border-white/[0.08] overflow-x-auto pb-2.5 no-scrollbar">
          <button
            type="button"
            onClick={() => setActiveProfileTab('profile')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap border cursor-pointer ${
              activeProfileTab === 'profile'
                ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white border-orange-400/40 shadow-sm'
                : 'text-stone-400 hover:text-white bg-[#0B0B0E] border-white/[0.08]'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>بيانات الجسم ومؤشر BMI</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveProfileTab('sleep')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap border cursor-pointer ${
              activeProfileTab === 'sleep'
                ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white border-orange-400/40 shadow-sm'
                : 'text-stone-400 hover:text-white bg-[#0B0B0E] border-white/[0.08]'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            <span>تتبع ساعات النوم والاستشفاء 🌙</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveProfileTab('notifications')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap border cursor-pointer ${
              activeProfileTab === 'notifications'
                ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white border-orange-400/40 shadow-sm'
                : 'text-stone-400 hover:text-white bg-[#0B0B0E] border-white/[0.08]'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>مواعيد التنبيهات ⏰</span>
          </button>
        </div>

        {/* TAB 1: Profile & BMI */}
        {activeProfileTab === 'profile' && (
          <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto animate-fadeIn">
            {/* Gender & Age */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1.5">الجنس</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setGender('male')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition border cursor-pointer ${
                      gender === 'male'
                        ? 'bg-orange-500/20 text-orange-300 border-orange-500/55'
                        : 'bg-[#0B0B0E] text-stone-400 border-white/10 hover:text-white'
                    }`}
                  >
                    ذكر 👨
                  </button>
                  <button
                    type="button"
                    onClick={() => setGender('female')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition border cursor-pointer ${
                      gender === 'female'
                        ? 'bg-orange-500/20 text-orange-300 border-orange-500/55'
                        : 'bg-[#0B0B0E] text-stone-400 border-white/10 hover:text-white'
                    }`}
                  >
                    أنثى 👩
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1.5">السن (بالسنوات)</label>
                <input
                  type="number"
                  min="14"
                  max="90"
                  value={age}
                  onChange={(e) => setAge(Number(e.target.value))}
                  className="w-full bg-[#0B0B0E] border border-white/10 focus:border-orange-500 rounded-xl px-3 py-2 text-[#F8F7F4] text-sm outline-none transition font-mono"
                  required
                />
              </div>
            </div>

            {/* Weight & Height */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1.5 flex items-center gap-1.5">
                  <Scale className="w-3.5 h-3.5 text-orange-400" />
                  <span>الوزن الحالي (كجم)</span>
                </label>
                <input
                  type="number"
                  min="35"
                  max="250"
                  value={weight}
                  onChange={(e) => setWeight(Number(e.target.value))}
                  className="w-full bg-[#0B0B0E] border border-white/10 focus:border-orange-500 rounded-xl px-3 py-2 text-[#F8F7F4] text-sm outline-none transition font-mono"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1.5 flex items-center gap-1.5">
                  <Ruler className="w-3.5 h-3.5 text-red-400" />
                  <span>الطول (سم)</span>
                </label>
                <input
                  type="number"
                  min="120"
                  max="230"
                  value={height}
                  onChange={(e) => setHeight(Number(e.target.value))}
                  className="w-full bg-[#0B0B0E] border border-white/10 focus:border-orange-500 rounded-xl px-3 py-2 text-[#F8F7F4] text-sm outline-none transition font-mono"
                  required
                />
              </div>
            </div>

            {/* Automatic BMI & Body Mass Index Gauge Component */}
            <BMICalculatorCard weightKg={Number(weight) || 0} heightCm={Number(height) || 0} />

            {/* Goal Selector */}
            <div>
              <label className="block text-xs font-semibold text-stone-300 mb-1.5">هدفك الرياضي الأساسي</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'fat_loss', label: 'تخسيس وحرق دهون 🔥' },
                  { id: 'muscle_gain', label: 'تضخيم وبناء عضل 💪' },
                  { id: 'recomp', label: 'إعادة تشكيل الجسم ⚡' },
                  { id: 'fitness', label: 'لياقة وصحة عامة 🏃' },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setGoal(item.id as Goal)}
                    className={`p-2.5 rounded-xl text-xs font-bold text-center border transition cursor-pointer ${
                      goal === item.id
                        ? 'bg-gradient-to-r from-red-600/25 to-orange-500/20 text-orange-200 border-orange-500 shadow-sm'
                        : 'bg-[#0B0B0E] text-stone-400 border-white/10 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Activity Level */}
            <div>
              <label className="block text-xs font-semibold text-stone-300 mb-1.5 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-orange-400" />
                <span>مستوى نشاطك اليومي</span>
              </label>
              <select
                value={activityLevel}
                onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
                className="w-full bg-[#0B0B0E] border border-white/10 focus:border-orange-500 rounded-xl px-3 py-2.5 text-[#F8F7F4] text-sm outline-none transition"
              >
                <option value="sedentary">قليل الحركة (عمل مكتبي، لا تمرين)</option>
                <option value="light">نشاط خفيف (تمرين 1-3 أيام أسبوعياً أو مشي)</option>
                <option value="moderate">نشاط متوسط (تمرين منتظم 3-5 أيام أسبوعياً)</option>
                <option value="active">نشيط جداً (تمرين شاق 6-7 أيام أسبوعياً)</option>
              </select>
            </div>

            {/* Workout Days & Location & Budget */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1.5 flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-orange-400" />
                  <span>أيام التمرين أسبوعياً</span>
                </label>
                <select
                  value={workoutDays}
                  onChange={(e) => setWorkoutDays(Number(e.target.value))}
                  className="w-full bg-[#0B0B0E] border border-white/10 focus:border-orange-500 rounded-xl px-2.5 py-2 text-[#F8F7F4] text-xs outline-none"
                >
                  <option value={2}>يومان (بداية هادئة)</option>
                  <option value={3}>3 أيام (الأمثل للمبتدئ)</option>
                  <option value={4}>4 أيام (توزيع ممتاز)</option>
                  <option value={5}>5 أيام (مستوى متقدم)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1.5 flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-red-400" />
                  <span>مكان التمرين</span>
                </label>
                <select
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full bg-[#0B0B0E] border border-white/10 focus:border-orange-500 rounded-xl px-2.5 py-2 text-[#F8F7F4] text-xs outline-none"
                >
                  <option value="الجيم">في الجيم (أجهزة وأوزان)</option>
                  <option value="البيت">في البيت (بوزن الجسم)</option>
                  <option value="دمبلز في البيت">في البيت (مع دمبلز)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1.5 flex items-center gap-1">
                  <DollarSign className="w-3 h-3 text-amber-400" />
                  <span>الميزانية أسبوعياً (ج.م)</span>
                </label>
                <input
                  type="number"
                  min="200"
                  max="3000"
                  step="50"
                  value={budgetEGP}
                  onChange={(e) => setBudgetEGP(Number(e.target.value))}
                  className="w-full bg-[#0B0B0E] border border-white/10 focus:border-orange-500 rounded-xl px-2.5 py-2 text-[#F8F7F4] text-xs outline-none font-mono"
                />
              </div>
            </div>

            {/* Submit Button */}
            <div className="pt-2">
              <button
                type="submit"
                className={`w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl font-black text-sm shadow-[0_8px_24px_rgba(101,163,13,0.35)] border border-orange-400/30 transition transform active:scale-98 cursor-pointer ${
                  justSaved
                    ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white scale-[1.01]'
                    : 'bg-gradient-to-r from-red-600 via-red-500 to-orange-500 hover:from-red-500 hover:via-orange-500 hover:to-amber-500 text-white'
                }`}
              >
                <Check className="w-4 h-4 stroke-[3]" />
                <span>{justSaved ? 'تم حفظ وتحديث كافة البيانات في التطبيق!' : 'حفظ البيانات وتحديث الخطط فورياً'}</span>
              </button>
            </div>

            {/* Account deletion is only available for a real Firebase user;
                offline preview modes intentionally do not show it. */}
            {user && (
              <section className="rounded-2xl border border-red-500/35 bg-red-950/15 p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-red-600/15 border border-red-500/35 flex items-center justify-center shrink-0">
                    <ShieldAlert className="w-4 h-4 text-red-300" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-red-200">منطقة الخطر</h3>
                    <p className="text-xs leading-relaxed text-stone-400">
                      حذف الحساب نهائي ويشمل بياناتك الصحية وسجلاتك ومحادثاتك المرتبطة بالحساب.
                    </p>
                    {isOwnerAccount && (
                      <p className="mt-1 text-xs font-bold text-amber-300">
                        حساب المالك محمي ولا يمكن حذفه من داخل التطبيق.
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isOwnerAccount}
                  onClick={() => {
                    setDeleteError(null);
                    setIsDeleteDialogOpen(true);
                  }}
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-red-500/60 text-red-200 font-black text-sm transition enabled:hover:bg-red-600/20 enabled:cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>حذف الحساب</span>
                </button>
              </section>
            )}
          </form>
        )}

        {/* TAB 2: Sleep Tracking & Recovery Correlation Chart */}
        {activeProfileTab === 'sleep' && (
          <div className="p-6 max-h-[80vh] overflow-y-auto animate-fadeIn">
            <SleepTracker userStats={userStats} />
          </div>
        )}

        {/* TAB 3: Notifications Settings */}
        {activeProfileTab === 'notifications' && (
          <div className="p-6 space-y-4 max-h-[80vh] overflow-y-auto animate-fadeIn">
            <NotificationSettingsSection
              settings={localNotificationSettings}
              onChange={setLocalNotificationSettings}
            />
            <div className="pt-2">
              <button
                type="button"
                onClick={handleSubmit}
                className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-gradient-to-r from-red-600 via-red-500 to-orange-500 hover:from-red-500 hover:via-orange-500 hover:to-amber-500 text-white font-black text-sm shadow-[0_8px_24px_rgba(101,163,13,0.35)] border border-orange-400/30 transition transform active:scale-98 cursor-pointer"
              >
                <Check className="w-4 h-4 stroke-[3]" />
                <span>حفظ وضبط مواعيد التنبيهات</span>
              </button>
            </div>
          </div>
        )}

        {isDeleteDialogOpen && user && !isOwnerAccount && (
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/85 backdrop-blur-sm p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-account-title"
          >
            <form
              onSubmit={handleDeleteAccount}
              className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl border border-red-500/45 bg-[#111114] p-5 sm:p-6 shadow-[0_25px_70px_rgba(0,0,0,0.95)] space-y-4"
            >
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-2xl bg-red-600/20 border border-red-500/45 flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5 text-red-300" />
                </div>
                <div>
                  <h3 id="delete-account-title" className="text-base font-black text-[#F8F7F4]">
                    تأكيد حذف الحساب نهائياً
                  </h3>
                  <p className="mt-1 text-xs sm:text-sm leading-relaxed text-stone-400">
                    سيتم حذف حساب الدخول وبيانات ملفك وسجلات الماء والنوم والتمرين ومحادثات المدرب المرتبطة به.
                    لا يمكن التراجع عن هذا الإجراء أو استرجاع البيانات بعد الحذف.
                  </p>
                </div>
              </div>

              <div>
                <label htmlFor="delete-account-confirmation" className="block text-xs font-bold text-stone-300 mb-1.5">
                  اكتب كلمة «حذف» للتأكيد
                </label>
                <input
                  id="delete-account-confirmation"
                  type="text"
                  value={deleteConfirmation}
                  onChange={(e) => setDeleteConfirmation(e.target.value)}
                  autoComplete="off"
                  className="w-full bg-[#0B0B0E] border border-white/10 focus:border-red-500 rounded-xl px-3 py-2.5 text-[#F8F7F4] text-sm outline-none transition"
                  placeholder="حذف"
                />
              </div>

              {needsPasswordForDeletion ? (
                <div>
                  <label htmlFor="delete-account-password" className="block text-xs font-bold text-stone-300 mb-1.5">
                    كلمة المرور الحالية
                  </label>
                  <input
                    id="delete-account-password"
                    type="password"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    autoComplete="current-password"
                    className="w-full bg-[#0B0B0E] border border-white/10 focus:border-red-500 rounded-xl px-3 py-2.5 text-[#F8F7F4] text-sm outline-none transition"
                    placeholder="أدخل كلمة المرور"
                  />
                </div>
              ) : (
                <p className="rounded-xl border border-orange-500/30 bg-orange-500/10 px-3 py-2.5 text-xs leading-relaxed text-orange-200">
                  عند التأكيد ستفتح نافذة Google لإعادة تأكيد هويتك قبل حذف الحساب.
                </p>
              )}

              {deleteError && (
                <div className="rounded-xl border border-red-500/45 bg-red-600/15 px-3 py-2.5 text-xs font-bold leading-relaxed text-red-200" role="alert">
                  {deleteError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={closeDeleteDialog}
                  disabled={isDeletingAccount}
                  className="py-3 px-4 rounded-xl border border-white/10 bg-[#0B0B0E] text-stone-300 font-black text-sm transition hover:text-white disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={!canConfirmDeletion}
                  className="py-3 px-4 rounded-xl border border-red-400/50 bg-red-700 text-white font-black text-sm transition enabled:hover:bg-red-600 disabled:opacity-45 disabled:cursor-not-allowed enabled:cursor-pointer"
                >
                  {isDeletingAccount ? 'جاري حذف الحساب...' : 'حذف الحساب نهائياً'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
