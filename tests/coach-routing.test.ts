import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyTopic,
  buildSystemPrompt,
  normalizeArabic,
} from '../src/lib/coach-routing.ts';

test('training question stays training', () => {
  const c = classifyTopic('إزاي أعمل سكوات صح من غير ما ركبتي توجعني؟');
  assert.equal(c.topic, 'training');
  assert.deepEqual(c.topics, ['training']);
});

test('diet question stays nutrition', () => {
  const c = classifyTopic('أكل إيه في الفطار عشان أشبع وبروتين عالي؟');
  assert.equal(c.topic, 'nutrition');
  assert.deepEqual(c.topics, ['nutrition']);
});

test('supplement question is nutrition, not training', () => {
  const c = classifyTopic('الكرياتين آخده إمتى وبجرعة قد إيه؟');
  assert.equal(c.topic, 'nutrition');
});

test('mixed training + diet question is explicit', () => {
  const c = classifyTopic('أتمرن صدر إزاي في الجيم وآكل إيه بعد التمرين عشان البروتين؟');
  assert.ok(c.topics.includes('training'));
  assert.ok(c.topics.includes('nutrition'));
  assert.ok(c.topics.length > 1);
});

test('sleep question is recovery', () => {
  const c = classifyTopic('بنوم ٥ ساعات بس وعضلاتي وجعاني، أعمل إيه للاستشفاء؟');
  assert.equal(c.topic, 'recovery');
});

test('app usage question is app topic', () => {
  const c = classifyTopic('إزاي أفعّل اشتراك البرو في التطبيق وأدفع بانستاباي؟');
  assert.equal(c.topic, 'app');
});

test('off-topic question redirects', () => {
  const c = classifyTopic('مين كسب ماتش الأهلي والزمالك امبارح؟');
  assert.equal(c.topic, 'offtopic');
});

test('off-topic with fitness mention is not redirected', () => {
  const c = classifyTopic('سعر الدولار طالع، أعمل دايت اقتصادي إزاي؟');
  assert.notEqual(c.topic, 'offtopic');
  assert.equal(c.topic, 'nutrition');
});

test('greeting goes to app welcome', () => {
  const c = classifyTopic('ازيك يا كوتش');
  assert.equal(c.topic, 'app');
});

test('follow-up inherits previous topic', () => {
  const c = classifyTopic('طب وبديله إيه؟', [
    { role: 'user', content: 'تمرين البنش بالبار صعب عليّ' },
    { role: 'assistant', content: 'جرب الدمبل' },
  ]);
  assert.equal(c.topic, 'training');
  assert.equal(c.inherited, true);
});

test('health question with pain stays health-scoped', () => {
  const c = classifyTopic('عندي ألم في ضهري وضغط الدم عالي، أتعامل إزاي؟');
  assert.equal(c.topic, 'health');
});

test('normalization handles hamza and taa marbuta variants', () => {
  assert.equal(normalizeArabic('إزاي أتمرن؟'), 'ازاي اتمرن؟');
  const c = classifyTopic('عايز وجبة عشاء خفيفة');
  assert.equal(c.topic, 'nutrition');
});

test('system prompt scopes topic and carries consistency rules', () => {
  const c = classifyTopic('أعمل تمرين ضغط إزاي في البيت؟');
  const prompt = buildSystemPrompt('coach', c, {
    userSummary: 'الوزن: 80 كجم',
    knowledge: 'تمرين الضغط الكلاسيكي — 3 مجموعات',
  });
  assert.match(prompt, /موضوع السؤال: التمرين/);
  assert.match(prompt, /لا تناقض/);
  assert.match(prompt, /الوزن: 80 كجم/);
  assert.match(prompt, /تمرين الضغط الكلاسيكي/);
  assert.doesNotMatch(prompt, /موضوع السؤال: التغذية/);
});

test('assistant persona is fast and direct', () => {
  const c = classifyTopic('أشرب مياه قد إيه في اليوم؟');
  const prompt = buildSystemPrompt('assistant', c);
  assert.match(prompt, /مساعد فورمة الذكي/);
  assert.match(prompt, /النوم والاستشفاء والترطيب/);
});
