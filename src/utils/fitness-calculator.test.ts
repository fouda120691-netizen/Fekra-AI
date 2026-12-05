import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateBMR,
  getActivityMultiplier,
  calculateBMI,
  calculateNutritionTargets,
  calculateOneRepMax,
  type UserStats
} from './fitness-calculator.ts';

test('calculateBMR calculates correct male and female values', () => {
  // Male: 25yo, 80kg, 180cm -> 10*80 + 6.25*180 - 5*25 + 5 = 800 + 1125 - 125 + 5 = 1805
  const bmrMale = calculateBMR(25, 80, 180, 'male');
  assert.equal(bmrMale, 1805);

  // Female: 30yo, 60kg, 165cm -> 10*60 + 6.25*165 - 5*30 - 161 = 600 + 1031.25 - 150 - 161 = 1320
  const bmrFemale = calculateBMR(30, 60, 165, 'female');
  assert.equal(bmrFemale, 1320);
});

test('getActivityMultiplier returns correct standard factors', () => {
  assert.equal(getActivityMultiplier('sedentary'), 1.2);
  assert.equal(getActivityMultiplier('moderate'), 1.55);
  assert.equal(getActivityMultiplier('very_active'), 1.9);
});

test('calculateBMI categorizes BMI properly', () => {
  const normal = calculateBMI(70, 175);
  assert.equal(normal.bmi, 22.9);
  assert.equal(normal.category, 'وزن مثالي متناسق');

  const overweight = calculateBMI(90, 175);
  assert.equal(overweight.bmi, 29.4);
  assert.equal(overweight.category, 'وزن زائد خفيف');
});

test('calculateNutritionTargets computes deficit and protein target for fat loss', () => {
  const stats: UserStats = {
    age: 28,
    weightKg: 85,
    heightCm: 178,
    gender: 'male',
    activityLevel: 'moderate',
    goal: 'fat_loss',
  };

  const targets = calculateNutritionTargets(stats);
  // BMR: 10*85 + 6.25*178 - 5*28 + 5 = 850 + 1112.5 - 140 + 5 = 1828
  assert.equal(targets.bmr, 1828);
  // TDEE: 1828 * 1.55 = 2833
  assert.equal(targets.tdee, 2833);
  // Deficit should reduce calories
  assert.ok(targets.calories < targets.tdee);
  // Protein: 85 * 2.0 = 170g
  assert.equal(targets.proteinGrams, 170);
  assert.ok(targets.fatsGrams > 0);
  assert.ok(targets.carbsGrams > 0);
  assert.ok(targets.waterLiters >= 3.0);
});

test('calculateOneRepMax estimates 1RM using Epley formula', () => {
  assert.equal(calculateOneRepMax(100, 1), 100);
  // 100 * (1 + 10/30) = 133
  assert.equal(calculateOneRepMax(100, 10), 133);
});
