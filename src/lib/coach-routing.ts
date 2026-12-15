/**
 * Topic routing for the FORMA coach + Gemini assistant.
 *
 * Pure, dependency-free logic shared by server.ts (prompt building) and
 * unit tests. The goal (per product requirement): every question is
 * answered inside its own topic — training questions get training
 * answers, diet questions get diet answers, mixed questions are handled
 * explicitly, off-topic questions get a brief polite redirect.
 */

export type CoachTopic =
  | 'training'
  | 'nutrition'
  | 'recovery'
  | 'app'
  | 'health'
  | 'offtopic';

export interface TopicClassification {
  /** Primary topic the answer must stay inside. */
  topic: CoachTopic;
  /** All topics with a meaningful signal (length > 1 = mixed question). */
  topics: CoachTopic[];
  /** Raw keyword scores per topic, for debugging/tests. */
  scores: Record<CoachTopic, number>;
  /** True when the topic was inherited from conversation history. */
  inherited: boolean;
}

export const TOPIC_LABELS_AR: Record<CoachTopic, string> = {
  training: '🏋️ تمارين وتكنيك الجيم والحركة',
  nutrition: '🥗 أنظمة الدايت والنظام الغذائي المصري',
  recovery: '🌙 النوم والاستشفاء والترطيب',
  app: '📱 استخدام تطبيق فورمة',
  health: '🩺 صحة عامة ولياقة',
  offtopic: '↩️ خارج نطاق فورمة',
};

