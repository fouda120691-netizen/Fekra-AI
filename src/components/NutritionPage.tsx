/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { safeFetchJson } from '../lib/apiClient';
import {
  Utensils,
  Calculator,
  ShoppingCart,
  Sparkles,
  Flame,
  Droplet,
  Heart,
  Plus,
  RefreshCw,
  Search,
  CheckCircle2,
  ChefHat,
  Clock,
  DollarSign,
  X,
  Zap,
  Lock,
  Crown,
  Moon,
  Sunset,
  GlassWater,
} from 'lucide-react';
import {
  BREAKFAST_OPTIONS,
  LUNCH_OPTIONS,
  DINNER_OPTIONS,
  SNACK_OPTIONS,
  EGYPTIAN_GROCERY_LIST,
  FoodOption,
  GroceryItem,
  EGYPTIAN_5_MEAL_ALTERNATIVES,
  EgyptianAlternativeMeal,
} from '../data/nutrition-data';
import {
  UserStats,
  calculateNutritionTargets,
  formatGoalLabel,
} from '../utils/fitness-calculator';
import { WaterTracker } from './WaterTracker';
import { useAuth } from '../context/AuthContext';
import {
  getMaxUnlockedAlternatives,
  isMealAlternativeUnlocked,
  getMaxUnlockedMeals,
  requiredTierForIndex,
} from '../utils/subscription';
import { RamadanModeToggle } from './RamadanModeToggle';
import { useRamadanMode } from '../utils/ramadan-mode';
import { MEAL_HERO_IMAGES, SUHOOR_HERO_IMAGE, FOOD_ITEM_IMAGES, ALT_MEAL_IMAGES } from './foodImages';
import { IMAGE_CREDITS } from '../data/image-credits';

interface NutritionPageProps {
  userStats: UserStats;
  currentExtra: { workoutDays: number; location: string; budgetEGP: number };
  onAskCoach: (prompt: string, title?: string) => void;
  onOpenProfile: () => void;
  onRequireUpgrade?: (reason?: string) => void;
}

