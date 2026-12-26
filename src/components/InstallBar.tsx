import React, { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function InstallBar() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    if (standalone) return;
    if (localStorage.getItem('fekra_install_dismissed') === '1') return;

    const ua = window.navigator.userAgent;
    const ios = /iphone|ipad|ipod/i.test(ua);
    setIsIos(ios);
    setVisible(true);

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      setVisible(true);
    };
    window.addEventListener('beforeinstallprompt', handler);
    const installed = () => setVisible(false);
    window.addEventListener('appinstalled', installed);
    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
      window.removeEventListener('appinstalled', installed);
    };
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    localStorage.setItem('fekra_install_dismissed', '1');
    setVisible(false);
  };

  const install = async () => {
    if (deferred) {
      await deferred.prompt();
      const choice = await deferred.userChoice;
      if (choice.outcome === 'accepted') setVisible(false);
      setDeferred(null);
    }
  };

  return (
    <div className="relative z-20 w-full bg-emerald-950/90 border-b border-emerald-400/30 text-emerald-50" dir="rtl">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2 flex items-center gap-3 text-sm">
        <Download className="w-4 h-4 shrink-0 text-emerald-300" />
        {!deferred ? (
          <span className="flex-1 font-bold">
            {isIos
              ? 'لتثبيت فورمة على تليفونك: اضغط زر المشاركة ثم «إضافة إلى الشاشة الرئيسية»'
              : 'لتثبيت فورمة على تليفونك: اضغط ⋮ فوق ثم «تثبيت التطبيق»'}
          </span>
        ) : (
          <>
            <span className="flex-1 font-bold">ثبّت تطبيق فورمة على تليفونك عشان توصله بسرعة</span>
            <button
              type="button"
              onClick={install}
              className="shrink-0 rounded-full bg-emerald-400 text-emerald-950 font-black px-4 py-1.5 hover:bg-emerald-300 transition cursor-pointer"
            >
              اضغط هنا لتثبيت التطبيق
            </button>
          </>
        )}
        <button type="button" onClick={dismiss} aria-label="إغلاق" className="shrink-0 opacity-70 hover:opacity-100 cursor-pointer">
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
