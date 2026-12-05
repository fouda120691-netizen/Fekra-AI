/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Exercise {
  id: string;
  nameAr: string;
  nameEn: string;
  category: 'home' | 'gym'; // 10 home, 10 gym
  muscleGroup: 'الصدر' | 'الظهر' | 'الأرجل' | 'الأكتاف' | 'الذراعين' | 'البطن والكور' | 'شامل وحرق دهون';
  targetMuscle: string;
  secondaryMuscles: string[];
  equipment: string;
  level: 'مبتدئ' | 'متوسط' | 'متقدم';
  sets: string;
  reps: string;
  restSeconds: number;
  setup: string;
  execution: string;
  breathing: string;
  fatalMistakes: string[];
  alternatives: { name: string; reason: string; difficulty: 'أسهل' | 'مماثل' | 'أصعب' }[];
  cartoonIcon: string; // Cartoon visual SVG representation
  tagColor: string;
}

// 10 HOME EXERCISES (تمارين منزلية)
export const HOME_EXERCISES: Exercise[] = [
  {
    id: 'home-pushups',
    nameAr: 'تمرين الضغط الكلاسيكي',
    nameEn: 'Classic Push-Ups',
    category: 'home',
    muscleGroup: 'الصدر',
    targetMuscle: 'الصدر بالكامل وعضلات الترايسبس',
    secondaryMuscles: ['الكتف الأمامي', 'عضلات الكور'],
    equipment: 'وزن الجسم فقط (على السجادة)',
    level: 'مبتدئ',
    sets: '3 مجموعات',
    reps: '10 - 15 تكرار',
    restSeconds: 60,
    setup: 'ضع يديك على الأرض باتساع الكتفين، وجسمك في خط مستقيم من الرأس إلى الكعبين مع شد المؤخرة والبطن.',
    execution: 'انزل بصدرك بهدوء حتى يقترب من الأرض ببوصة واحدة مع إبقاء الكوعين بزاوية 45 درجة، ثم ادفع الأرض بقوة للأعلى.',
    breathing: 'شهيق أثناء الهبوط للأسفل، وزفير قوي أثناء الدفع للأعلى.',
    fatalMistakes: [
      'هبوط الحوض وتقوس أسفل الظهر لأسفل.',
      'فتح الكوعين بزاوية 90 درجة حادة مع الرقبة.',
      'نصف عدة: عدم النزول الكامل لمستوى الصدر.'
    ],
    alternatives: [
      { name: 'الضغط على الركبتين', reason: 'يقلل 35% من الحمل للمبتدئين', difficulty: 'أسهل' },
      { name: 'الضغط المائل على حائط أو كرسي', reason: 'آمن جداً لكبار السن والأوزان العالية', difficulty: 'أسهل' },
      { name: 'الضغط مع رفع القدمين على السرير', reason: 'يركز بشدة على أعلى الصدر', difficulty: 'أصعب' }
    ],
    cartoonIcon: 'pushup',
    tagColor: 'emerald'
  },
  {
    id: 'home-squats',
    nameAr: 'سكوات وزن الجسم (القرفصاء)',
    nameEn: 'Bodyweight Air Squat',
    category: 'home',
    muscleGroup: 'الأرجل',
    targetMuscle: 'عضلات الفخذ الأمامية (الكوادس) والمؤخرة',
    secondaryMuscles: ['الفخذ الخلفي', 'عضلات أسفل الظهر'],
    equipment: 'وزن الجسم فقط',
    level: 'مبتدئ',
    sets: '3 - 4 مجموعات',
    reps: '15 - 20 تكرار',
    restSeconds: 60,
    setup: 'قف مستقيماً والقدمين باتساع الكتفين مع توجيه المشطين للخارج بزاوية 20 درجة، وارفع ذراعيك للأمام لتحقيق التوازن.',
    execution: 'ادفع الحوض للخلف والأسفل كأنك تجلس على كرسي منخفض حتى يتوازى الفخذ مع الأرض، ثم ادفع بكعبيك للأعلى.',
    breathing: 'شهيق عميق عند النزول، وزفير عند الدفع والوقوف مع عصر المؤخرة.',
    fatalMistakes: [
      'ميل الركبتين للداخل أثناء الوقوف (Knee Cave).',
      'رفع الكعبين عن الأرض والميل للأمام.',
      'تقوس الظهر وفقدان استقامة الصدر.'
    ],
    alternatives: [
      { name: 'سكوات بلمس الكرسي (Box Squat)', reason: 'يضمن أمان الركبتين 100%', difficulty: 'أسهل' },
      { name: 'سكوات بزجاجتي مياه كأوزان', reason: 'يزيد المقاومة تدريجياً', difficulty: 'مماثل' },
      { name: 'جامب سكوات القافز', reason: 'حرق دهون متفجر وتدريب لياقة', difficulty: 'أصعب' }
    ],
    cartoonIcon: 'squat',
    tagColor: 'amber'
  },
  {
    id: 'home-plank',
    nameAr: 'تمرين البلانك الثابت للبطن',
    nameEn: 'Core Forearm Plank',
    category: 'home',
    muscleGroup: 'البطن والكور',
    targetMuscle: 'عضلة البطن العميقة والكور الداخلي',
    secondaryMuscles: ['عضلات المؤخرة', 'أكتاف'],
    equipment: 'سجادة أرضية',
    level: 'مبتدئ',
    sets: '3 جولات',
    reps: '30 - 45 ثانية ثبات',
    restSeconds: 45,
    setup: 'استند على الساعدين وأصابع القدمين، واجعل الكوعين تحت الكتفين مباشرة والرقبة في خط مستقيم مع الظهر.',
    execution: 'اثبت كالمسطرة مع شد عضلات البطن كأنك تستقبل لكمة، واعصر الجلوتس واضغط الأرض بساعديك.',
    breathing: 'تنفس هادئ ومستمر من البطن وتجنب كتم النفس نهائياً.',
    fatalMistakes: [
      'هبوط الحوض لأسفل مما يؤلم فقرات الظهر.',
      'رفع المؤخرة لأعلى على شكل مثلث.',
      'حبس النفس ورفع ضغط الدم.'
    ],
    alternatives: [
      { name: 'بلانك على الركبتين', reason: 'لتثبيت القوة للمبتدئين', difficulty: 'أسهل' },
      { name: 'تمرين الحشرة الميتة Deadbug', reason: 'أمان فائق لمن لديهم ديسك أو خشونة', difficulty: 'أسهل' },
      { name: 'بلانك مع رفع ساق تبادلياً', reason: 'تحدي توازن فائق للكور', difficulty: 'أصعب' }
    ],
    cartoonIcon: 'plank',
    tagColor: 'teal'
  },
  {
    id: 'home-lunges',
    nameAr: 'الطعنات العكسية للأرجل',
    nameEn: 'Reverse Lunges',
    category: 'home',
    muscleGroup: 'الأرجل',
    targetMuscle: 'الفخذ الأمامي والخلفي والمؤخرة',
    secondaryMuscles: ['التوازن وعضلات الساق'],
    equipment: 'وزن الجسم فقط',
    level: 'مبتدئ',
    sets: '3 مجموعات لكل ساق',
    reps: '10 - 12 تكرار',
    restSeconds: 60,
    setup: 'قف مستقيماً مع وضع اليدين على الخصر، وثبت نظرك للأمام.',
    execution: 'ارجع خطوة واسعة للخلف بساق واحدة وانزل حتى تشكل الركبتان زاوية 90 درجة، ثم ادفع بكعب القدم الأمامية للعودة.',
    breathing: 'شهيق أثناء الرجوع للخلف والهبوط، وزفير قوي عند الدفع للأمام.',
    fatalMistakes: [
      'ارتطام الركبة الخلفية بقوة بالأرض.',
      'اندفاع الركبة الأمامية بشكل حاد فوق أطراف الأصابع.',
      'فقدان التوازن بسبب وضع القدمين على نفس الخط المستقيم.'
    ],
    alternatives: [
      { name: 'طعنات ثابتة مسنوداً على حائط', reason: 'لمن يواجه صعوبة في التوازن', difficulty: 'أسهل' },
      { name: 'الطعنات مع حمل زجاجتي ماء', reason: 'لزيادة الكتلة العضلية', difficulty: 'مماثل' },
      { name: 'طعنات المشي المتواصلة Walking Lunges', reason: 'حرق دهون وتحدي مستمر', difficulty: 'أصعب' }
    ],
    cartoonIcon: 'lunge',
    tagColor: 'orange'
  },
  {
    id: 'home-chair-dips',
    nameAr: 'ضغط الترايسبس على الكرسي',
    nameEn: 'Chair Tricep Dips',
    category: 'home',
    muscleGroup: 'الذراعين',
    targetMuscle: 'عضلة الترايسبس (خلف الذراع)',
    secondaryMuscles: ['الكتف الأمامي', 'أعلى الصدر'],
    equipment: 'كرسي أو كنبة ثابتة',
    level: 'متوسط',
    sets: '3 مجموعات',
    reps: '10 - 12 تكرار',
    restSeconds: 60,
    setup: 'اجلس على حافة كرسي ثابت، ضع يديك بجانب وركيك، وحرك حوضك للأمام خارج الكرسي مع ثني الركبتين 90 درجة.',
    execution: 'انزل بجسمك للأسفل عن طريق ثني الكوعين حتى تصبح زاوية الكوع 90 درجة، ثم ادفع بكفي يديك للأعلى مع عصر الترايسبس.',
    breathing: 'شهيق عند الهبوط، وزفير عند الدفع للأعلى.',
    fatalMistakes: [
      'النزول الزائد عن زاوية 90 درجة مما يضغط على أوتار الكتف.',
      'إبعاد الظهر عن الكرسي أثناء الحركة.',
      'استخدام الساقين للدفع بدلاً من عضلات الذراع.'
    ],
    alternatives: [
      { name: 'الضغط بقبضة ضيقة على الحائط', reason: 'خفيف جداً على المفاصل', difficulty: 'أسهل' },
      { name: 'الضغط بوضعية الجوهرة Diamond Pushup', reason: 'أقوى تمرين ترايسبس أرضي', difficulty: 'أصعب' }
    ],
    cartoonIcon: 'dip',
    tagColor: 'rose'
  },
  {
    id: 'home-superman',
    nameAr: 'تمرين سوبرمان لأسفل الظهر',
    nameEn: 'Superman Back Extension',
    category: 'home',
    muscleGroup: 'الظهر',
    targetMuscle: 'عضلات أسفل الظهر والعمود الفقري',
    secondaryMuscles: ['الجلوتس', 'عضلات اللوح والكتف الخلفي'],
    equipment: 'سجادة أرضية',
    level: 'مبتدئ',
    sets: '3 مجموعات',
    reps: '12 - 15 تكرار مع ثبات ثانيتين',
    restSeconds: 45,
    setup: 'استلقِ على بطنك تماماً، وافرد ذراعيك للأمام كأنك تطير مع مد ساقيك للخلف.',
    execution: 'ارفع صدرك وذراعيك وفخذيك عن الأرض في وقت واحد بمسافة 5-10 سم، واثبت في القمة لمدة ثانيتين مع عصر الظهر والمؤخرة.',
    breathing: 'زفير عند الرفع للأعلى، وشهيق هادئ عند ملامسة الأرض.',
    fatalMistakes: [
      'رفع الرأس والرقبة بعنف للأعلى (يسبب إجهاد للفقرات العنقية).',
      'حركات سريعة مفاجئة بدون تحكم.',
      'حبس النفس.'
    ],
    alternatives: [
      { name: 'رفع ذراع ورجل متقابلتين (Bird-Dog)', reason: 'ممتاز لمن يعانون من آلام الغضروف', difficulty: 'أسهل' },
      { name: 'جسر الحوض الأرضي Glute Bridge', reason: 'يدعم نفس العضلات من وضع الاستلقاء الخلفي', difficulty: 'مماثل' }
    ],
    cartoonIcon: 'superman',
    tagColor: 'sky'
  },
  {
    id: 'home-mountain-climbers',
    nameAr: 'متسلق الجبل للكارديو والبطن',
    nameEn: 'Mountain Climbers',
    category: 'home',
    muscleGroup: 'شامل وحرق دهون',
    targetMuscle: 'عضلات البطن السفلية ورفع نبضات القلب',
    secondaryMuscles: ['الكتف', 'الفخذ'],
    equipment: 'وزن الجسم فقط',
    level: 'متوسط',
    sets: '3 جولات',
    reps: '30 ثانية حركة مستمرة',
    restSeconds: 45,
    setup: 'ابدأ في وضعية تمرين الضغط المرتفع مع فرد الذراعين بالكامل والجسم في خط مستقيم.',
    execution: 'اسحب ركبتك اليمنى باتجاه الصدر بسرعة وتحكم ثم ارجعها واسحب الركبة اليسرى كأنك تجري في وضع أفقي.',
    breathing: 'تنفس سريع ومنتظم ومستمر مع الحركة.',
    fatalMistakes: [
      'قفز الحوض والمؤخرة للأعلى في الهواء.',
      'انحناء الكوعين وفقدان استقرار الكتفين.',
      'ملامسة القدم الأمامية للأرض تحت الصدر.'
    ],
    alternatives: [
      { name: 'تسلق الجبل البطيء بخطوة خطوة', reason: 'يركز على ثبات البطن دون إجهاد الركبتين', difficulty: 'أسهل' },
      { name: 'تمرين الدراجة الهوائية Bicycle Crunch', reason: 'عزل فائق لزوايا البطن الجانبية', difficulty: 'مماثل' }
    ],
    cartoonIcon: 'climber',
    tagColor: 'red'
  },
  {
    id: 'home-pike-pushups',
    nameAr: 'ضغط بيك للأكتاف منزلياً',
    nameEn: 'Pike Push-Up',
    category: 'home',
    muscleGroup: 'الأكتاف',
    targetMuscle: 'عضلة الكتف الأمامية والجانبية',
    secondaryMuscles: ['الترايسبس', 'أعلى الظهر'],
    equipment: 'سجادة أرضية',
    level: 'متوسط',
    sets: '3 مجموعات',
    reps: '8 - 12 تكرار',
    restSeconds: 60,
    setup: 'قف في وضع الضغط ثم حرك قدميك للأمام وارفع حوضك للأعلى حتى يصبح جسمك على شكل حرف V مقلوب.',
    execution: 'انزل برأسك للأمام والأسفل حتى تقترب قمة رأسك من الأرض بين يديك، ثم ادفع للأعلى وللخلف للعودة لوضع الـ V.',
    breathing: 'شهيق عند النزول، وزفير عند الدفع للأعلى.',
    fatalMistakes: [
      'النزول للخلف بدلاً من النزول بزاوية مائلة للأمام.',
      'فتح الكوعين للجانبين بدلاً من توجيههما للداخل قليلاً.',
      'فقدان استقامة الظهر.'
    ],
    alternatives: [
      { name: 'ضغط الكتف بزجاجتي مياه واقفاً', reason: 'تحكم سهل جداً في الوزن للمبتدئين', difficulty: 'أسهل' },
      { name: 'ضغط بيك مع رفع القدمين على الكرسي', reason: 'محاكاة كاملة لضغط الكتف الثقيل بالبار', difficulty: 'أصعب' }
    ],
    cartoonIcon: 'pike',
    tagColor: 'purple'
  },
  {
    id: 'home-glute-bridge',
    nameAr: 'جسر الحوض الأرضي للجلوتس',
    nameEn: 'Glute Bridge',
    category: 'home',
    muscleGroup: 'الأرجل',
    targetMuscle: 'عضلات المؤخرة والفخذ الخلفي',
    secondaryMuscles: ['أسفل الظهر والكور'],
    equipment: 'سجادة أرضية',
    level: 'مبتدئ',
    sets: '3 مجموعات',
    reps: '15 - 20 تكرار مع عصر ثانية',
    restSeconds: 45,
    setup: 'استلقِ على ظهرك مع ثني الركبتين وتثبيت القدمين على الأرض باتساع الحوض، والذراعين على جانبيك.',
    execution: 'ادفع بكعبيك في الأرض وارفع حوضك للأعلى حتى يشكل جسمك خطاً مستقيماً من الركبتين إلى الكتفين، واعتصر المؤخرة بشدة ثانية ثم انزل.',
    breathing: 'زفير عند الرفع للأعلى، وشهيق عند النزول.',
    fatalMistakes: [
      'المبالغة في تقويس أسفل الظهر في القمة.',
      'الدفع بأصابع القدم بدلاً من الكعبين.',
      'نزول الحوض سريعاً دون مقاومة.'
    ],
    alternatives: [
      { name: 'جسر الحوض بساق واحدة Single Leg Bridge', reason: 'تحدي مضاعف للعضلة', difficulty: 'أصعب' },
      { name: 'جسر الحوض مع وضع كتاب ثقيل على الحوض', reason: 'زيادة المقاومة', difficulty: 'مماثل' }
    ],
    cartoonIcon: 'bridge',
    tagColor: 'amber'
  },
  {
    id: 'home-burpees',
    nameAr: 'تمرين البيربيز الحارق للدهون',
    nameEn: 'Full Body Burpees',
    category: 'home',
    muscleGroup: 'شامل وحرق دهون',
    targetMuscle: 'كامل عضلات الجسم وحرق السعرات العالي',
    secondaryMuscles: ['القلب والرئتين', 'الصدر والأرجل'],
    equipment: 'وزن الجسم فقط',
    level: 'متوسط',
    sets: '3 جولات',
    reps: '10 - 12 تكرار',
    restSeconds: 60,
    setup: 'قف مستقيماً مع مسافة مريحة بين القدمين.',
    execution: 'انزل لسكوات سريع وضع يديك على الأرض، اقفز بقدميك للخلف لوضع الضغط، المس الأرض بصدرك ثم ادفع واقفز للأمام واختم بقفزة عمودية مع التصفيق فوق رأسك.',
    breathing: 'تنفس عميق ومنتظم خلال كل عدة.',
    fatalMistakes: [
      'هبوط الظهر بارتخاء أثناء وضع الضغط.',
      'الهبوط العنيف على مفاصل الركبة بدون امتصاص الصدمة.',
      'كتم النفس أثناء التعب.'
    ],
    alternatives: [
      { name: 'البيربيز المعدل بدون ضغط وبدون قفز', reason: 'آمن للمبتدئين ولحماية المفاصل', difficulty: 'أسهل' },
      { name: 'القفز بالحبل الوهمي في المكان', reason: 'حرق دهون بدون نزول للأرض', difficulty: 'أسهل' }
    ],
    cartoonIcon: 'burpee',
    tagColor: 'red'
  }
];