/** Normalize Arabic text so keyword matching survives spelling variants. */
export function normalizeArabic(text: string): string {
  return (text || '')
    .toLowerCase()
    .replace(/[ً-ٰٟ]/g, '') // diacritics
    .replace(/[إأآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}

type KeywordRule = { pattern: RegExp; weight: number };

const rule = (source: string, weight = 1): KeywordRule => ({
  pattern: new RegExp(source, 'i'),
  weight,
});

const TOPIC_RULES: Record<Exclude<CoachTopic, 'offtopic'>, KeywordRule[]> = {
  training: [
    rule('تمرين|اتمرن|بتمرن|تمرينات|تمارين', 2),
    rule('جيم|حديد|دمبل|باربل|بار |كابل|جهاز', 2),
    rule('سكوات|بنش|ديدليفت|رفعه مميته|ضغط صدر|عقله|متوازي|لانجز|بلانك|بربي|ضغط ارضي|تمرين الضغط', 3),
    rule('عضله|عضلات|صدر|ظهر|رجل|اكتاف|كتف|باي|تراي|بطن|كور|جلوتس|سمانه', 1),
    rule('مجموعات|عدات|تكرار|اوزان|وزن التمرين|راحه بين|تقسيمه|جدول تمرين|برنامج تدريبي|اوفرلود|زياده الحمل', 2),
    rule('كارديو|جري|مشي سريع|حرق في التمرين', 1),
    rule('تكنيك|اداء الحركه|زوايا|مدي حركي|اصابه في التمرين|شد عضلي', 2),
    rule('في البيت|منزلي|بدون ادوات|وزن الجسم', 1),
    rule('squat|bench|deadlift|workout|gym|cardio|push ?up|plank', 2),
  ],
  nutrition: [
    rule('دايت|نظام غذائي|رجيم|تخسيس|تنشيف|زياده وزن|تضخيم', 2),
    rule('اكل|وجبه|وجبات|فطار|افطر|غدا|اتغدي|عشا|اتعشي|سناك|سحور|افطار', 2),
    // «أفطر/آكل إيه قبل/بعد التمرين؟» is a food question that merely
    // mentions training as timing — nutrition must outrank training here.
    rule('(اكل|افطر|اتغدي|اتعشي|وجبه|سناك|اشرب|قهوه|كرياتين|بروتين)[^؟?]{0,24}(قبل|بعد) التمرين', 3),
    rule('سعرات|كالوري|بروتين|كارب|نشويات|دهون|ماكروز|الياف|سكر', 2),
    rule('فول|بيض|جبنه قريش|فراخ|صدور|لحمه|سمك|تونه|رز|عيش|شوفان|بطاطس|سلطه|زبادي|لبن|فاكهه|خضار', 1),
    rule('جوع|شبع|اشتهاء|حلويات|مشروبات غازيه', 1),
    rule('مكمل|كرياتين|واي|بروتين بودر|فيتامين|اوميجا|كافيين|قهوه قبل التمرين', 2),
    rule('ميزانيه الاكل|مشتريات|سوبرماركت|قايمه اكل|وجبات رخيصه|اكل اقتصادي', 2),
    rule('ثبات الوزن|وزني ثابت|مش بنزل|بلاتوه', 2),
    rule('صيام|رمضان|فطار رمضان', 1),
    rule('diet|protein|calories|meal|creatine|supplement', 2),
  ],
  recovery: [
    rule('نوم|انام|ارق|صحيان|سهر', 2),
    rule('استشفاء|ريكفري|راحه العضلات|وجع العضلات|عضلاتي وجعاني|دومز|doms', 2),
    rule('مياه|ميه|ترطيب|اشرب قد ايه|عطش', 1),
    rule('ارهاق|تعب عام|خمول|طاقه قليله', 1),
    rule('تمدد|اطالات|مرونه|موبيلتي|يوغا', 1),
    rule('sleep|recovery|hydration', 2),
  ],
  app: [
    rule('التطبيق|الابلكيشن|ابليكيشن|فورمه|forma', 2),
    rule('اشتراك|باقه|باقات|باقه البرو|اشتراك البرو|في اي بي|vip|سعر الاشتراك|ادفع ازاي|انستاباي|فودافون كاش', 2),
    rule('حسابي|تسجيل الدخول|اسجل|كلمه السر|الباسورد|حذف الحساب|الملف الشخصي', 2),
    rule('المتتبع|عداد المياه|عداد النوم|احسب سعراتي في التطبيق|مؤشر كتله|bmi في التطبيق', 1),
    rule('اشعارات|تنبيهات|الوضع الليلي|الثيم|اللغه', 1),
    rule('ازاي استخدم|فين الاقي|مش لاقي|مش شغال|بيهنج|خطا في التطبيق', 2),
  ],
  health: [
    rule('صحه|صحتي|ضغط الدم|سكر الدم|كوليسترول|غده|هرمونات|تستوستيرون', 2),
    rule('الم|وجع|اصابه|التهاب|ركبتي|ضهري|مفصل|وتر|غضروف', 1),
    rule('قلب|تنفس|دوخه|صداع|معدتي|قولون|هضم|انتفاخ', 1),
    rule('تحاليل|فيتامين د|انيميا|حديد في الدم', 2),
    rule('حامل|حمل|رضاعه|كبار السن|اطفال', 1),
  ],
};

const OFFTOPIC_RULES: KeywordRule[] = [
  rule('سياسه|انتخابات|حكومه|رئيس|وزير|حرب|اخبار', 3),
  rule('كوره|مباراه|ماتش|الدوري|الاهلي|الزمالك|ريال مدريد|برشلونه', 3),
  rule('طقس|الجو النهارده|درجه الحراره', 3),
  rule('سعر الدولار|دهب|بورصه|اسهم|عمله|بيتكوين', 3),
  rule('برمجه|كود|جافاسكريبت|بايثون|موقع الكتروني', 3),
  rule('فيلم|مسلسل|اغنيه|مغني|ممثل', 3),
  rule('ترجم|ترجمه|معني كلمه|اكتب لي قصه|شعر', 2),
  rule('عربيه|سياره|موبايل جديد|ايفون|سامسونج', 2),
];

const GREETING = /^(ازيك|ازيكم|مرحبا|سلام|اهلا|هاي|صباح الخير|مساء الخير|مين انت|انت مين|عامل ايه|hello|hi)([\s!؟?،.]|$)/;

function scoreRules(text: string, rules: KeywordRule[]): number {
  let score = 0;
  for (const { pattern, weight } of rules) {
    if (pattern.test(text)) score += weight;
  }
  return score;
}

export function classifyTopic(
  message: string,
  history: Array<{ role?: string; content?: string }> = []
): TopicClassification {
  const text = normalizeArabic(message);
  const scores: Record<CoachTopic, number> = {
    training: scoreRules(text, TOPIC_RULES.training),
    nutrition: scoreRules(text, TOPIC_RULES.nutrition),
    recovery: scoreRules(text, TOPIC_RULES.recovery),
    app: scoreRules(text, TOPIC_RULES.app),
    health: scoreRules(text, TOPIC_RULES.health),
    offtopic: scoreRules(text, OFFTOPIC_RULES),
  };

  const fitnessBest = Math.max(
    scores.training,
    scores.nutrition,
    scores.recovery,
    scores.app,
    scores.health
  );

  // Clear off-topic signal with no fitness signal → redirect.
  if (scores.offtopic >= 2 && fitnessBest === 0) {
    return { topic: 'offtopic', topics: ['offtopic'], scores, inherited: false };
  }

  // Greeting / identity with nothing else → app welcome.
  if (fitnessBest === 0 && GREETING.test(text)) {
    return { topic: 'app', topics: ['app'], scores, inherited: false };
  }

  if (fitnessBest > 0) {
    const ranked = (Object.entries(scores) as Array<[CoachTopic, number]>)
      .filter(([t, s]) => t !== 'offtopic' && s > 0)
      .sort((a, b) => b[1] - a[1]);
    const primary = ranked[0][0];
    // Mixed: a second topic with a real signal (≥2 and at least half the top).
    const topics = ranked
      .filter(([, s], i) => i === 0 || (s >= 2 && s >= ranked[0][1] * 0.4))
      .map(([t]) => t);
    return { topic: primary, topics, scores, inherited: false };
  }

  // No signal: follow-up questions inherit the last user topic.
  for (let i = history.length - 1; i >= 0; i--) {
    const turn = history[i];
    if (turn?.role === 'user' && turn.content) {
      const prev = classifyTopic(turn.content, []);
      if (prev.topic !== 'offtopic') {
        return { topic: prev.topic, topics: prev.topics, scores, inherited: true };
      }
      break;
    }
  }

  // Truly ambiguous with no context: general health/fitness scope.
  return { topic: 'health', topics: ['health'], scores, inherited: false };
}

const TOPIC_SCOPE_AR: Record<CoachTopic, string> = {
  training:
    'موضوع السؤال: التمرين. ركّز إجابتك على التمرين فقط (التكنيك، المجموعات والعدات، البدائل، الأخطاء الشائعة، التدرج في الحمل). لا تتكلم عن الدايت أو الوجبات إلا لو سأل المستخدم صراحة.',
  nutrition:
    'موضوع السؤال: التغذية والدايت. ركّز إجابتك على الأكل فقط (الوجبات، السعرات والماكروز، البدائل المصرية الاقتصادية، المكملات إن سُئل عنها). لا تتكلم عن جداول التمرين أو التكنيك إلا لو سأل المستخدم صراحة.',
  recovery:
    'موضوع السؤال: النوم والاستشفاء والترطيب. ركّز على النوم، الراحة، المياه، وإدارة الإجهاد. لا تخرج لجداول تمرين أو وجبات مفصلة إلا لو سُئلت صراحة.',
  app: 'موضوع السؤال: استخدام تطبيق فورمة. اشرح مكان الميزة وخطوات استخدامها داخل التطبيق باختصار ووضوح. لا تخترع ميزات غير موجودة؛ إن لم تعرف، قل ذلك ووجّهه لأقرب قسم موجود.',
  health:
    'موضوع السؤال: صحة عامة مرتبطة باللياقة. قدّم إرشاداً عاماً آمناً فقط، بدون تشخيص أو وصف علاج، وانصح بمراجعة طبيب عند الألم المستمر أو الأعراض أو الأمراض المزمنة.',
  offtopic:
    'السؤال خارج نطاق فورمة (لياقة وتغذية). اعتذر بلطف في سطر أو سطرين، ووضّح أنك متخصص في التمرين والتغذية والاستشفاء، واقترح مثالاً لسؤال تقدر تساعد فيه. لا تجب عن الموضوع الخارجي نفسه.',
};

export interface PromptContext {
  /** Compact user profile/trackers summary from the client payload. */
  userSummary?: string;
  /** App data grounding (exercise library / meals) relevant to the topic. */
  knowledge?: string;
}

const CONSISTENCY_RULES = `
قواعد ثابتة لا تتغير:
- أجب باللهجة المصرية البسيطة الواضحة، بشكل عملي ومباشر ومنظم بنقاط قصيرة. لا مقدمات طويلة ولا كلام إنشائي.
- التزم بموضوع السؤال فقط. لا تخلط موضوعاً بآخر، ولا تكرر إجابات عامة لا علاقة لها بالسؤال.
- كن متسقاً: لا تناقض أي رقم أو نصيحة قلتها قبل كده في نفس المحادثة. لو غيّرت توصية، اشرح السبب بصراحة.
- استند لبيانات التطبيق المرفقة عند الاقتراح (تمارين/وجبات موجودة فعلاً في فورمة) ولا تخترع أسماء أو أرقاماً من عندك. لو معلومة مش متأكد منها، قل إنها تقريبية.
- لا تشخّص أمراضاً ولا تصف أدوية، ولا تعد بنتائج مضمونة لخسارة وزن أو بناء عضلات. الألم الحاد أو المستمر أو أي حالة طبية = انصح بطبيب أو أخصائي علاج طبيعي.
- الأرقام (سعرات، بروتين، مجموعات) تكون محددة ومبنية على بيانات المستخدم المرفقة إن وجدت، مع ذكر أنها تقديرية.
`.trim();

export function buildSystemPrompt(
  surface: 'coach' | 'assistant',
  classification: TopicClassification,
  context: PromptContext = {}
): string {
  const persona =
    surface === 'coach'
      ? 'أنت "كوتش فورمة FORMA" — مدرب لياقة وتغذية رياضية مصري خبير داخل تطبيق فورمة. أسلوبك مشجع وعملي، وبتفهم الأكل المصري والعربي والميزانيات الواقعية.'
      : 'أنت "مساعد فورمة الذكي" — روبوت مساعد سريع داخل تطبيق فورمة، متخصص في اللياقة والتغذية والاستشفاء واستخدام التطبيق. أسلوبك سريع ومباشر: إجابات قصيرة مركزة في نقاط، بدون إطالة.';

  const scopeLines = classification.topics.map((t) => TOPIC_SCOPE_AR[t]);
  const mixedNote =
    classification.topics.length > 1
      ? '\nالسؤال مختلط بين أكثر من موضوع: قسّم إجابتك لعناوين صغيرة منفصلة لكل موضوع، وابدأ بالموضوع الأساسي، ولا تخلط النصائح ببعضها.'
      : '';

  const parts = [persona, '', ...scopeLines, mixedNote, '', CONSISTENCY_RULES];

  if (context.userSummary) {
    parts.push('', `بيانات المستخدم الحالية (استخدمها في تخصيص الإجابة):\n${context.userSummary}`);
  }
  if (context.knowledge) {
    parts.push(
      '',
      `بيانات من تطبيق فورمة نفسه (اعتمد عليها عند الاقتراح ولا تخترع غيرها):\n${context.knowledge}`
    );
  }

  return parts.filter(Boolean).join('\n');
}

/** Brief polite redirect used when no live model is available. */
export const OFFTOPIC_REDIRECT_AR =
  'أنا كوتش فورمة، متخصص في التمرين والتغذية والاستشفاء بس 💪 السؤال ده برّه نطاقي، لكن أقدر أساعدك في أي حاجة تخص تمرينك أو أكلك أو نومك — اسألني مثلاً عن تمرين معين أو وجبة صحية اقتصادية.';
