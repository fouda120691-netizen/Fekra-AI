/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { ShieldCheck, Sparkles, Utensils, Dumbbell, Zap, Lock, ArrowLeft, Bot, Database, Eye, EyeOff, Mail, User, Phone } from 'lucide-react';
import formaIcon from '../assets/images/forma-icon-shield.png';
import formaLogoFull from '../assets/images/forma-logo-full.jpg';

export const AuthGate: React.FC = () => {
  const { signInWithGoogle, signUpWithEmail, signInWithEmail, authError } = useAuth();
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  // Email / password sign-in form
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [isEmailBusy, setIsEmailBusy] = useState(false);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setLocalError(null);
    try {
      await signInWithGoogle();
    } catch (err: any) {
      console.error('Sign-in failed:', err);
      if (err.code === 'auth/popup-closed-by-user') {
        setLocalError('تم إغلاق نافذة تسجيل الدخول. يرجى المحاولة مجدداً.');
      } else {
        setLocalError(err.message || 'حدث خطأ أثناء تسجيل الدخول عبر Google');
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setLocalError('يرجى إدخال بريد إلكتروني صحيح.');
      return;
    }
    if (mode === 'signup') {
      if (!displayName.trim()) {
        setLocalError('يرجى إدخال اسمك.');
        return;
      }
      if (password.length < 6) {
        setLocalError('كلمة المرور يجب أن تكون 6 أحرف على الأقل.');
        return;
      }
      const cleanPhone = phone.trim().replace(/[\s-]/g, '');
      if (cleanPhone && !/^01[0-9]{9}$/.test(cleanPhone)) {
        setLocalError('رقم الهاتف غير صحيح. أدخل رقماً مصرياً يبدأ بـ 01 (11 رقماً).');
        return;
      }
    } else if (!password) {
      setLocalError('يرجى إدخال كلمة المرور.');
      return;
    }
    setIsEmailBusy(true);
    try {
      if (mode === 'signup') {
        await signUpWithEmail(cleanEmail, password, displayName.trim(), phone.trim(), rememberMe);
      } else {
        await signInWithEmail(cleanEmail, password, rememberMe);
      }
      // On success onAuthStateChanged opens the main app automatically.
      // On failure the Arabic error is shown via authError.
    } finally {
      setIsEmailBusy(false);
    }
  };

  const switchMode = (next: 'login' | 'signup') => {
    setMode(next);
    setLocalError(null);
  };

  return (
    <div className="min-h-screen bg-[#08080A] text-[#F8F7F4] flex flex-col justify-between font-['Cairo',sans-serif] selection:bg-orange-600 selection:text-white relative overflow-hidden">
      {/* Subtle Luxury Ambient Glows (Deep Crimson & Burnt Ember) */}
      <div className="absolute top-[-12%] right-[-8%] w-[520px] h-[520px] bg-red-700/12 rounded-full blur-[130px] pointer-events-none" />
      <div className="absolute bottom-[-12%] left-[-8%] w-[520px] h-[520px] bg-orange-600/10 rounded-full blur-[130px] pointer-events-none" />

      {/* Top Simple Header */}
      <header className="relative z-10 border-b border-white/[0.07] bg-[#0B0B0E]/85 backdrop-blur-md px-4 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#0B0B0E] p-0.5 overflow-hidden shadow-[0_6px_24px_rgba(255,77,0,0.45)] border border-orange-500/35 shrink-0">
              <img
                src={formaIcon}
                alt="شعار فورمة FORMA"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover rounded-[10px] scale-110"
              />
            </div>
            <div>
              <span className="font-black text-lg tracking-tight text-[#F8F7F4]">فورمة FORMA</span>
              <span className="text-xs text-orange-400/90 block font-medium">بوابة اللياقة والتغذية الذكية</span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-stone-400">
            <Database className="w-3.5 h-3.5 text-orange-400" />
            <span>حفظ سحابي مشفّر عبر Firestore</span>
          </div>
        </div>
      </header>

      {/* Hero & Login Card Section */}
      <main className="relative z-10 flex-1 max-w-6xl mx-auto px-4 py-10 sm:py-14 flex flex-col lg:flex-row items-center justify-center gap-10 lg:gap-14 w-full">
        {/* Left / Info Side */}
        <div className="flex-1 text-center lg:text-right space-y-6">
          <div className="text-xs font-bold tracking-wide text-orange-400 flex items-center justify-center lg:justify-start gap-2">
            <Sparkles className="w-3.5 h-3.5 text-red-500" />
            <span>منصة اللياقة النخبوية</span>
            <span className="text-stone-600">·</span>
            <span className="text-stone-400 font-medium">مصادقة سحابية آمنة</span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-[#F8F7F4] leading-[1.2] [text-wrap:balance]">
            ارتقِ بأدائك البدني مع <br />
            <span className="bg-gradient-to-l from-[#FF4D00] via-orange-400 to-[#C7CDD6] bg-clip-text text-transparent">
              كوتش فورمة FORMA الذكي
            </span>
          </h1>

          <p className="text-stone-400 text-sm sm:text-base leading-relaxed max-w-xl mx-auto lg:mx-0">
            سجّل دخولك لحفظ بياناتك الصحية وسعراتك وجداول تمارينك ومحادثاتك في السحابة مع محرك الذكاء الاصطناعي فورمة FORMA وروبوت محادثة Gemini المستقل.
          </p>

          {/* Core Feature Pillars */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 text-right">
            <div className="p-4 rounded-2xl bg-[#111114] border border-white/[0.07] hover:border-orange-500/35 transition flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-red-600/15 border border-red-500/25 flex items-center justify-center text-red-400 shrink-0">
                <Utensils className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-[#F8F7F4]">دايت مصري وبدائل فورية</h4>
                <p className="text-xs text-stone-400 mt-0.5">أكثر من 6 أصناف لكل وجبة وحاسبة أكلات مصرية صحية</p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#111114] border border-white/[0.07] hover:border-orange-500/35 transition flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-orange-500/15 border border-orange-500/25 flex items-center justify-center text-orange-400 shrink-0">
                <Dumbbell className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-[#F8F7F4]">20 تمريناً بصور 3D أيقونية</h4>
                <p className="text-xs text-stone-400 mt-0.5">10 تمارين جيم + 10 منزلية بصور ثلاثية الأبعاد توضّح شكل الحركة</p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#111114] border border-white/[0.07] hover:border-orange-500/35 transition flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-red-600/15 border border-red-500/25 flex items-center justify-center text-orange-400 shrink-0">
                <Zap className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-[#F8F7F4]">الخزنة السرية والـ 10 أوامر</h4>
                <p className="text-xs text-stone-400 mt-0.5">أوامر رياضية تلقائية تفهم الفرق بين الدايت وتمارين الجيم</p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#111114] border border-white/[0.07] hover:border-orange-500/35 transition flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-orange-500/15 border border-orange-500/25 flex items-center justify-center text-red-400 shrink-0">
                <Bot className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-[#F8F7F4]">روبوت Gemini المستقل</h4>
                <p className="text-xs text-stone-400 mt-0.5">محادثة علمية ورياضية سريعة ومستقلة تماماً</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right / Login Action Box */}
        <div className="w-full max-w-md shrink-0">
          <div className="bg-[#111114] border border-white/[0.09] p-7 sm:p-8 rounded-3xl shadow-[0_24px_64px_rgba(0,0,0,0.85)] relative overflow-hidden">
            {/* Top Subtle Orange-Steel Accent Line */}
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#FF4D00] via-orange-500 to-[#C7CDD6]" />

            <div className="flex justify-center mb-5 pt-2">
              <img
                src={formaLogoFull}
                alt="شعار FORMA FITNESS الكامل"
                referrerPolicy="no-referrer"
                className="h-44 w-auto rounded-2xl object-contain"
              />
            </div>

            <div className="text-center space-y-2 mb-7 pt-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-400 mb-1">
                <Lock className="w-3.5 h-3.5 text-red-500" />
                <span>دخول آمن لحسابك الرياضي</span>
              </div>
              <h3 className="text-2xl font-black text-[#F8F7F4]">تسجيل الدخول</h3>
              <p className="text-xs text-stone-400 leading-relaxed">
                سجّل دخولك بحساب Google أو بالبريد الإلكتروني وكلمة المرور لفتح لوحة التحكم وحفظ خططك.
              </p>
            </div>

            {/* Error banner if any */}
            {(authError || localError) && (
              <div className="mb-5 p-3.5 rounded-xl bg-red-950/60 border border-red-500/40 text-red-200 text-xs flex items-start gap-2 text-right">
                <span className="shrink-0 font-bold">تنبيه:</span>
                <span>{localError || authError}</span>
              </div>
            )}

            {/* Luxury Red & Orange Sign In Button */}
            <button
              onClick={handleSignIn}
              disabled={isSigningIn}
              className="w-full flex items-center justify-center gap-3 py-4 px-5 rounded-2xl bg-gradient-to-r from-[#FF4D00] via-orange-500 to-amber-500 hover:from-orange-500 hover:via-orange-400 hover:to-amber-400 text-white font-black text-sm shadow-[0_10px_30px_rgba(255,77,0,0.4)] hover:shadow-[0_14px_38px_rgba(249,115,22,0.5)] border border-orange-400/30 transition-all duration-200 transform hover:-translate-y-0.5 active:scale-[0.98] disabled:opacity-60 disabled:pointer-events-none cursor-pointer"
            >
              {isSigningIn ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>جاري تسجيل الدخول...</span>
                </div>
              ) : (
                <>
                  {/* Google G SVG inside crisp white badge for clarity */}
                  <span className="w-6 h-6 rounded-full bg-white flex items-center justify-center shrink-0 shadow-sm">
                    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                      />
                    </svg>
                  </span>
                  <span>الدخول بحساب Google</span>
                  <ArrowLeft className="w-4 h-4 text-white/90 mr-auto" />
                </>
              )}
            </button>

            {/* Divider */}
            <div className="flex items-center gap-3 my-5">
              <span className="flex-1 h-px bg-white/[0.08]" />
              <span className="text-[11px] text-stone-500 font-bold">أو بالبريد الإلكتروني</span>
              <span className="flex-1 h-px bg-white/[0.08]" />
            </div>

            {/* Login / Signup mode toggle */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0B0B0E] border border-white/[0.08] mb-4">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`py-2.5 rounded-lg text-sm font-black transition cursor-pointer ${
                  mode === 'login'
                    ? 'bg-gradient-to-l from-[#FF4D00] to-orange-500 text-white shadow-[0_4px_16px_rgba(255,77,0,0.35)]'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                تسجيل دخول
              </button>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className={`py-2.5 rounded-lg text-sm font-black transition cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-gradient-to-l from-[#FF4D00] to-orange-500 text-white shadow-[0_4px_16px_rgba(255,77,0,0.35)]'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                إنشاء حساب جديد
              </button>
            </div>

            {/* Email / password form */}
            <form onSubmit={handleEmailSubmit} className="space-y-3.5" noValidate>
              {mode === 'signup' && (
                <div>
                  <label className="block text-xs font-bold text-stone-300 mb-1.5">الاسم</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-stone-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="مثال: أحمد فودة"
                      autoComplete="name"
                      className="w-full bg-[#0B0B0E] border border-white/[0.1] rounded-xl py-3 pr-10 pl-4 text-sm text-[#F8F7F4] placeholder:text-stone-600 focus:outline-none focus:border-orange-500/60 transition"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-stone-300 mb-1.5">البريد الإلكتروني</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-stone-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="example@mail.com"
                    autoComplete="email"
                    className="w-full bg-[#0B0B0E] border border-white/[0.1] rounded-xl py-3 pr-10 pl-4 text-sm text-[#F8F7F4] placeholder:text-stone-600 focus:outline-none focus:border-orange-500/60 transition text-left"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-300 mb-1.5">كلمة المرور</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-stone-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'signup' ? '6 أحرف على الأقل' : 'كلمة المرور'}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    className="w-full bg-[#0B0B0E] border border-white/[0.1] rounded-xl py-3 pr-10 pl-11 text-sm text-[#F8F7F4] placeholder:text-stone-600 focus:outline-none focus:border-orange-500/60 transition text-left"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-500 hover:text-orange-400 transition cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {mode === 'signup' && (
                <div>
                  <label className="block text-xs font-bold text-stone-300 mb-1.5">
                    رقم الهاتف <span className="text-stone-500 font-medium">(اختياري)</span>
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-stone-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="tel"
                      dir="ltr"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="01xxxxxxxxx"
                      autoComplete="tel"
                      className="w-full bg-[#0B0B0E] border border-white/[0.1] rounded-xl py-3 pr-10 pl-4 text-sm text-[#F8F7F4] placeholder:text-stone-600 focus:outline-none focus:border-orange-500/60 transition text-left"
                    />
                  </div>
                </div>
              )}

              <label className="flex items-center gap-2 text-xs text-stone-300 cursor-pointer select-none pt-0.5">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 accent-orange-500 cursor-pointer"
                />
                تذكرني على هذا الجهاز
              </label>

              <button
                type="submit"
                disabled={isEmailBusy}
                className="w-full flex items-center justify-center gap-2 py-3.5 px-5 rounded-2xl bg-gradient-to-r from-[#FF4D00] via-orange-500 to-amber-500 hover:from-orange-500 hover:via-orange-400 hover:to-amber-400 text-white font-black text-sm shadow-[0_10px_30px_rgba(255,77,0,0.4)] border border-orange-400/30 transition-all duration-200 transform hover:-translate-y-0.5 active:scale-[0.98] disabled:opacity-60 disabled:pointer-events-none cursor-pointer"
              >
                {isEmailBusy ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>{mode === 'signup' ? 'جاري إنشاء الحساب...' : 'جاري تسجيل الدخول...'}</span>
                  </>
                ) : (
                  <span>{mode === 'signup' ? 'إنشاء الحساب' : 'تسجيل الدخول'}</span>
                )}
              </button>
            </form>

            {/* Privacy and Terms note */}
            <div className="mt-6 pt-5 border-t border-white/[0.07] text-center space-y-1.5">
              <div className="flex items-center justify-center gap-1.5 text-[11px] text-orange-400/90 font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>حسابك محمي عبر بروتوكول Google Identity المعتمد</span>
              </div>
              <p className="text-[11px] text-stone-500">
                يتم حفظ ملفك الشخصي وسعراتك على Google Firestore بشكل فوري وآمن.
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/[0.06] bg-[#0B0B0E]/90 py-4 px-4 text-center text-xs text-stone-500">
        <p>فورمة FORMA © جميع الحقوق محفوظة — مدرب اللياقة والتغذية الرياضية الذكي</p>
      </footer>
    </div>
  );
};
