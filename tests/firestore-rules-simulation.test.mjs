// Simulation of firestore.rules user-doc update validation (old vs new),
// against a legacy member profile like the one that blocked activation on
// 2026-12-16. This mirrors the rules logic in JS; it does not run Firestore.
import test from 'node:test';
import assert from 'node:assert/strict';

// Legacy doc: 'fitness' goal (valid in app, missing from old rules enum),
// extra legacy field, missing budgetEGP, long photoURL, Timestamp createdAt.
const legacyProfile = {
  userId: 'uid_lara',
  email: 'notlaralory@gmail.com',
  displayName: 'lara lory',
  photoURL: 'https://example.com/' + 'x'.repeat(600),
  phone: '+151460321940',
  weightKg: 64, heightCm: 165, age: 28, gender: 'female',
  activityLevel: 'moderate', goal: 'fitness', workoutDays: 4,
  location: 'البيت',
  // budgetEGP missing (older code)
  role: 'member', accountStatus: 'active',
  subscriptionTier: 'free', subscriptionStatus: 'active',
  subscriptionPlanId: 'free', subscriptionExpiresAt: null,
  createdAt: { seconds: 1797000000, nanoseconds: 0 }, // Timestamp, not string
  updatedAt: '2026-12-16T09:00:00.000Z',
  geminiChatMigrated: true, // legacy extra field
};

const userPatch = {
  subscriptionTier: 'vip', subscriptionStatus: 'active',
  subscriptionPlanId: 'vip_monthly',
  subscriptionExpiresAt: '2027-01-15T09:00:00.000Z',
  accountStatus: 'active', updatedAt: '2026-12-16T10:31:00.000Z',
};
const incoming = { ...legacyProfile, ...userPatch };

// --- OLD isValidUserProfile (full-doc revalidation on update) ---
function oldValidProfile(d) {
  const required = ['userId','email','displayName','weightKg','heightCm','age','gender','activityLevel','goal','workoutDays','location','budgetEGP'];
  const allowed = new Set([...required,'photoURL','phone','role','accountStatus','subscriptionTier','subscriptionStatus','subscriptionPlanId','subscriptionExpiresAt','createdAt','updatedAt','lastLoginAt']);
  return required.every((k) => k in d)
    && Object.keys(d).every((k) => allowed.has(k))
    && d.photoURL.length <= 500
    && ['fat_loss','muscle_gain','recomp','maintenance'].includes(d.goal)
    && (d.createdAt == null || typeof d.createdAt === 'string');
}

// --- NEW isValidUserProfileUpdate (privilege fields only) ---
function newValidProfileUpdate(d) {
  const ok = (k, vals) => !(k in d) || vals.includes(d[k]);
  const optStr = (k, n) => !(k in d) || d[k] == null || (typeof d[k] === 'string' && d[k].length <= n);
  return ok('role', ['member','admin','super_admin'])
    && ok('accountStatus', ['active','suspended'])
    && ok('subscriptionTier', ['free','pro','vip'])
    && ok('subscriptionStatus', ['active','trial','expired','canceled'])
    && optStr('subscriptionPlanId', 64) && optStr('subscriptionExpiresAt', 64);
}

const affected = Object.keys(userPatch).filter((k) => legacyProfile[k] !== incoming[k]);
const ADMIN_KEYS = new Set(['accountStatus','subscriptionTier','subscriptionStatus','subscriptionPlanId','subscriptionExpiresAt','updatedAt','displayName','photoURL','phone','weightKg','heightCm','age','gender','activityLevel','goal','workoutDays','location','budgetEGP','lastLoginAt']);
const MEMBER_KEYS = new Set(['displayName','photoURL','phone','weightKg','heightCm','age','gender','activityLevel','goal','workoutDays','location','budgetEGP','updatedAt','lastLoginAt']);

test('old rules reject activation on legacy profile (reproduces permission-denied)', () => {
  assert.equal(oldValidProfile(incoming), false);
});

test('new rules accept admin activation on same legacy profile', () => {
  assert.equal(newValidProfileUpdate(incoming), true);
  assert.ok(affected.every((k) => ADMIN_KEYS.has(k)), `affected: ${affected}`);
});

test('member still cannot self-activate (affectedKeys guard)', () => {
  assert.equal(affected.every((k) => MEMBER_KEYS.has(k)), false);
});

test('admin still cannot change role (not in admin keys)', () => {
  assert.equal(ADMIN_KEYS.has('role'), false);
});
