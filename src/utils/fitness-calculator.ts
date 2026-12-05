/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type Gender = 'male' | 'female';
export type Goal = 'fat_loss' | 'muscle_gain' | 'fitness' | 'recomp';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';

export interface UserStats {
  age: number;
  weightKg: number;
  heightCm: number;
  gender: Gender;
  activityLevel: ActivityLevel;
  goal: Goal;
}

export interface MacroBreakdown {
  calories: number;
  bmr: number;
  tdee: number;
  proteinGrams: number;
  carbsGrams: number;
  fatsGrams: number;
  waterLiters: number;
  bmi: number;
  bmiCategory: string;
}

/**
 * Calculates Basal Metabolic Rate using Mifflin-St Jeor equation.
 */
export function calculateBMR(age: number, weightKg: number, heightCm: number, gender: Gender): number {
  if (age <= 0 || weightKg <= 0 || heightCm <= 0) return 0;
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return Math.round(gender === 'male' ? base + 5 : base - 161);
}

/**
 * Returns activity factor for Total Daily Energy Expenditure.
 */
export function getActivityMultiplier(level: ActivityLevel): number {
  switch (level) {
    case 'sedentary':
      return 1.2;
    case 'light':
      return 1.375;
    case 'moderate':
      return 1.55;
    case 'active':
      return 1.725;
    case 'very_active':
      return 1.9;
    default:
      return 1.2;
  }
}

/**
 * Calculates BMI (Body Mass Index) and Arabic category label.
 */
export function calculateBMI(weightKg: number, heightCm: number): { bmi: number; category: string } {
  if (weightKg <= 0 || heightCm <= 0) return { bmi: 0, category: 'غير معروف' };
  const heightM = heightCm / 100;
  const bmi = Number((weightKg / (heightM * heightM)).toFixed(1));
  let category = 'وزن مثالي';
  if (bmi < 18.5) category = 'نحافة';
  else if (bmi < 25) category = 'وزن مثالي متناسق';
  else if (bmi < 30) category = 'وزن زائد خفيف';
  else category = 'سمنة تحتاج لتنظيم';
  return { bmi, category };
}

/**
 * Calculates target calories and macronutrients based on user profile and fitness goal.
 */
export function calculateNutritionTargets(stats: UserStats): MacroBreakdown {
  const bmr = calculateBMR(stats.age, stats.weightKg, stats.heightCm, stats.gender);
  const tdee = Math.round(bmr * getActivityMultiplier(stats.activityLevel));

  let calorieAdjustment = 0;
  let proteinMultiplier = 1.8; // grams per kg

  switch (stats.goal) {
    case 'fat_loss':
      // Deficit around 20% or 450 kcal
      calorieAdjustment = -Math.min(500, Math.round(tdee * 0.2));
      proteinMultiplier = 2.0; // Higher protein to spare lean muscle
      break;
    case 'muscle_gain':
      // Surplus 300 kcal
      calorieAdjustment = 350;
      proteinMultiplier = 1.9;
      break;
    case 'recomp':
      calorieAdjustment = -150;
      proteinMultiplier = 2.1;
      break;
    case 'fitness':
    default:
      calorieAdjustment = 0;
      proteinMultiplier = 1.7;
      break;
  }

  const targetCalories = Math.max(1200, tdee + calorieAdjustment);

  // Protein: grams & calories (4 kcal/g)
  const proteinGrams = Math.round(stats.weightKg * proteinMultiplier);
  const proteinCalories = proteinGrams * 4;

  // Fats: around 25% of target calories (9 kcal/g)
  const fatCalories = targetCalories * 0.25;
  const fatsGrams = Math.round(fatCalories / 9);

  // Remaining calories go to carbs (4 kcal/g)
  const remainingCalories = Math.max(0, targetCalories - (proteinCalories + fatCalories));
  const carbsGrams = Math.round(remainingCalories / 4);

  // Water intake: ~35ml per kg + 0.5L for training
  const waterLiters = Number(((stats.weightKg * 35) / 1000 + 0.5).toFixed(1));

  const { bmi, category } = calculateBMI(stats.weightKg, stats.heightCm);

  return {
    calories: targetCalories,
    bmr,
    tdee,
    proteinGrams,
    carbsGrams,
    fatsGrams,
    waterLiters,
    bmi,
    bmiCategory: category,
  };
}

/**
 * Calculates 1RM estimate using Epley formula.
 */
export function calculateOneRepMax(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return weightKg;
  return Math.round(weightKg * (1 + reps / 30));
}

/**
 * Formats goal name to Arabic.
 */
export function formatGoalLabel(goal: Goal): string {
  switch (goal) {
    case 'fat_loss':
      return 'تخسيس وحرق دهون';
    case 'muscle_gain':
      return 'تضخيم وبناء عضلات';
    case 'recomp':
      return 'إعادة تشكيل الجسم (خسارة دهون وبناء عضل)';
    case 'fitness':
    default:
      return 'لياقة عامة وصحة ورشاقة';
  }
}
