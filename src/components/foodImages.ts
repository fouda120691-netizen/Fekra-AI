/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Realistic food photography for the nutrition section: one hero per meal
// category (incl. Ramadan suhoor) plus per-item photos for snacks and
// signature dishes. Generated via Pollinations (free); items without a
// dedicated photo fall back to their category hero.
import heroBreakfast from '../assets/images/food-hero-breakfast.jpg';
import heroLunch from '../assets/images/food-hero-lunch.jpg';
import heroDinner from '../assets/images/food-hero-dinner.jpg';
import heroSnack from '../assets/images/food-hero-snack.jpg';
import heroSuhoor from '../assets/images/food-hero-suhoor.jpg';

import snApple from '../assets/images/food-sn-apple.jpg';
import snPeanuts from '../assets/images/food-sn-peanuts.jpg';
import snLupini from '../assets/images/food-sn-lupini.jpg';
import snYogurt from '../assets/images/food-sn-yogurt.jpg';
import snPopcorn from '../assets/images/food-sn-popcorn.jpg';
import snGreenTea from '../assets/images/food-sn-greentea.jpg';

import bfFoul from '../assets/images/food-bf-foul.jpg';
import bfOmelette from '../assets/images/food-bf-omelette.jpg';
import bfOats from '../assets/images/food-bf-oats.jpg';
import luChicken from '../assets/images/food-lu-chicken.jpg';
import luKofta from '../assets/images/food-lu-kofta.jpg';
import luFish from '../assets/images/food-lu-fish.jpg';
import diYogurtSalad from '../assets/images/food-di-yogurt-salad.jpg';
import diLentilSoup from '../assets/images/food-di-lentil-soup.jpg';

export type MealCategoryId = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export const MEAL_HERO_IMAGES: Record<MealCategoryId, string> = {
  breakfast: heroBreakfast,
  lunch: heroLunch,
  dinner: heroDinner,
  snack: heroSnack,
};

export const SUHOOR_HERO_IMAGE = heroSuhoor;

/** Dedicated photo per food item id (src/data/nutrition-data.ts). */
export const FOOD_ITEM_IMAGES: Record<string, string> = {
  'bf-1': bfFoul,
  'bf-5': bfOmelette,
  'bf-7': bfOats,
  'lu-1': luChicken,
  'lu-6': luKofta,
  'lu-7': luFish,
  'di-3': diYogurtSalad,
  'di-4': diLentilSoup,
  'sn-1': snApple,
  'sn-2': snPeanuts,
  'sn-3': snLupini,
  'sn-4': snYogurt,
  'sn-5': snPopcorn,
  'sn-6': snGreenTea,
};
