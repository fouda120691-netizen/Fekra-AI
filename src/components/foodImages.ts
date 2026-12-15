/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Per-item food photography: every meal item shows a photo matching its
// written name. Free-licence sources (Wikimedia Commons / Openverse /
// Pexels) recorded in fixes/imagery3-provenance.json; CC BY/BY-SA credits
// are listed in src/data/image-credits.ts and shown in the nutrition page.

import hero_breakfast from '../assets/images/food-hero-breakfast.jpg';
import hero_lunch from '../assets/images/food-hero-lunch.jpg';
import hero_dinner from '../assets/images/food-hero-dinner.jpg';
import hero_snack from '../assets/images/food-hero-snack.jpg';
import hero_suhoor from '../assets/images/food-hero-suhoor.jpg';
import img_bf_1 from '../assets/images/food-bf-1.jpg';
import img_bf_2 from '../assets/images/food-bf-2.jpg';
import img_bf_3 from '../assets/images/food-bf-3.jpg';
import img_bf_4 from '../assets/images/food-bf-4.jpg';
import img_bf_5 from '../assets/images/food-bf-5.jpg';
import img_bf_6 from '../assets/images/food-bf-6.jpg';
import img_bf_7 from '../assets/images/food-bf-7.jpg';
import img_lu_1 from '../assets/images/food-lu-1.jpg';
import img_lu_2 from '../assets/images/food-lu-2.jpg';
import img_lu_3 from '../assets/images/food-lu-3.jpg';
import img_lu_4 from '../assets/images/food-lu-4.jpg';
import img_lu_5 from '../assets/images/food-lu-5.jpg';
import img_lu_6 from '../assets/images/food-lu-6.jpg';
import img_lu_7 from '../assets/images/food-lu-7.jpg';
import img_di_1 from '../assets/images/food-di-1.jpg';
import img_di_2 from '../assets/images/food-di-2.jpg';
import img_di_3 from '../assets/images/food-di-3.jpg';
import img_di_4 from '../assets/images/food-di-4.jpg';
import img_di_5 from '../assets/images/food-di-5.jpg';
import img_di_6 from '../assets/images/food-di-6.jpg';
import img_sn_1 from '../assets/images/food-sn-1.jpg';
import img_sn_2 from '../assets/images/food-sn-2.jpg';
import img_sn_3 from '../assets/images/food-sn-3.jpg';
import img_sn_4 from '../assets/images/food-sn-4.jpg';
import img_sn_5 from '../assets/images/food-sn-5.jpg';
import img_sn_6 from '../assets/images/food-sn-6.jpg';
import img_dish_1 from '../assets/images/food-dish-1.jpg';
import img_dish_2 from '../assets/images/food-dish-2.jpg';
import img_dish_3 from '../assets/images/food-dish-3.jpg';
import img_dish_4 from '../assets/images/food-dish-4.jpg';
import img_dish_5 from '../assets/images/food-dish-5.jpg';
import img_dish_6 from '../assets/images/food-dish-6.jpg';
import img_alt_bf_5 from '../assets/images/food-alt-bf-5.jpg';
import img_alt_lu_2 from '../assets/images/food-alt-lu-2.jpg';
import img_alt_lu_5 from '../assets/images/food-alt-lu-5.jpg';
import img_alt_di_1 from '../assets/images/food-alt-di-1.jpg';
import img_alt_di_2 from '../assets/images/food-alt-di-2.jpg';
import img_alt_di_4 from '../assets/images/food-alt-di-4.jpg';
import img_alt_di_5 from '../assets/images/food-alt-di-5.jpg';
import img_alt_sn_4 from '../assets/images/food-alt-sn-4.jpg';
import img_alt_sn_5 from '../assets/images/food-alt-sn-5.jpg';

export type MealCategoryId = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export const MEAL_HERO_IMAGES: Record<MealCategoryId, string> = {
  breakfast: hero_breakfast,
  lunch: hero_lunch,
  dinner: hero_dinner,
  snack: hero_snack,
};

export const SUHOOR_HERO_IMAGE = hero_suhoor;

/** Dedicated matching photo per food item id (src/data/nutrition-data.ts). */
export const FOOD_ITEM_IMAGES: Record<string, string> = {
  'bf-1': img_bf_1,
  'bf-2': img_bf_2,
  'bf-3': img_bf_3,
  'bf-4': img_bf_4,
  'bf-5': img_bf_5,
  'bf-6': img_bf_6,
  'bf-7': img_bf_7,
  'lu-1': img_lu_1,
  'lu-2': img_lu_2,
  'lu-3': img_lu_3,
  'lu-4': img_lu_4,
  'lu-5': img_lu_5,
  'lu-6': img_lu_6,
  'lu-7': img_lu_7,
  'di-1': img_di_1,
  'di-2': img_di_2,
  'di-3': img_di_3,
  'di-4': img_di_4,
  'di-5': img_di_5,
  'di-6': img_di_6,
  'sn-1': img_sn_1,
  'sn-2': img_sn_2,
  'sn-3': img_sn_3,
  'sn-4': img_sn_4,
  'sn-5': img_sn_5,
  'sn-6': img_sn_6,
  'dish-1': img_dish_1,
  'dish-2': img_dish_2,
  'dish-3': img_dish_3,
  'dish-4': img_dish_4,
  'dish-5': img_dish_5,
  'dish-6': img_dish_6,
};

/** Matching photo per Egyptian alternative meal id. */
export const ALT_MEAL_IMAGES: Record<string, string> = {
  'alt-bf-1': img_dish_3,
  'alt-bf-2': img_bf_1,
  'alt-bf-3': img_bf_3,
  'alt-bf-4': img_bf_2,
  'alt-bf-5': img_alt_bf_5,
  'alt-lu-1': img_dish_6,
  'alt-lu-2': img_alt_lu_2,
  'alt-lu-3': img_dish_4,
  'alt-lu-4': img_lu_7,
  'alt-lu-5': img_alt_lu_5,
  'alt-di-1': img_alt_di_1,
  'alt-di-2': img_alt_di_2,
  'alt-di-3': img_di_4,
  'alt-di-4': img_alt_di_4,
  'alt-di-5': img_alt_di_5,
  'alt-sn-1': img_sn_3,
  'alt-sn-2': img_dish_5,
  'alt-sn-3': img_sn_5,
  'alt-sn-4': img_alt_sn_4,
  'alt-sn-5': img_alt_sn_5,
};
