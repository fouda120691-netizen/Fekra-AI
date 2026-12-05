/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Dumbbell } from 'lucide-react';

// 10 Gym 3D Iconic Exercise Renders
import gymBenchPress from '../assets/images/gym_bench_press_1795315998321.jpg';
import gymLatPulldown from '../assets/images/gym_lat_pulldown_1795316000979.jpg';
import gymBarbellSquat from '../assets/images/gym_barbell_squat_1795315996182.jpg';
import gymDumbbellRow from '../assets/images/gym_dumbbell_row_1795315996404.jpg';
import gymShoulderPress from '../assets/images/gym_shoulder_press_1795315997549.jpg';
import gymRomanianDeadlift from '../assets/images/gym_romanian_deadlift_1795315996655.jpg';
import gymBicepCurl from '../assets/images/gym_bicep_curl_1795315997757.jpg';
import gymTricepPushdown from '../assets/images/gym_tricep_pushdown_1795315996102.jpg';
import gymLegPress from '../assets/images/gym_leg_press_1795315997509.jpg';
import gymCableCrunch from '../assets/images/gym_cable_crunch_1795315997989.jpg';

// 10 Home 3D Iconic Exercise Renders
import homeClassicPushups from '../assets/images/home_classic_pushups_1795315997989.jpg';
import homeAirSquat from '../assets/images/home_air_squat_1795316010314.jpg';
import homeForearmPlank from '../assets/images/home_forearm_plank_1795316597765.jpg';
import homeReverseLunges from '../assets/images/home_reverse_lunges_1795316000604.jpg';
import homeChairDips from '../assets/images/home_chair_dips_1795315996613.jpg';
import homeSupermanBack from '../assets/images/home_superman_back_1795315998611.jpg';
import homeMountainClimbers from '../assets/images/home_mountain_climbers_1795315999629.jpg';
import homePikePushup from '../assets/images/home_pike_pushup_1795315997804.jpg';
import homeGluteBridge from '../assets/images/home_glute_bridge_1795316000059.jpg';
import homeFullBurpees from '../assets/images/home_full_burpees_1795316597031.jpg';

interface Props {
  iconType: string;
  alt?: string;
  muscleColor?: string;
  className?: string;
}

interface ExerciseVisualEntry {
  src: string;
  label: string;
}

const EXERCISE_3D_MAP: Record<string, ExerciseVisualEntry> = {
  // Gym exercises (10)
  bench: { src: gymBenchPress, label: 'ضغط الصدر بالبار (Bench Press)' },
  pulldown: { src: gymLatPulldown, label: 'السحب العلوي للظهر (Lat Pulldown)' },
  squat_barbell: { src: gymBarbellSquat, label: 'السكوات بالبار الحر (Barbell Squat)' },
  row: { src: gymDumbbellRow, label: 'تجديف بالدامبل (Dumbbell Row)' },
  shoulder_press: { src: gymShoulderPress, label: 'ضغط الكتف بالدامبل (Shoulder Press)' },
  rdl: { src: gymRomanianDeadlift, label: 'الديدليفت الروماني (Romanian Deadlift)' },
  bicep: { src: gymBicepCurl, label: 'بايسبس بالبار (Barbell Bicep Curl)' },
  tricep: { src: gymTricepPushdown, label: 'ترايسبس بالحبل (Tricep Rope Pushdown)' },
  legpress: { src: gymLegPress, label: 'جهاز دفع الأرجل (Leg Press)' },
  cable_crunch: { src: gymCableCrunch, label: 'بطن بالكابل (Cable Crunch)' },

  // Home exercises (10)
  pushup: { src: homeClassicPushups, label: 'الضغط الكلاسيكي (Classic Push-Up)' },
  squat: { src: homeAirSquat, label: 'السكوات الهوائي (Air Squat)' },
  plank: { src: homeForearmPlank, label: 'البلانك الأرضي (Forearm Plank)' },
  lunge: { src: homeReverseLunges, label: 'الطعن الخلفي (Reverse Lunges)' },
  dip: { src: homeChairDips, label: 'تغطيس الترايسبس (Chair Dips)' },
  superman: { src: homeSupermanBack, label: 'سوبرمان للظهر (Superman Hold)' },
  climber: { src: homeMountainClimbers, label: 'متسلق الجبال (Mountain Climbers)' },
  pike: { src: homePikePushup, label: 'ضغط الكتف المنزلي (Pike Push-Up)' },
  bridge: { src: homeGluteBridge, label: 'جسر الأرداف (Glute Bridge)' },
  burpee: { src: homeFullBurpees, label: 'البيربي الكامل (Full Burpees)' },
};

export const CartoonExerciseIllustration: React.FC<Props> = ({
  iconType,
  alt,
  className = 'w-24 h-24',
}) => {
  const [imgError, setImgError] = useState(false);
  const visual = EXERCISE_3D_MAP[iconType];

  useEffect(() => {
    setImgError(false);
  }, [iconType]);

  if (!visual || imgError) {
    return (
      <div
        className={`${className} relative rounded-xl overflow-hidden bg-gradient-to-br from-[#1A1A20] via-[#111114] to-[#0B0B0E] border border-orange-500/25 flex flex-col items-center justify-center text-orange-400 select-none`}
        role="img"
        aria-label={alt || 'تمرين رياضي'}
      >
        <Dumbbell className="w-1/3 h-1/3 drop-shadow-[0_0_12px_rgba(249,115,22,0.45)]" />
      </div>
    );
  }

  return (
    <div
      className={`${className} relative rounded-xl overflow-hidden bg-[#0B0B0E] select-none`}
    >
      <img
        src={visual.src}
        alt={alt || visual.label}
        referrerPolicy="no-referrer"
        loading="lazy"
        decoding="async"
        onError={() => setImgError(true)}
        className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300"
      />
      <div className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-inset ring-white/10" />
    </div>
  );
};
