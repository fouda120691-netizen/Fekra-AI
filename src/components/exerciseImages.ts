/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Real stock photography of people training, matched to context (home vs
// gym) and to each specific exercise. Sources recorded in
// ~/workspace/fekra-ai/fixes/imagery2-provenance.json (mostly Pexels).
import heroGym from '../assets/images/hero-gym-people.jpg';
import heroHome from '../assets/images/hero-home-people.jpg';

import gymBenchPress from '../assets/images/people-gym-bench-press.jpg';
import gymLatPulldown from '../assets/images/people-gym-lat-pulldown.jpg';
import gymSquat from '../assets/images/people-gym-squat.jpg';
import gymDbRow from '../assets/images/people-gym-db-row.jpg';
import gymShoulderPress from '../assets/images/people-gym-shoulder-press.jpg';
import gymRdl from '../assets/images/people-gym-rdl.jpg';
import gymBicepCurl from '../assets/images/people-gym-bicep-curl.jpg';
import gymTricepPushdown from '../assets/images/people-gym-tricep-pushdown.jpg';
import gymLegPress from '../assets/images/people-gym-leg-press.jpg';
import gymCableCrunch from '../assets/images/people-gym-cable-crunch.jpg';

import homePushups from '../assets/images/people-home-pushups.jpg';
import homeSquats from '../assets/images/people-home-squats.jpg';
import homePlank from '../assets/images/people-home-plank.jpg';
import homeLunges from '../assets/images/people-home-lunges.jpg';
import homeChairDips from '../assets/images/people-home-chair-dips.jpg';
import homeSuperman from '../assets/images/people-home-superman.jpg';
import homeMountainClimbers from '../assets/images/people-home-mountain-climbers.jpg';
import homePikePushups from '../assets/images/people-home-pike-pushups.jpg';
import homeGluteBridge from '../assets/images/people-home-glute-bridge.jpg';
import homeBurpees from '../assets/images/people-home-burpees.jpg';

export const CATEGORY_HERO_IMAGES = {
  gym: heroGym,
  home: heroHome,
} as const;

export const EXERCISE_PEOPLE_IMAGES: Record<string, string> = {
  'gym-bench-press': gymBenchPress,
  'gym-lat-pulldown': gymLatPulldown,
  'gym-squat': gymSquat,
  'gym-db-row': gymDbRow,
  'gym-db-shoulder-press': gymShoulderPress,
  'gym-rdl': gymRdl,
  'gym-bicep-curl': gymBicepCurl,
  'gym-tricep-pushdown': gymTricepPushdown,
  'gym-leg-press': gymLegPress,
  'gym-cable-crunch': gymCableCrunch,
  'home-pushups': homePushups,
  'home-squats': homeSquats,
  'home-plank': homePlank,
  'home-lunges': homeLunges,
  'home-chair-dips': homeChairDips,
  'home-superman': homeSuperman,
  'home-mountain-climbers': homeMountainClimbers,
  'home-pike-pushups': homePikePushups,
  'home-glute-bridge': homeGluteBridge,
  'home-burpees': homeBurpees,
};
