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

test('pre-workout breakfast question is nutrition, not training', () => {
  const c = classifyTopic('أفطر إيه قبل التمرين؟');
  assert.equal(c.topic, 'nutrition');
});

test('post-workout food question is nutrition first', () => {
  const c = classifyTopic('آكل إيه بعد التمرين عشان البروتين؟');
  assert.equal(c.topic, 'nutrition');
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

import { selectKnowledge } from '../src/lib/coach-knowledge.ts';

test('creatine timing question is nutrition with supplement knowledge', () => {
  const c = classifyTopic('آخد الكرياتين قبل التمرين ولا بعده؟');
  assert.equal(c.topic, 'nutrition');
  const k = selectKnowledge(c.topics, 'آخد الكرياتين قبل التمرين ولا بعده؟');
  assert.match(k || '', /3-5 جم يومياً/);
});

test('protein dose question gets ISSN range', () => {
  const q = 'محتاج بروتين قد إيه في اليوم عشان أبني عضلات؟';
  const c = classifyTopic(q);
  assert.equal(c.topic, 'nutrition');
  assert.match(selectKnowledge(c.topics, q) || '', /1\.4-2\.0 جم\/كجم/);
});

test('volume question is training with set ranges', () => {
  const q = 'أعمل كام مجموعة للصدر في الأسبوع؟';
  const c = classifyTopic(q);
  assert.equal(c.topic, 'training');
  assert.match(selectKnowledge(c.topics, q) || '', /مجموعات فعالة لكل عضلة/);
});

test('squat technique question carries squat cues, not diet', () => {
  const q = 'إزاي أعمل سكوات صح؟';
  const c = classifyTopic(q);
  const k = selectKnowledge(c.topics, q) || '';
  assert.match(k, /تكنيك التمرين المطلوب/);
  assert.doesNotMatch(k, /جبنة قريش/);
});

test('ramadan suhoor question gets ramadan slice', () => {
  const q = 'آكل إيه في السحور في رمضان عشان أحافظ على عضلاتي؟';
  const c = classifyTopic(q);
  assert.equal(c.topic, 'nutrition');
  assert.match(selectKnowledge(c.topics, q) || '', /السحور متأخر/);
});

test('sleep question is recovery with sleep guidance', () => {
  const q = 'بنوم 5 ساعات وعضلاتي وجعاني على طول';
  const c = classifyTopic(q);
  assert.equal(c.topic, 'recovery');
  assert.match(selectKnowledge(c.topics, q) || '', /7-9 ساعات/);
});

test('mixed question carries both topics and both knowledge cores', () => {
  const q = 'أتمرن صدر إزاي وآكل إيه بعد التمرين؟';
  const c = classifyTopic(q);
  assert.ok(c.topics.includes('training'));
  assert.ok(c.topics.includes('nutrition'));
  const k = selectKnowledge(c.topics, q) || '';
  assert.match(k, /توقيت الأكل حوالين التمرين|السعرات والماكروز/);
});

test('knowledge selection is token-capped', () => {
  const q = 'عايز أعرف كل حاجة عن البروتين والكرياتين والسعرات والفول والتمرين والمجموعات والنوم والمياه';
  const c = classifyTopic(q);
  const k = selectKnowledge(c.topics, q) || '';
  assert.ok(k.length < 6000, `knowledge too long: ${k.length}`);
});