// 10 GYM EXERCISES (تمارين الجيم)
export const GYM_EXERCISES: Exercise[] = [
  {
    id: 'gym-bench-press',
    nameAr: 'بنش برس بالبار المستوي للصدر',
    nameEn: 'Barbell Flat Bench Press',
    category: 'gym',
    muscleGroup: 'الصدر',
    targetMuscle: 'عضلة الصدر الأوسط والسفلي',
    secondaryMuscles: ['الترايسبس', 'الكتف الأمامي'],
    equipment: 'بار أولمبي + بنش مستوي',
    level: 'متوسط',
    sets: '3 - 4 مجموعات',
    reps: '8 - 12 تكرار',
    restSeconds: 90,
    setup: 'استلقِ على البنش مع تثبيت القدمين بالكامل على الأرض، ضم لوحي الكتف للخلف والأسفل، وامسك البار بقبضة أوسع من الكتفين.',
    execution: 'انزل بالبار بهدوء حتى يلامس منتصف الصدر عند عظمة القص، ثم ادفع البار للأعلى بقوة بدون قفل الكوع بالكامل.',
    breathing: 'شهيق عند النزول، وزفير قوي بعد تجاوز نقطة الصعوبة في الصعود.',
    fatalMistakes: [
      'فتح الكوعين بزاوية 90 درجة مما يدمر مفصل الكتف.',
      'ارتداد البار من على القفص الصدري.',
      'رفع المؤخرة عن البنش أثناء الدفع.'
    ],
    alternatives: [
      { name: 'بنش برس بالدمبلز المستوي', reason: 'مدى حركي أوسع وأمان للكتف', difficulty: 'مماثل' },
      { name: 'جهاز الصدر Chest Press Machine', reason: 'مسار ثابت في حال غياب مراقب', difficulty: 'أسهل' }
    ],
    cartoonIcon: 'bench',
    tagColor: 'emerald'
  },
  {
    id: 'gym-lat-pulldown',
    nameAr: 'سحب الظهر العريض بالكيبل',
    nameEn: 'Lat Pulldown',
    category: 'gym',
    muscleGroup: 'الظهر',
    targetMuscle: 'عضلة المجنص (عريضة الظهر)',
    secondaryMuscles: ['البايسبس', 'الكتف الخلفي', 'أعلى الظهر'],
    equipment: 'جهاز سحب الكيبل والبار العريض',
    level: 'مبتدئ',
    sets: '3 - 4 مجموعات',
    reps: '10 - 12 تكرار',
    restSeconds: 75,
    setup: 'اضبط وسادة الفخذين، امسك البار بقبضة واسعة، واجلس مع ظهر مستقيم وصدر مرفوع خفيفاً للأعلى.',
    execution: 'اسحب البار لأسفل باتجاه أعلى الصدر مع التركيز على قيادة الحركة بالكوعين وعصر عضلات الظهر.',
    breathing: 'زفير عند سحب البار لأسفل، وشهيق منتظم عند ترجيعه للأعلى.',
    fatalMistakes: [
      'الميل المبالغ فيه للخلف واستخدام عزم الجسم.',
      'سحب البار خلف الرقبة (يضر بالفقرات العنقية).',
      'إفلات الوزن للأعلى بسرعة دون تحكم.'
    ],
    alternatives: [
      { name: 'عقلة بوزن الجسم Pull-ups', reason: 'القوة الوظيفية القصوى للظهر', difficulty: 'أصعب' },
      { name: 'سحب بحبل المقاومة', reason: 'بديل بدون أجهزة', difficulty: 'أسهل' }
    ],
    cartoonIcon: 'pulldown',
    tagColor: 'sky'
  },
  {
    id: 'gym-squat',
    nameAr: 'سكوات بالبار الخلفي للأرجل',
    nameEn: 'Barbell Back Squat',
    category: 'gym',
    muscleGroup: 'الأرجل',
    targetMuscle: 'الفخذ الأمامي (الكوادس) والمؤخرة',
    secondaryMuscles: ['الفخذ الخلفي', 'السمانة', 'الكور والظهر'],
    equipment: 'راك أوزان + بار أولمبي',
    level: 'متقدم',
    sets: '3 - 4 مجموعات',
    reps: '8 - 10 تكرار',
    restSeconds: 120,
    setup: 'ضع البار على عضلات الترابيس (ليس الرقبة!). قف بقدمين باتساع الكتفين مع توجيه المشطين للخارج 20 درجة.',
    execution: 'خذ نفساً وشد بطنك، ادفع الحوض للخلف واثنِ الركبتين حتى يتوازى الفخذ مع الأرض، ثم ادفع بكعبيك للأعلى.',
    breathing: 'شهيق عميق عند الوقوف واحبسه أثناء النزول لتأمين العمود الفقري، وازفر بقوة عند الصعود.',
    fatalMistakes: [
      'ميل الركبتين للداخل أثناء الدفع (Knee Valgus).',
      'رفع الكعبين عن الأرض.',
      'نزول نصفي فقط مما يضع الثقل على الركبة.'
    ],
    alternatives: [
      { name: 'سكوات الكأس بالدمبل Goblet Squat', reason: 'آمن جداً للعمود الفقري', difficulty: 'أسهل' },
      { name: 'جهاز دفع الأرجل Leg Press', reason: 'عزل ممتاز للأرجل دون حمل على الظهر', difficulty: 'مماثل' }
    ],
    cartoonIcon: 'squat_barbell',
    tagColor: 'amber'
  },
  {
    id: 'gym-db-row',
    nameAr: 'تجديف بالدمبل بذراع واحدة',
    nameEn: 'Single-Arm Dumbbell Row',
    category: 'gym',
    muscleGroup: 'الظهر',
    targetMuscle: 'سمك الظهر والمجنص واللوح',
    secondaryMuscles: ['البايسبس', 'الساعد'],
    equipment: 'دمبل + بنش مستوي',
    level: 'متوسط',
    sets: '3 مجموعات لكل جانب',
    reps: '10 - 12 تكرار',
    restSeconds: 60,
    setup: 'ضع ركبة ويداً على البنش، واجعل الظهر موازياً للأرض مع الحفاظ على القوس الطبيعي للفقرات.',
    execution: 'اسحب الدمبل باتجاه جيب البنطال بحركة قوسية مع قيادة الكوع، واعتصر عضلات الظهر في القمة ثانية ثم انزل بتحكم.',
    breathing: 'زفير عند السحب لأعلى، وشهيق عند إنزال الدمبل.',
    fatalMistakes: [
      'لف الجذع والكتف للأعلى لخطف الوزن.',
      'تقويس الظهر للأسفل.',
      'سحب الدمبل للأمام نحو الصدر.'
    ],
    alternatives: [
      { name: 'تجديف بالكيبل جالس Seated Cable Row', reason: 'ثبات فائق وضغط أقل على الظهر', difficulty: 'مماثل' },
      { name: 'تجديف بالبار المنحني Barbell Row', reason: 'كثافة عضلية عالية لكامل الظهر', difficulty: 'أصعب' }
    ],
    cartoonIcon: 'row',
    tagColor: 'indigo'
  },
  {
    id: 'gym-db-shoulder-press',
    nameAr: 'ضغط الأكتاف بالدمبل جالس',
    nameEn: 'Seated Dumbbell Shoulder Press',
    category: 'gym',
    muscleGroup: 'الأكتاف',
    targetMuscle: 'عضلة الكتف الأمامية والجانبية',
    secondaryMuscles: ['الترايسبس', 'أعلى الصدر'],
    equipment: 'زوج دمبلز + بنش بزاوية 75 درجة',
    level: 'متوسط',
    sets: '3 مجموعات',
    reps: '10 - 12 تكرار',
    restSeconds: 75,
    setup: 'اجلس على بنش مائل بزاوية 75 درجة، وارفع الدمبلز لمستوى الأذنين بحيث يتجه الكوعان للأمام قليلاً.',
    execution: 'ادفع الدمبلز لأعلى في مسار قوسي متقارب حتى يلتقيا فوق الرأس بدون خبطهما، ثم انزل بتحكم لمستوى الذقن.',
    breathing: 'شهيق عند النزول، وزفير قوي أثناء الدفع لأعلى.',
    fatalMistakes: [
      'تقويس الظهر وانفصال أسفل الظهر عن المسند.',
      'فرد الكوعين على استقامة 90 درجة مع الرقبة.',
      'استخدام أوزان ثقيلة تجعل الرأس يندفع للأمام.'
    ],
    alternatives: [
      { name: 'ضغط الكتف بجهاز الماشين', reason: 'مسار حركة موجه وثابت', difficulty: 'أسهل' },
      { name: 'الرفرفة الجانبية بالدمبل Lateral Raises', reason: 'لتعريض الكتفين برسمة ثلاثية الأبعاد', difficulty: 'أسهل' }
    ],
    cartoonIcon: 'shoulder_press',
    tagColor: 'purple'
  },
  {
    id: 'gym-rdl',
    nameAr: 'الرفعة الميتة الرومانية (RDL)',
    nameEn: 'Romanian Deadlift (Barbell/DB)',
    category: 'gym',
    muscleGroup: 'الأرجل',
    targetMuscle: 'الفخذ الخلفي وعضلات المؤخرة',
    secondaryMuscles: ['أسفل الظهر', 'الساعد'],
    equipment: 'بار أولمبي أو دمبلز',
    level: 'متوسط',
    sets: '3 - 4 مجموعات',
    reps: '10 - 12 تكرار',
    restSeconds: 90,
    setup: 'امسك البار أو الدمبلز أمام الفخذين مع ثني طفيف وثابت في الركبتين وكتفيك مشدودين للخلف.',
    execution: 'ادفع الحوض للخلف قدر الإمكان كأنك تغلق باباً بمؤخرتك مع إبقاء الوزن ملاصقاً للساقين حتى تشعر بتمدد قوي في الخلفيات، ثم اعصر الجلوتس واصعد.',
    breathing: 'شهيق عند النزول، وزفير عند الدفع والوقوف مع عصر الجلوتس.',
    fatalMistakes: [
      'ثني الركبتين زيادة عن اللزوم وتحويله لسكوات.',
      'تقويس أسفل الظهر بدلاً من دفع الحوض (Hinge).',
      'إبعاد البار عن الساقين مما يشكل ضغطاً على الفقرات القطنية.'
    ],
    alternatives: [
      { name: 'مرجحة خلفيات بجهاز Leg Curl', reason: 'عزل مباشر دون تحميل على الظهر', difficulty: 'أسهل' },
      { name: 'جسر الحوض الأرضي بالأوزان', reason: 'أمان تام للظهر', difficulty: 'أسهل' }
    ],
    cartoonIcon: 'rdl',
    tagColor: 'orange'
  },
  {
    id: 'gym-bicep-curl',
    nameAr: 'مرجحة البايسبس بالدمبلز',
    nameEn: 'Dumbbell Bicep Curl',
    category: 'gym',
    muscleGroup: 'الذراعين',
    targetMuscle: 'عضلة البايسبس (ذات الرأسين)',
    secondaryMuscles: ['عضلات الساعد'],
    equipment: 'زوج دمبلز',
    level: 'مبتدئ',
    sets: '3 مجموعات',
    reps: '12 - 15 تكرار',
    restSeconds: 60,
    setup: 'قف مستقيماً مع مسك الدمبلز بجانب جسمك وتثبيت الكوعين بجانب الخصر تماماً.',
    execution: 'اثنِ الساعدين للأعلى مع لف الكف ليواجه الصدر في القمة، واعتصر العضلة بقوة لثانية، ثم انزل في ثانيتين ببطء.',
    breathing: 'زفير عند الرفع، وشهيق هادئ عند النزول.',
    fatalMistakes: [
      'مرجحة الظهر واستخدام عزم الجسم.',
      'تحريك الكوعين للأمام مما ينقل الحمل للكتف.',
      'إفلات الوزن سريعاً في طريق النزول.'
    ],
    alternatives: [
      { name: 'مرجحة الهامر للدمبلز Hammer Curl', reason: 'لزيادة سمك الذراع وعضلات الساعد', difficulty: 'مماثل' },
      { name: 'مرجحة بالبار المتعرج EZ Bar', reason: 'أكثر راحة لمفصل الرسغ', difficulty: 'مماثل' }
    ],
    cartoonIcon: 'bicep',
    tagColor: 'pink'
  },
  {
    id: 'gym-tricep-pushdown',
    nameAr: 'دفع الترايسبس بالحبل على الكيبل',
    nameEn: 'Tricep Rope Pushdown',
    category: 'gym',
    muscleGroup: 'الذراعين',
    targetMuscle: 'عضلة الترايسبس (الرأس الجانبي والطويل)',
    secondaryMuscles: ['استقرار الكور'],
    equipment: 'جهاز الكيبل المتقاطع والحبل',
    level: 'مبتدئ',
    sets: '3 مجموعات',
    reps: '12 - 15 تكرار',
    restSeconds: 60,
    setup: 'ثبت الحبل في البكرة العلوية، قف مع ميل خفيف للأمام، وثبت الكوعين على جانبي القفص الصدري.',
    execution: 'ادفع الحبل لأسفل حتى فرد الذراع بالكامل، وافصل طرفي الحبل للخارج عند القاع لعصر الترايسبس إلى أقصى حد.',
    breathing: 'زفير أثناء فرد الذراع لأسفل، وشهيق أثناء عودة الساعدين للأعلى.',
    fatalMistakes: [
      'حركة الكوعين للأمام والخلف.',
      'الضغط بوزن الصدر بدلاً من عضلات الذراع.',
      'عدم فرد الذراع بالكامل عند النهاية.'
    ],
    alternatives: [
      { name: 'ترايسبس بالبار المسطح Straight Bar Pushdown', reason: 'رفع أوزان أثقل', difficulty: 'مماثل' },
      { name: 'ترايسبس خلف الرأس بالدمبل Overhead DB Extension', reason: 'تمديد رائع للرأس الطويل', difficulty: 'مماثل' }
    ],
    cartoonIcon: 'tricep',
    tagColor: 'rose'
  },
  {
    id: 'gym-leg-press',
    nameAr: 'دفع الأرجل بجهاز الليج برس',
    nameEn: '45-Degree Leg Press Machine',
    category: 'gym',
    muscleGroup: 'الأرجل',
    targetMuscle: 'عضلات الفخذ الأمامية والجلوتس',
    secondaryMuscles: ['السمانة', 'الفخذ الخلفي'],
    equipment: 'جهاز دفع الأرجل المائل 45 درجة',
    level: 'مبتدئ',
    sets: '3 - 4 مجموعات',
    reps: '10 - 12 تكرار',
    restSeconds: 90,
    setup: 'اجلس على الجهاز مع تثبيت الظهر بالكامل على المسند، وضع قدميك على المنصة باتساع الكتفين في المنتصف.',
    execution: 'حرر مقبض الأمان وانزل بالمنصة بهدوء حتى تصبح زاوية الركبتين 90 درجة، ثم ادفع بكعبيك للأعلى دون قفل مفصل الركبة نهائياً.',
    breathing: 'شهيق عند نزول المنصة، وزفير قوي أثناء الدفع للأعلى.',
    fatalMistakes: [
      'قفل مفصل الركبة بالكامل في القمة (خطير جداً على الأربطة!).',
      'رفع أسفل الظهر عن المسند عند النزول لعمق زائد.',
      'وضع اليدين على الركبتين للمساعدة بالضغط.'
    ],
    alternatives: [
      { name: 'الهاك سكوات بجهاز Hack Squat', reason: 'تركيز ناري على الكوادس', difficulty: 'أصعب' },
      { name: 'سكوات الكأس بالدمبل', reason: 'بديل حر', difficulty: 'مماثل' }
    ],
    cartoonIcon: 'legpress',
    tagColor: 'amber'
  },
  {
    id: 'gym-cable-crunch',
    nameAr: 'طحن البطن بالكيبل جالس أو ساجد',
    nameEn: 'Kneeling Cable Ab Crunch',
    category: 'gym',
    muscleGroup: 'البطن والكور',
    targetMuscle: 'عضلات البطن العلوية والمستقيمة (Six Packs)',
    secondaryMuscles: ['عضلات البطن المائلة'],
    equipment: 'جهاز الكيبل العلوي والحبل',
    level: 'متوسط',
    sets: '3 مجموعات',
    reps: '15 - 20 تكرار',
    restSeconds: 60,
    setup: 'اركع أمام جهاز الكيبل ممسكاً بالحبل بجانب أذنيك، وثبت حوضك في زاوية ثابتة دون تحريكه للخلف.',
    execution: 'انحنِ بجذعك للأمام والأسفل كأنك تلمس كوعيك بركبتيك باستخدام عضلات بطنك فقط واعتصرها ثانية، ثم ارجع بتحكم.',
    breathing: 'زفير قوي عند طحن البطن لأسفل، وشهيق هادئ عند الصعود.',
    fatalMistakes: [
      'الجلوس على الكعبين وتحريك الحوض بدلاً من ثني البطن.',
      'سحب الوزن بالذراعين بدلاً من عصر عضلات البطن.',
      'فرط التمدد للأعلى مما يجهد الظهر.'
    ],
    alternatives: [
      { name: 'كرانش البطن الأرضي الكلاسيكي Crunch', reason: 'بديل بدون أجهزة للمبتدئين', difficulty: 'أسهل' },
      { name: 'رفع الساقين على العقلة Hanging Leg Raise', reason: 'تحدي قوي جداً للبطن السفلية', difficulty: 'أصعب' }
    ],
    cartoonIcon: 'cable_crunch',
    tagColor: 'teal'
  }
];

export const ALL_EXERCISES = [...HOME_EXERCISES, ...GYM_EXERCISES];