export const NutritionPage: React.FC<NutritionPageProps> = ({
  userStats,
  currentExtra,
  onAskCoach,
  onOpenProfile,
  onRequireUpgrade,
}) => {
  const { effectiveTier, checkFeatureAccess } = useAuth();
  const [ramadanMode] = useRamadanMode();
  const aiAccess = checkFeatureAccess('ai_chat');
  const fullAlternativesAccess = checkFeatureAccess('meal_alternatives_full');
  const maxUnlockedAlternatives = getMaxUnlockedAlternatives(effectiveTier);
  const calculatorAccess = checkFeatureAccess('macro_calculator');
  const maxUnlockedMeals = getMaxUnlockedMeals(effectiveTier);
  const [selectedMealCategory, setSelectedMealCategory] = useState<'breakfast' | 'lunch' | 'dinner' | 'snack'>('lunch');
  const [selectedAlternativeIndex, setSelectedAlternativeIndex] = useState<number>(0);
  const [showAllAlternativesGrid, setShowAllAlternativesGrid] = useState<boolean>(false);
  const [isSearchingRecipe, setIsSearchingRecipe] = useState(false);
  const [suggestedDish, setSuggestedDish] = useState<string | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<'meals' | 'calculator' | 'grocery'>('meals');

  // Grocery State
  const [groceries, setGroceries] = useState<GroceryItem[]>(EGYPTIAN_GROCERY_LIST);
  const [purchasedIds, setPurchasedIds] = useState<Set<string>>(new Set());

  const targets = calculateNutritionTargets(userStats);

  // Return at least 6 food options based on active category
  const getCurrentMealOptions = (): FoodOption[] => {
    switch (selectedMealCategory) {
      case 'breakfast':
        return BREAKFAST_OPTIONS;
      case 'lunch':
        return LUNCH_OPTIONS;
      case 'dinner':
        return DINNER_OPTIONS;
      case 'snack':
      default:
        return SNACK_OPTIONS;
    }
  };

  const getMealCategoryArabic = () => {
    if (ramadanMode) {
      switch (selectedMealCategory) {
        case 'breakfast':
          return 'السحور';
        case 'lunch':
          return 'الإفطار';
        case 'dinner':
          return 'وجبة بعد الإفطار';
        case 'snack':
          return 'سناكس بعد الإفطار';
      }
    }
    switch (selectedMealCategory) {
      case 'breakfast':
        return 'الإفطار';
      case 'lunch':
        return 'الغداء';
      case 'dinner':
        return 'العشاء';
      case 'snack':
        return 'السناكس الصحية';
    }
  };

  const getCategoryCalorieDescription = () => {
    switch (selectedMealCategory) {
      case 'breakfast':
        return {
          title: '5 اقتراحات مصرية بسعرات حرارية قليلة',
          range: '~180 - 230 سعرة حرارية',
          badge: 'سعرات حرارية قليلة',
          badgeColor: 'text-orange-300 bg-orange-500/10 border-orange-500/30'
        };
      case 'lunch':
        return {
          title: '5 اقتراحات مصرية بسعرات حرارية مناسبة ومتوازنة',
          range: '~360 - 440 سعرة حرارية',
          badge: 'سعرات حرارية مناسبة ومتوازنة',
          badgeColor: 'text-amber-300 bg-amber-500/10 border-amber-500/30'
        };
      case 'dinner':
        return {
          title: '5 اقتراحات مصرية بسعرات حرارية قليلة',
          range: '~160 - 210 سعرة حرارية',
          badge: 'سعرات حرارية قليلة',
          badgeColor: 'text-red-300 bg-red-500/10 border-red-500/30'
        };
      case 'snack':
      default:
        return {
          title: '5 اقتراحات مصرية بسعرات حرارية قليلة جداً',
          range: '~45 - 110 سعرة حرارية',
          badge: 'سعرات حرارية قليلة جداً',
          badgeColor: 'text-orange-200 bg-orange-500/15 border-orange-500/35'
        };
    }
  };

  // Get current 5 Egyptian alternatives for active meal category
  const current5Alternatives: EgyptianAlternativeMeal[] = EGYPTIAN_5_MEAL_ALTERNATIVES[selectedMealCategory] || [];
  const activeAlternative: EgyptianAlternativeMeal = current5Alternatives[selectedAlternativeIndex] || current5Alternatives[0];

  // Instant Egyptian Recipe Search Handler (cycles within unlocked alternatives for Free, or all 5 for Pro/VIP)
  const handleSearchAlternativeDish = async () => {
    setIsSearchingRecipe(true);
    setSuggestedDish(null);

    const unlockedPoolSize = Math.min(maxUnlockedAlternatives, current5Alternatives.length) || 1;
    const nextIdx = (selectedAlternativeIndex + 1) % unlockedPoolSize;
    setSelectedAlternativeIndex(nextIdx);

    const activeAlternativePicked = current5Alternatives[nextIdx];
    const defaultFallback = `🍲 ${activeAlternativePicked.name}
• تصنيف السعرات: ${activeAlternativePicked.calorieTier} (~${activeAlternativePicked.calories} سعرة)
• الماكروز الدقيقة: بروتين ${activeAlternativePicked.protein}g | نشويات ${activeAlternativePicked.carbs}g | دهون ${activeAlternativePicked.fats}g
• وقت التحضير: ${activeAlternativePicked.prepTime} | التكلفة: ~${activeAlternativePicked.budgetEst}
• المكونات: ${activeAlternativePicked.ingredients.join('، ')}
• طريقة التحضير: ${activeAlternativePicked.steps.join(' ')}
• سر الدايت: ${activeAlternativePicked.whyFit}`;

    // Free users cycle locally through their 2 unlocked Egyptian alternatives without calling AI tools
    if (!aiAccess.allowed) {
      setSuggestedDish(defaultFallback);
      setIsSearchingRecipe(false);
      return;
    }

    try {
      const result = await safeFetchJson<{
        success?: boolean;
        suggestion?: string;
        selectedDish?: any;
      }>(
        '/api/coach/suggest-egyptian-dish',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            category: selectedMealCategory,
            mealType: getMealCategoryArabic(),
            userGoal: formatGoalLabel(userStats.goal),
            budget: currentExtra.budgetEGP ? Math.round(currentExtra.budgetEGP / 7) : 35,
          }),
        },
        { success: true, suggestion: defaultFallback }
      );

      const dishText = result.data?.suggestion || defaultFallback;
      setSuggestedDish(dishText);
    } catch {
      setSuggestedDish(defaultFallback);
    } finally {
      setIsSearchingRecipe(false);
    }
  };

  const toggleGrocery = (id: string) => {
    setPurchasedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const currentOptions = getCurrentMealOptions();

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Nutrition Hero Header */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-[#171112] via-[#111114] to-[#0B0B0E] border border-orange-500/25 shadow-[0_20px_50px_rgba(0,0,0,0.65)] relative overflow-hidden">
        <div className="absolute -top-24 -left-24 w-72 h-72 bg-red-600/12 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-72 h-72 bg-orange-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col-reverse sm:flex-row items-center gap-6">
        <div className="max-w-3xl space-y-3 flex-1">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-orange-400">
            <Utensils className="w-4 h-4 text-red-500" />
            <span>{ramadanMode ? 'نظام أكل رمضان: سحور وإفطار بأكل بيتك المصري' : 'نظام الدايت والتغذية الصحية المصرية'}</span>
          </div>

          <h2 className="text-2xl sm:text-3xl font-black text-[#F8F7F4] tracking-tight">
            {ramadanMode
              ? 'رمضان كريم 🌙 أكلك متظبط على السحور والإفطار'
              : 'دايت بأكل بيتك المصري.. شبع وبروتين واختيارات لا تنتهي'}
          </h2>

          <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
            {ramadanMode ? (
              <>
                نفس أصناف وبدائل فورمة المصرية، بس <strong className="text-orange-400">متعاد توقيتها على يوم الصيام</strong>: سحور يشبعك طول النهار، إفطار يعوضك، ووجبة بعد الإفطار تكمل بروتينك — والترطيب كله بين الإفطار والسحور.
              </>
            ) : (
              <>
                يحتوي هذا القسم على <strong className="text-orange-400">خيارات متعددة لكل وجبة (لا تقل عن 6 أصناف)</strong> بسعراتها والماكروز المحسوبة. ولو مش عاجبك المكتوب، اضغط على زر البحث ليقترح عليك الكوتش أكلة مصرية بديلة وصحية فوراً!
              </>
            )}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <div className="text-xs bg-[#0B0B0E] px-3.5 py-2 rounded-xl border border-white/[0.08] text-stone-300">
              سعراتك اليومية: <strong className={`text-orange-400 font-bold font-mono tabular-nums ${!calculatorAccess.allowed ? 'blur-sm select-none' : ''}`}>{targets.calories} سعرة</strong>
              {!calculatorAccess.allowed && <span className="ms-1.5 text-[10px] font-black text-orange-300">🔒 Pro</span>}
            </div>
            <div className="text-xs bg-[#0B0B0E] px-3.5 py-2 rounded-xl border border-white/[0.08] text-stone-300">
              البروتين اليومي: <strong className={`text-red-400 font-bold font-mono tabular-nums ${!calculatorAccess.allowed ? 'blur-sm select-none' : ''}`}>{targets.proteinGrams} جم</strong>
              {!calculatorAccess.allowed && <span className="ms-1.5 text-[10px] font-black text-orange-300">🔒 Pro</span>}
            </div>
            <div className="text-xs bg-[#0B0B0E] px-3.5 py-2 rounded-xl border border-white/[0.08] text-stone-300">
              ميزانية الأسبوع: <strong className="text-amber-400 font-bold font-mono tabular-nums">{currentExtra.budgetEGP} ج.م</strong>
            </div>
          </div>
        </div>
        {/* Daily calorie ring (reference-style dashboard) */}
        <div className="shrink-0 flex flex-col items-center gap-2">
          <div className="forma-ring" style={{ ['--ring-pct' as any]: 72 }}>
            <div className="forma-ring-core">
              <div>
                <div className="text-[10px] font-bold text-stone-400">سعراتك اليومية</div>
                <div className={`text-2xl font-black text-[#F8F7F4] font-mono tabular-nums leading-none ${!calculatorAccess.allowed ? 'blur-md select-none' : ''}`}>{targets.calories}</div>
                <div className="text-[10px] font-bold text-orange-400 mt-1">{calculatorAccess.allowed ? 'سعرة 🔥' : '🔒 متاحة في Pro و VIP'}</div>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-[10px] font-black">
            <span className={`px-2 py-1 rounded-full bg-[#0B0B0E] border border-white/[0.08] text-stone-300 ${!calculatorAccess.allowed ? 'blur-sm select-none' : ''}`}>بروتين {targets.proteinGrams}جم</span>
            <span className={`px-2 py-1 rounded-full bg-[#0B0B0E] border border-white/[0.08] text-stone-300 ${!calculatorAccess.allowed ? 'blur-sm select-none' : ''}`}>نشويات {targets.carbsGrams}جم</span>
            <span className={`px-2 py-1 rounded-full bg-[#0B0B0E] border border-white/[0.08] text-stone-300 ${!calculatorAccess.allowed ? 'blur-sm select-none' : ''}`}>دهون {targets.fatsGrams}جم</span>
          </div>
        </div>
        </div>
      </div>

      {/* Ramadan fasting mode toggle (opt-in, off by default) */}
      <RamadanModeToggle />

      {/* Ramadan day timeline: meals retimed around suhoor and iftar */}
      {ramadanMode && (
        <div className="space-y-3 animate-fadeIn">
          <div className="flex items-center gap-2 text-sm font-black text-[#F8F7F4]">
            <Moon className="w-4 h-4 text-[#D4FF3F]" />
            <span>يومك في رمضان: الأكل حوالين السحور والإفطار</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl bg-[#111114] border border-[#A3E635]/35 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-black text-[#F8F7F4]">🌙 السحور</span>
                <span className="text-[10px] font-bold text-[#D4FF3F] bg-[#D4FF3F]/10 border border-[#D4FF3F]/30 px-2 py-0.5 rounded-lg">قبل الفجر</span>
              </div>
              <p className="text-xs text-stone-300 leading-relaxed">
                وجبة الشبع الطويل: بروتين بطيء الامتصاص وألياف من أصناف الإفطار المصرية تحت (فول، بيض، جبنة قريش، عيش بلدي) + كوبايتين مية قبل الأذان.
              </p>
              <div className="text-[11px] text-orange-400 font-bold">~450 - 550 سعرة · اختياراتها في تبويب «السحور» تحت</div>
            </div>

            <div className="p-4 rounded-2xl bg-[#111114] border border-[#A3E635]/35 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-black text-[#F8F7F4] flex items-center gap-1.5">
                  <Sunset className="w-4 h-4 text-[#A3E635]" />
                  الإفطار
                </span>
                <span className="text-[10px] font-bold text-[#D4FF3F] bg-[#D4FF3F]/10 border border-[#D4FF3F]/30 px-2 py-0.5 rounded-lg">عند المغرب</span>
              </div>
              <p className="text-xs text-stone-300 leading-relaxed">
                ابدأ بتمر ومية وشوربة، صلّي المغرب، وبعدين الوجبة الرئيسية من أصناف الغداء تحت: بروتين محترم ونشويات تعوض طاقة اليوم.
              </p>
              <div className="text-[11px] text-orange-400 font-bold">~700 - 850 سعرة · اختياراتها في تبويب «الإفطار» تحت</div>
            </div>

            <div className="p-4 rounded-2xl bg-[#111114] border border-[#A3E635]/35 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-black text-[#F8F7F4]">🍽️ وجبة بعد الإفطار</span>
                <span className="text-[10px] font-bold text-[#D4FF3F] bg-[#D4FF3F]/10 border border-[#D4FF3F]/30 px-2 py-0.5 rounded-lg">بعد التمرين / التراويح</span>
              </div>
              <p className="text-xs text-stone-300 leading-relaxed">
                وجبة بروتين خفيفة من أصناف العشاء تحت تكمل احتياجك اليومي من البروتين وتساعد عضلاتك تتعافى وانت نايم.
              </p>
              <div className="text-[11px] text-orange-400 font-bold">~350 - 450 سعرة · اختياراتها في تبويب «وجبة بعد الإفطار» تحت</div>
            </div>

            <div className="p-4 rounded-2xl bg-[#111114] border border-[#D4FF3F]/30 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-black text-[#F8F7F4] flex items-center gap-1.5">
                  <GlassWater className="w-4 h-4 text-[#D4FF3F]" />
                  الترطيب
                </span>
                <span className="text-[10px] font-bold text-[#D4FF3F] bg-[#D4FF3F]/10 border border-[#D4FF3F]/30 px-2 py-0.5 rounded-lg">بين الإفطار والسحور</span>
              </div>
              <p className="text-xs text-stone-300 leading-relaxed">
                وزّع احتياجك اليومي (<strong className="text-[#D4FF3F]">{targets.waterLiters} لتر</strong>) على الفترة من الإفطار للسحور: كوباية مية كل ساعة تقريباً، وقلل القهوة والشاي التقيل عشان ما يعطشوكش تاني يوم.
              </p>
              <div className="text-[11px] text-orange-400 font-bold">سجّل ميتك في متتبع المية تحت زي ما انت</div>
            </div>
          </div>
          <p className="text-[11px] text-stone-500 leading-relaxed">
            دي إرشادات عامة لتنظيم الأكل والتمرين في الصيام، ومش بديل عن مشورة طبية. لو عندك حالة صحية أو بتاخد أدوية بمواعيد، استشير طبيبك قبل الصيام.
          </p>
        </div>
      )}

      {/* Quick AI Command Chips for Nutrition (Pro & VIP Only) */}
      <div className="p-4 rounded-2xl bg-[#111114] border border-white/[0.08] space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 text-xs font-bold text-orange-400">
            <Zap className="w-4 h-4 text-red-500" />
            <span>أوامر التغذية السريعة (كوتش فورمة FORMA):</span>
          </div>
          {!aiAccess.allowed && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-orange-500/15 text-orange-300 border border-orange-500/35 text-[10px] font-black">
              <Lock className="w-3 h-3" />
              متاح في Pro و VIP فقط
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => onAskCoach(`اعملي نظام أكل مصري لمدة 7 أيام لهدف ${formatGoalLabel(userStats.goal)} بميزانية ${currentExtra.budgetEGP} جنيه.`, 'نظام أكل مصري')}
            className="shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#16161B] hover:bg-gradient-to-r hover:from-red-600/20 hover:to-orange-500/20 border border-orange-500/25 hover:border-orange-500/50 text-xs font-bold text-stone-200 hover:text-orange-200 transition cursor-pointer"
          >
            {!aiAccess.allowed && <Lock className="w-3 h-3 text-orange-400" />}
            <span>🍽️</span>
            <span>نظام أكل مصري 7 أيام</span>
          </button>

          <button
            type="button"
            onClick={() => onAskCoach(`احسبلي احتياجي الدقيق من السعرات والبروتين والنشويات والدهون لوزني ${userStats.weightKg} كجم وطولي ${userStats.heightCm} سم لهدف ${formatGoalLabel(userStats.goal)}.`, 'حساب السعرات والماكروز')}
            className="shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#16161B] hover:bg-gradient-to-r hover:from-red-600/20 hover:to-orange-500/20 border border-orange-500/25 hover:border-orange-500/50 text-xs font-bold text-stone-200 hover:text-orange-200 transition cursor-pointer"
          >
            {!aiAccess.allowed && <Lock className="w-3 h-3 text-orange-400" />}
            <span>🔢</span>
            <span>حساب السعرات والبروتين</span>
          </button>

          <button
            type="button"
            onClick={() => onAskCoach(`من نظام الأكل المصري، طلّعلي قايمة مشتريات الأسبوع كله مقسمة بالكميات وطريقة التخزين والتحضير Meal Prep.`, 'قايمة المشتريات والتحضير')}
            className="shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#16161B] hover:bg-gradient-to-r hover:from-red-600/20 hover:to-orange-500/20 border border-orange-500/25 hover:border-orange-500/50 text-xs font-bold text-stone-200 hover:text-orange-200 transition cursor-pointer"
          >
            {!aiAccess.allowed && <Lock className="w-3 h-3 text-orange-400" />}
            <span>🛒</span>
            <span>قايمة مشتريات السوق والأسبوع</span>
          </button>
        </div>
      </div>

      {/* Daily Water Intake Tracking Component with Firestore Sync */}
      <WaterTracker userStats={userStats} />

      {/* Sub Tabs Selector */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {[
          { id: 'meals', label: '🍽️ أصناف الوجبات (6 أصناف لكل وجبة)', icon: Utensils },
          { id: 'calculator', label: '🔢 حاسبة الماكروز والسعرات التفاعلية', icon: Calculator },
          { id: 'grocery', label: '🛒 قايمة السوبرماركت والسوق التفاعلية', icon: ShoppingCart },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold whitespace-nowrap transition border cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white border-orange-400/40 shadow-[0_6px_20px_rgba(101,163,13,0.3)]'
                  : 'bg-[#111114] text-stone-400 border-white/[0.08] hover:text-white hover:border-orange-500/35 hover:bg-[#16161B]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              {tab.id === 'calculator' && !calculatorAccess.allowed && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-orange-500/20 text-orange-300 border border-orange-500/40 text-[10px] font-black">
                  <Lock className="w-2.5 h-2.5" />
                  Pro
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: MEAL OPTIONS (≥ 6 items per meal + Instant Alternative Search) */}
      {activeSubTab === 'meals' && (
        <div className="space-y-6">
          {/* Meal Category Filter */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-[#111114] p-1.5 rounded-2xl border border-white/[0.08]">
            {(ramadanMode
              ? [
                  { id: 'breakfast', label: 'السحور 🌙', calories: '~450 - 550 سعرة' },
                  { id: 'lunch', label: 'الإفطار 🌅', calories: '~700 - 850 سعرة' },
                  { id: 'dinner', label: 'وجبة بعد الإفطار 🍽️', calories: '~350 - 450 سعرة' },
                  { id: 'snack', label: 'سناكس بعد الإفطار 🍎', calories: '~150 - 250 سعرة' },
                ]
              : [
                  { id: 'breakfast', label: 'وجبة الإفطار 🍳', calories: '~450 - 550 سعرة' },
                  { id: 'lunch', label: 'وجبة الغداء 🍗', calories: '~600 - 750 سعرة' },
                  { id: 'dinner', label: 'وجبة العشاء 🧀', calories: '~350 - 450 سعرة' },
                  { id: 'snack', label: 'السناكس الصحية 🍎', calories: '~150 - 250 سعرة' },
                ]
            ).map((cat) => {
              const isSelected = selectedMealCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setSelectedMealCategory(cat.id as any)}
                  className={`p-3 rounded-xl text-center transition cursor-pointer ${
                    isSelected
                      ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white font-black shadow-[0_4px_18px_rgba(101,163,13,0.35)]'
                      : 'text-stone-400 hover:text-white hover:bg-[#18181D]'
                  }`}
                >
                  <div className="text-xs sm:text-sm font-bold">{cat.label}</div>
                  <div className={`text-[10px] mt-0.5 ${isSelected ? 'text-orange-100' : 'text-stone-500'}`}>{cat.calories}</div>
                </button>
              );
            })}
          </div>

          {/* Meal category hero photo */}
          <div className="relative rounded-3xl overflow-hidden border border-white/[0.08] shadow-xl">
            <img
              src={ramadanMode && selectedMealCategory === 'breakfast' ? SUHOOR_HERO_IMAGE : MEAL_HERO_IMAGES[selectedMealCategory]}
              alt={getMealCategoryArabic()}
              className="w-full h-44 sm:h-56 object-cover"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
            <div className="absolute bottom-3 right-4 text-white">
              <div className="text-base sm:text-lg font-black drop-shadow">{getMealCategoryArabic()}</div>
              <div className="text-[11px] font-bold text-white/85 drop-shadow">أطباق صحية واقعية من مطبخك المصري</div>
            </div>
          </div>

          {/* Interactive Banner: 5 بدائل مصرية واقتراح فوري */}
          <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-r from-[#191010] via-[#111114] to-[#1A130D] border border-orange-500/35 shadow-[0_14px_40px_rgba(0,0,0,0.6)] space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <ChefHat className="w-5 h-5 text-orange-400" />
                  <h3 className="text-base sm:text-lg font-black text-[#F8F7F4]">
                    مش عاجبك المكتوب لوجبة {getMealCategoryArabic()}؟
                  </h3>
                </div>
                <p className="text-xs sm:text-sm text-stone-300 leading-relaxed max-w-2xl">
                  وفرنا لك <strong className="text-orange-400 font-bold">5 اقتراحات أكل مصرية بديلة ومتنوعة</strong> جاهزة فوراً لوجبة {getMealCategoryArabic()} بنفس مكونات بيتك ومحسوبة السعرات والماكروز بدقة، أو اضغط للبحث الفوري الذكي!
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">
                <button
                  onClick={handleSearchAlternativeDish}
                  disabled={isSearchingRecipe}
                  className="flex-1 sm:flex-none px-5 py-3 rounded-2xl bg-gradient-to-r from-red-600 via-red-500 to-orange-500 hover:from-red-500 hover:via-orange-500 hover:to-amber-500 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(101,163,13,0.38)] border border-orange-400/30 transition transform active:scale-95 disabled:opacity-50 cursor-pointer"
                >
                  {isSearchingRecipe ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin text-white" />
                      <span>جارٍ البحث في المطبخ المصري...</span>
                    </>
                  ) : (
                    <>
                      <Search className="w-4 h-4 stroke-[2.5]" />
                      <span>اقتراح أكلة مصرية بديلة فوراً</span>
                    </>
                  )}
                </button>

                <button
                  onClick={() => {
                    if (!fullAlternativesAccess.allowed) {
                      onRequireUpgrade?.(fullAlternativesAccess.reason);
                      return;
                    }
                    setShowAllAlternativesGrid((prev) => !prev);
                  }}
                  className="px-3.5 py-3 rounded-2xl bg-[#16161B] hover:bg-[#1F1A18] text-orange-300 hover:text-orange-200 text-xs font-bold border border-orange-500/30 transition cursor-pointer inline-flex items-center gap-1.5"
                  title={fullAlternativesAccess.allowed ? 'مقارنة الـ 5 بدائل' : 'متاح لمشتركي باقة Pro أو VIP'}
                >
                  {!fullAlternativesAccess.allowed && <Lock className="w-3.5 h-3.5 text-orange-400" />}
                  <span>
                    {showAllAlternativesGrid
                      ? 'عرض بطاقة البديل المحدد'
                      : fullAlternativesAccess.allowed
                      ? 'عرض الـ 5 بدائل معاً 📑'
                      : 'عرض الـ 5 بدائل معاً (Pro)'}
                  </span>
                </button>
              </div>
            </div>

            {/* Category Calorie Specs Banner */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-[#0B0B0E] border border-white/[0.07] text-xs">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-lg">🇪🇬</span>
                <span className="font-bold text-stone-200">
                  {getCategoryCalorieDescription().title}:
                </span>
                <span className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold border ${getCategoryCalorieDescription().badgeColor}`}>
                  {getCategoryCalorieDescription().badge} ({getCategoryCalorieDescription().range})
                </span>
              </div>
              <span className="text-[11px] text-stone-400">
                اضغط على أي اقتراح من الـ 5 للتفاصيل وطريقة التحضير
              </span>
            </div>
          </div>

          {/* Display Suggested Egyptian Recipe Modal / Card (if AI search triggered) */}
          {suggestedDish && (
            <div className="p-6 rounded-3xl bg-[#111114] border border-orange-500/60 shadow-[0_20px_50px_rgba(0,0,0,0.8)] relative animate-fadeIn space-y-3">
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xl">🍲</span>
                  <span className="text-sm font-black text-orange-300">
                    {aiAccess.allowed
                      ? `اقتراح كوتش فورمة FORMA الذكي: وجبة ${getMealCategoryArabic()} بديلة`
                      : `اقتراح وجبة ${getMealCategoryArabic()} مصرية بديلة`}
                  </span>
                  <span className="text-[10px] bg-orange-500/15 text-orange-300 px-2 py-0.5 rounded-lg border border-orange-500/30 font-bold">
                    {activeAlternative?.calorieTier}
                  </span>
                </div>
                <button
                  onClick={() => setSuggestedDish(null)}
                  aria-label="إغلاق الاقتراح"
                  className="p-1.5 rounded-full bg-[#18181D] hover:bg-red-600/20 text-stone-400 hover:text-red-300 transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="text-xs sm:text-sm text-stone-200 leading-relaxed whitespace-pre-wrap font-sans bg-[#0B0B0E] p-4 rounded-2xl border border-white/[0.07]">
                {suggestedDish}
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => onAskCoach(`عاوز تفاصيل أكثر عن طريقة عمل ${suggestedDish.slice(0, 40)} خطوة بخطوة وبدائل التوابل.`, 'تفاصيل الأكلة البديلة')}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-500 hover:to-red-500 text-xs font-bold text-white flex items-center gap-1.5 shadow-md transition cursor-pointer"
                >
                  {aiAccess.allowed ? <Sparkles className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                  <span>سؤال الكوتش عن تفاصيل إضافية</span>
                  {!aiAccess.allowed && (
                    <span className="px-1.5 py-0.2 rounded bg-black/30 text-amber-200 text-[10px] font-black">Pro</span>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* THE 5 EGYPTIAN ALTERNATIVES SHOWCASE (MANDATORY 5 ITEMS PER MEAL) */}
          <div className="p-6 rounded-3xl bg-[#111114] border border-white/[0.08] shadow-xl space-y-5">
            {/* Header of 5 Alternatives */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xl">🍲</span>
                  <h3 className="text-base font-black text-[#F8F7F4]">
                    الـ 5 اقتراحات المصرية البديلة لوجبة {getMealCategoryArabic()}
                  </h3>
                  <span className="px-2.5 py-0.5 rounded-lg bg-red-500/15 text-red-300 text-xs font-bold border border-red-500/30">
                    5 بدائل محسوبة
                  </span>
                </div>
                <p className="text-xs text-stone-400 mt-1">
                  اختر أي بديل من الـ 5 التالية لتشاهد المكونات وطريقة العمل في 3 خطوات وقيم الماكروز:
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {!fullAlternativesAccess.allowed && (
                  <button
                    type="button"
                    onClick={() => onRequireUpgrade?.(fullAlternativesAccess.reason)}
                    className="px-3 py-2 rounded-xl bg-orange-500/15 hover:bg-orange-500/25 text-orange-300 text-xs font-bold flex items-center gap-1.5 border border-orange-500/35 transition cursor-pointer"
                  >
                    <Crown className="w-3.5 h-3.5" />
                    <span>مفتوح {maxUnlockedAlternatives} من 5 (افتح الكل بـ Pro)</span>
                  </button>
                )}
                <button
                  onClick={() => {
                    const poolSize = Math.min(maxUnlockedAlternatives, current5Alternatives.length) || 1;
                    setSelectedAlternativeIndex((prev) => (prev + 1) % poolSize);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-orange-600/20 to-red-600/20 hover:from-orange-600 hover:to-red-600 text-xs font-bold text-orange-300 hover:text-white flex items-center gap-1.5 border border-orange-500/35 transition cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>
                    البديل التالي ({selectedAlternativeIndex + 1} من {Math.min(maxUnlockedAlternatives, current5Alternatives.length)})
                  </span>
                </button>
              </div>
            </div>

            {/* 5-Option Interactive Selector Tabs */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {current5Alternatives.map((alt, idx) => {
                const isUnlocked = isMealAlternativeUnlocked(effectiveTier, idx);
                const isSelected = selectedAlternativeIndex === idx && isUnlocked;
                return (
                  <button
                    key={alt.id}
                    type="button"
                    onClick={() => {
                      if (!isUnlocked) {
                        onRequireUpgrade?.(fullAlternativesAccess.reason);
                        return;
                      }
                      setSelectedAlternativeIndex(idx);
                      setShowAllAlternativesGrid(false);
                    }}
                    className={`p-3 rounded-2xl text-right transition border duration-200 relative cursor-pointer ${
                      !isUnlocked
                        ? 'bg-[#0B0B0E]/70 border-white/[0.06] text-stone-500 hover:border-orange-500/40 opacity-80'
                        : isSelected
                        ? 'bg-gradient-to-b from-red-600/25 to-orange-600/15 border-orange-500 text-white shadow-[0_4px_18px_rgba(163,230,53,0.2)]'
                        : 'bg-[#0B0B0E] border-white/[0.07] text-stone-400 hover:text-stone-200 hover:border-orange-500/30'
                    }`}
                  >
                    {ALT_MEAL_IMAGES[alt.id] && (
                      <img src={ALT_MEAL_IMAGES[alt.id]} alt={alt.name} className={`w-full h-16 object-cover rounded-lg mb-2 ${!isUnlocked ? 'blur-md scale-105' : ''}`} loading="lazy" />
                    )}
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className={`w-5 h-5 rounded-full text-[11px] font-black flex items-center justify-center border ${
                        !isUnlocked
                          ? 'bg-orange-500/15 text-orange-400 border-orange-500/35'
                          : isSelected
                          ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white border-orange-400'
                          : 'bg-[#18181D] text-stone-400 border-white/10'
                      }`}>
                        {!isUnlocked ? <Lock className="w-3 h-3" /> : idx + 1}
                      </span>
                      {!isUnlocked ? (
                        <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-orange-500/20 text-orange-300 border border-orange-500/35">
                          Pro
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold text-orange-400 font-mono tabular-nums">
                          {alt.calories} سعرة
                        </span>
                      )}
                    </div>

                    <div className={`text-xs font-bold line-clamp-2 leading-snug ${!isUnlocked ? 'text-stone-400 blur-sm select-none' : 'text-[#F8F7F4]'}`}>
                      {alt.name}
                    </div>

                    <div className={`text-[10px] font-semibold mt-1 ${!isUnlocked ? 'text-stone-500' : 'text-red-400'}`}>
                      {!isUnlocked ? 'افتح بباقة Pro 🔒' : `${alt.protein}g بروتين`}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* VIEW MODE A: SINGLE DETAILED ACTIVE ALTERNATIVE CARD */}
            {!showAllAlternativesGrid && activeAlternative && (
              <div className="p-6 rounded-2xl bg-[#0B0B0E] border border-white/[0.08] space-y-5 animate-fadeIn">
                {/* Title & Tier Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-0.5 rounded-lg bg-red-600/20 text-red-300 font-bold text-xs border border-red-500/30">
                        اقتراح {selectedAlternativeIndex + 1} من 5
                      </span>
                      <span className={`px-2.5 py-0.5 rounded-lg text-xs font-bold border ${getCategoryCalorieDescription().badgeColor}`}>
                        {activeAlternative.calorieTier}
                      </span>
                    </div>
                    <h4 className="text-lg sm:text-xl font-black text-[#F8F7F4]">
                      {activeAlternative.name}
                    </h4>
                  </div>

                  <div className="flex items-center gap-3 text-xs text-stone-400 bg-[#141418] px-3.5 py-2 rounded-xl border border-white/[0.08]">
                    <div className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-stone-400" />
                      <span>{activeAlternative.prepTime}</span>
                    </div>
                    <span>•</span>
                    <div className="flex items-center gap-1 text-orange-400 font-bold">
                      <DollarSign className="w-3.5 h-3.5" />
                      <span>~{activeAlternative.budgetEst}</span>
                    </div>
                  </div>
                </div>

                {ALT_MEAL_IMAGES[activeAlternative.id] && (
                  <img src={ALT_MEAL_IMAGES[activeAlternative.id]} alt={activeAlternative.name} className="w-full h-48 object-cover rounded-2xl" loading="lazy" />
                )}

                {/* Macro Breakdown */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                  <div className="p-3 rounded-xl bg-[#111114] border border-orange-500/25">
                    <span className="text-[11px] text-stone-400 block mb-0.5">السعرات</span>
                    <strong className="text-lg font-black text-orange-400 font-mono tabular-nums">{activeAlternative.calories}</strong>
                    <span className="text-[10px] text-stone-500 block">kcal</span>
                  </div>
                  <div className="p-3 rounded-xl bg-[#111114] border border-red-500/25">
                    <span className="text-[11px] text-stone-400 block mb-0.5">البروتين</span>
                    <strong className="text-lg font-black text-red-400 font-mono tabular-nums">{activeAlternative.protein}g</strong>
                    <span className="text-[10px] text-stone-500 block">بناء عضلات</span>
                  </div>
                  <div className="p-3 rounded-xl bg-[#111114] border border-amber-500/25">
                    <span className="text-[11px] text-stone-400 block mb-0.5">النشويات</span>
                    <strong className="text-lg font-black text-amber-300 font-mono tabular-nums">{activeAlternative.carbs}g</strong>
                    <span className="text-[10px] text-stone-500 block">طاقة نظيفة</span>
                  </div>
                  <div className="p-3 rounded-xl bg-[#111114] border border-white/[0.08]">
                    <span className="text-[11px] text-stone-400 block mb-0.5">الدهون</span>
                    <strong className="text-lg font-black text-stone-200 font-mono tabular-nums">{activeAlternative.fats}g</strong>
                    <span className="text-[10px] text-stone-500 block">صحية للمفاصل</span>
                  </div>
                </div>

                {/* 2-Columns: Ingredients and 3 Steps */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Ingredients */}
                  <div className="p-4 rounded-2xl bg-[#111114] border border-white/[0.07] space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-orange-400">
                      <span>🥗</span>
                      <span>المكونات الدقيقة من بيتك المصري:</span>
                    </div>
                    <ul className="space-y-1.5 text-xs text-stone-300">
                      {activeAlternative.ingredients.map((ing, i) => (
                        <li key={i} className="flex items-center gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-orange-500 shrink-0" />
                          <span>{ing}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* 3 Preparation Steps */}
                  <div className="p-4 rounded-2xl bg-[#111114] border border-white/[0.07] space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-red-400">
                      <span>👨‍🍳</span>
                      <span>طريقة التحضير في 3 خطوات سريعة:</span>
                    </div>
                    <ol className="space-y-2 text-xs text-stone-300">
                      {activeAlternative.steps.map((step, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="w-5 h-5 rounded-full bg-red-500/15 text-red-300 font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5 border border-red-500/30">
                            {i + 1}
                          </span>
                          <span className="leading-relaxed">{step}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>

                {/* Why Fit & Nutrition Secret Box */}
                <div className="p-3.5 rounded-2xl bg-orange-950/20 border border-orange-500/25 flex items-start gap-3">
                  <span className="text-lg">💡</span>
                  <div className="text-xs">
                    <span className="font-bold text-orange-400 block mb-0.5">سر الطعم وميزة الدايت:</span>
                    <span className="text-stone-300 leading-relaxed">{activeAlternative.whyFit}</span>
                  </div>
                </div>

                {/* Action Row */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onAskCoach(`عاوز أعرف طريقة عمل "${activeAlternative.name}" مع نصائح لتقليل تكلفتها أو زيادة البروتين فيها لوزني ${userStats.weightKg} كجم.`, 'سؤال عن البديل المصري')}
                      className="px-4 py-2 rounded-xl bg-[#16161B] hover:bg-[#221916] text-xs font-bold text-orange-300 border border-orange-500/35 flex items-center gap-1.5 transition cursor-pointer"
                    >
                      {aiAccess.allowed ? <Sparkles className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                      <span>سؤال الكوتش عن هذا البديل</span>
                      {!aiAccess.allowed && (
                        <span className="px-1.5 py-0.2 rounded bg-orange-500/20 text-orange-200 text-[10px] font-black">Pro</span>
                      )}
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const poolSize = Math.min(maxUnlockedAlternatives, current5Alternatives.length) || 1;
                        setSelectedAlternativeIndex((prev) => (prev + 1) % poolSize);
                      }}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-red-600 to-orange-500 hover:from-red-500 hover:to-orange-400 text-white font-black text-xs flex items-center gap-1.5 shadow-md transition cursor-pointer"
                    >
                      <span>الانتقال للاقتراح التالي 🔄</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* VIEW MODE B: ALL 5 ALTERNATIVES SIDE BY SIDE COMPARISON GRID */}
            {showAllAlternativesGrid && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-fadeIn">
                {current5Alternatives.map((alt, idx) => (
                  <button
                    key={alt.id}
                    type="button"
                    onClick={() => {
                      setSelectedAlternativeIndex(idx);
                      setShowAllAlternativesGrid(false);
                    }}
                    className={`text-right cursor-pointer p-4 rounded-2xl border transition duration-200 flex flex-col justify-between space-y-3 ${
                      selectedAlternativeIndex === idx
                        ? 'bg-[#0B0B0E] border-orange-500 shadow-[0_6px_22px_rgba(163,230,53,0.18)] ring-1 ring-orange-500/40'
                        : 'bg-[#0B0B0E] border-white/[0.07] hover:border-orange-500/35'
                    }`}
                  >
                    <div className="w-full">
                      <div className="flex items-center justify-between gap-1 mb-2">
                        <span className="text-xs font-bold text-red-400">
                          اقتراح {idx + 1} من 5
                        </span>
                        <span className="text-[11px] font-mono tabular-nums text-orange-400 font-bold">
                          {alt.calories} سعرة
                        </span>
                      </div>

                      <h5 className="text-sm font-bold text-[#F8F7F4] mb-2 leading-snug">
                        {alt.name}
                      </h5>

                      <div className="grid grid-cols-3 gap-1 p-2 rounded-xl bg-[#111114] border border-white/[0.06] text-center text-[10px] mb-2 font-mono tabular-nums">
                        <div>
                          <span className="text-stone-400 block text-[9px] font-sans">بروتين</span>
                          <strong className="text-red-400">{alt.protein}g</strong>
                        </div>
                        <div>
                          <span className="text-stone-400 block text-[9px] font-sans">نشويات</span>
                          <strong className="text-amber-300">{alt.carbs}g</strong>
                        </div>
                        <div>
                          <span className="text-stone-400 block text-[9px] font-sans">دهون</span>
                          <strong className="text-stone-200">{alt.fats}g</strong>
                        </div>
                      </div>

                      <p className="text-[11px] text-stone-400 line-clamp-2">
                        {alt.whyFit}
                      </p>
                    </div>

                    <div className="w-full pt-2 border-t border-white/[0.06] flex items-center justify-between text-[11px]">
                      <span className="text-stone-400">{alt.prepTime} · ~{alt.budgetEst}</span>
                      <span className="text-orange-400 font-bold">عرض التفاصيل كاملة ←</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* List of at least 6 food options */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-stone-400 px-1 flex-wrap gap-2">
              <span>خيارات {getMealCategoryArabic()} الصحية المتاحة ({currentOptions.length} أصناف):</span>
              <span className="text-orange-400 font-bold">اختر صنفين أو 3 لتكوين وجبتك المتكاملة</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {currentOptions.map((food, idx) => {
                const isLocked = idx >= maxUnlockedMeals;
                const requiredTier = requiredTierForIndex(idx, 2, 5);
                return (
                <div
                  key={food.id}
                  onClick={isLocked ? () => onRequireUpgrade?.(`هذه الوجبة متاحة في باقة ${requiredTier === 'vip' ? 'VIP النخبة' : 'Pro الاحترافية'}. باقتك الحالية تفتح أول ${maxUnlockedMeals} وجبات في كل قسم.`) : undefined}
                  className={`rounded-2xl bg-[#111114] border border-white/[0.08] hover:border-orange-500/40 transition duration-300 shadow-md flex flex-col justify-between group overflow-hidden ${isLocked ? 'cursor-pointer' : ''}`}
                >
                  <div className="relative overflow-hidden">
                  <img
                    src={FOOD_ITEM_IMAGES[food.id] || MEAL_HERO_IMAGES[selectedMealCategory]}
                    alt={food.name}
                    className={`w-full h-32 object-cover ${isLocked ? 'blur-md scale-110' : ''}`}
                    loading="lazy"
                  />
                  {isLocked && (
                    <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-black/65 text-orange-300 border border-orange-500/50 text-[10px] font-black backdrop-blur-sm">
                      <Lock className="w-3 h-3" />
                      {requiredTier === 'vip' ? 'VIP' : 'Pro'}
                    </span>
                  )}
                  </div>
                  <div className="p-5 flex flex-col justify-between flex-1">
                  <div>
                    {/* Header */}
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-lg bg-red-600/20 text-red-300 text-xs font-black flex items-center justify-center border border-red-500/30">
                          {idx + 1}
                        </span>
                        <h4 className={`text-sm font-bold text-[#F8F7F4] group-hover:text-orange-300 transition ${isLocked ? 'blur-sm select-none' : ''}`}>
                          {food.name}
                        </h4>
                      </div>
                    </div>

                    <div className={`text-[11px] text-stone-400 mb-2 ${isLocked ? 'blur-sm select-none' : ''}`}>
                      الكمية المقترحة: <strong className="text-stone-200">{food.portion}</strong>
                    </div>

                    {/* Macro summary */}
                    <div className={`grid grid-cols-4 gap-1 p-2 rounded-xl bg-[#0B0B0E] border border-white/[0.06] text-center text-[10px] mb-3 ${isLocked ? 'blur-sm select-none' : ''}`}>
                      <div>
                        <span className="text-stone-500 block">سعرات</span>
                        <strong className="text-orange-400 font-mono tabular-nums">{food.calories}</strong>
                      </div>
                      <div>
                        <span className="text-stone-500 block">بروتين</span>
                        <strong className="text-red-400 font-mono tabular-nums">{food.protein}g</strong>
                      </div>
                      <div>
                        <span className="text-stone-500 block">كارب</span>
                        <strong className="text-amber-300 font-mono tabular-nums">{food.carbs}g</strong>
                      </div>
                      <div>
                        <span className="text-stone-500 block">دهون</span>
                        <strong className="text-stone-300 font-mono tabular-nums">{food.fats}g</strong>
                      </div>
                    </div>

                    <p className={`text-xs text-stone-400 leading-relaxed ${isLocked ? 'blur-sm select-none' : ''}`}>{food.notes}</p>
                    {isLocked && (
                      <div className="mt-3 text-[11px] font-black text-orange-300">افتح بباقة {requiredTier === 'vip' ? 'VIP' : 'Pro'} 🔒</div>
                    )}
                  </div>

                  {food.badge && !isLocked && (
                    <div className="mt-3 pt-2 border-t border-white/[0.07] flex items-center justify-between text-[11px]">
                      <span className="text-orange-400 font-semibold">{food.badge}</span>
                      <button
                        onClick={() => onAskCoach(`قولي إيه أفضل بديل مصري لـ "${food.name}" بنفس السعرات والبروتين؟`, 'بديل صنف')}
                        className="inline-flex items-center gap-1 text-stone-400 hover:text-orange-300 text-[10px] font-bold transition cursor-pointer"
                      >
                        {!aiAccess.allowed && <Lock className="w-2.5 h-2.5 text-amber-400" />}
                        <span>طلب بديل للصنف</span>
                      </button>
                    </div>
                  )}
                  </div>
                </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MACRO CALCULATOR (Pro & VIP only) */}
      {activeSubTab === 'calculator' && !calculatorAccess.allowed && (
        <div className="max-w-xl mx-auto p-6 sm:p-10 rounded-3xl bg-gradient-to-br from-[#181113] via-[#111115] to-[#0B0B0E] border border-orange-500/35 shadow-[0_20px_60px_rgba(0,0,0,0.7)] text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-red-600 to-orange-500 flex items-center justify-center mx-auto shadow-[0_10px_30px_rgba(101,163,13,0.4)] border border-orange-300/30">
            <Lock className="w-7 h-7 text-white" />
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-orange-500/15 border border-orange-500/35 text-orange-300 text-xs font-black">
            <Crown className="w-3.5 h-3.5" />
            <span>ميزة حصرية لباقة Pro الاحترافية و VIP النخبة</span>
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-[#F8F7F4]">حاسبة الماكروز والسعرات التفاعلية</h3>
          <p className="text-xs sm:text-sm text-stone-400 max-w-xl mx-auto leading-relaxed">{calculatorAccess.reason}</p>
          <div className="pt-2">
            <button type="button" onClick={() => onRequireUpgrade?.(calculatorAccess.reason)} className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-red-600 via-orange-600 to-amber-500 hover:from-red-500 hover:to-amber-400 text-white font-black text-sm shadow-[0_8px_28px_rgba(132,204,22,0.4)] transition cursor-pointer">
              <Crown className="w-4 h-4" />
              <span>ترقية إلى باقة Pro لفتح الحاسبة</span>
            </button>
          </div>
        </div>
      )}
      {activeSubTab === 'calculator' && calculatorAccess.allowed && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-2xl bg-[#111114] border border-orange-500/30 shadow-md">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-stone-400">السعرات اليومية المستهدفة</span>
                <Flame className="w-5 h-5 text-orange-400" />
              </div>
              <div className="text-3xl font-black text-[#F8F7F4] font-mono tabular-nums">{targets.calories}</div>
              <div className="text-[11px] text-orange-400/90 mt-1 font-mono">
                BMR: {targets.bmr} · TDEE: {targets.tdee} kcal
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-[#111114] border border-red-500/30 shadow-md">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-stone-400">البروتين اليومي الصافي</span>
                <span className="text-lg">🥩</span>
              </div>
              <div className="text-3xl font-black text-red-400 font-mono tabular-nums">{targets.proteinGrams} <span className="text-sm font-normal text-stone-400 font-sans">جم</span></div>
              <div className="text-[11px] text-stone-400 mt-1">
                {(targets.proteinGrams * 4)} سعرة (~{Math.round(((targets.proteinGrams * 4) / targets.calories) * 100)}% من طعامك)
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-[#111114] border border-amber-500/30 shadow-md">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-stone-400">الكربوهيدرات (النشويات)</span>
                <span className="text-lg">🍚</span>
              </div>
              <div className="text-3xl font-black text-amber-300 font-mono tabular-nums">{targets.carbsGrams} <span className="text-sm font-normal text-stone-400 font-sans">جم</span></div>
              <div className="text-[11px] text-stone-400 mt-1">طاقة من الشوفان والعيش والأرز والبطاطس</div>
            </div>

            <div className="p-5 rounded-2xl bg-[#111114] border border-white/[0.08] shadow-md">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-stone-400">الدهون الصحية</span>
                <span className="text-lg">🫒</span>
              </div>
              <div className="text-3xl font-black text-stone-200 font-mono tabular-nums">{targets.fatsGrams} <span className="text-sm font-normal text-stone-400 font-sans">جم</span></div>
              <div className="text-[11px] text-stone-400 mt-1">زيت زيتون، صفار بيض، فول سوداني</div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-5 rounded-2xl bg-[#111114] border border-white/[0.08] flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-orange-500/15 border border-orange-500/30 flex items-center justify-center text-orange-400 shrink-0">
                <Droplet className="w-6 h-6" />
              </div>
              <div>
                <div className="text-xs text-stone-400 font-bold">احتياج الماء اليومي الموصى به</div>
                <div className="text-xl font-bold text-[#F8F7F4]">{targets.waterLiters} لتر يومياً</div>
                <div className="text-[11px] text-stone-400">ضروري لحرق الدهون، الهضم السليم، ومنع احتباس السوائل.</div>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-[#111114] border border-white/[0.08] flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-red-500/15 border border-red-500/30 flex items-center justify-center text-red-400 shrink-0">
                <Heart className="w-6 h-6" />
              </div>
              <div>
                <div className="text-xs text-stone-400 font-bold">مؤشر كتلة الجسم (BMI)</div>
                <div className="text-xl font-bold text-[#F8F7F4]">
                  {targets.bmi} <span className="text-xs font-semibold text-orange-400">({targets.bmiCategory})</span>
                </div>
                <div className="text-[11px] text-stone-400">الهدف الحالي: {formatGoalLabel(userStats.goal)}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: GROCERY CHECKLIST */}
      {activeSubTab === 'grocery' && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-[#111114] border border-white/[0.08] flex items-center justify-between flex-wrap gap-4">
            <div>
              <h3 className="text-base font-bold text-[#F8F7F4]">قايمة مشتريات وسوق الأسبوع المصري</h3>
              <p className="text-xs text-stone-400">اضغط على أي صنف لتعليمه كمشترى أثناء التسوق بالسوق أو السوبرماركت.</p>
            </div>
            <div className="text-xs bg-[#0B0B0E] px-3.5 py-2 rounded-xl border border-white/[0.08]">
              <span className="text-stone-400">تم شراء: </span>
              <strong className="text-orange-400 font-bold font-mono tabular-nums">{purchasedIds.size} من {groceries.length}</strong>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {groceries.map((item) => {
              const isDone = purchasedIds.has(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleGrocery(item.id)}
                  className={`text-right cursor-pointer p-3.5 rounded-xl border transition duration-200 flex items-start gap-3 select-none ${
                    isDone
                      ? 'bg-[#0B0B0E] border-white/[0.05] opacity-60'
                      : 'bg-[#111114] border-white/[0.08] hover:border-orange-500/40'
                  }`}
                >
                  <div className="pt-0.5 text-orange-400">
                    <CheckCircle2 className={`w-4 h-4 ${isDone ? 'text-orange-400 fill-orange-400/20' : 'text-stone-600'}`} />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-xs font-bold ${isDone ? 'line-through text-stone-500' : 'text-[#F8F7F4]'}`}>
                        {item.name}
                      </span>
                      <span className="text-[11px] font-mono text-orange-400">{item.amount}</span>
                    </div>
                    <div className="text-[10px] text-stone-400 mt-0.5">
                      {item.notes} · {item.category}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
      {/* Photo credits for CC BY / CC BY-SA food images */}
      <details className="text-[10px] text-stone-500 px-1">
        <summary className="cursor-pointer">مصادر صور الأكل وتراخيصها</summary>
        <ul className="mt-2 space-y-1" dir="ltr">
          {IMAGE_CREDITS.map((c) => (
            <li key={c.file}>{c.file} — {c.creator} ({c.licence}){c.source ? <> · <a className="underline" href={c.source} target="_blank" rel="noreferrer">source</a></> : null}</li>
          ))}
        </ul>
      </details>
    </div>
  );
};
