import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADMIN_EMAIL,
  FREE_DAILY_AI_LIMIT,
  isAdminEmail,
  isAdminUser,
  getEffectiveTier,
  isSubscriptionActive,
  getDaysRemaining,
  canAccessFeature,
  calculateExpiryIso,
  calculateAdminStats,
  sanitizeMemberProfileUpdate,
  validateSubscriptionRequestInput,
  getPlanPriceEGP,
} from '../src/utils/subscription';

const NOW = Date.parse('2026-11-20T12:00:00.000Z');
const FUTURE_30D = new Date(NOW + 30 * 24 * 60 * 60 * 1000).toISOString();
const PAST_5D = new Date(NOW - 5 * 24 * 60 * 60 * 1000).toISOString();

test('admin identity checks enforce verified email and case-insensitivity', () => {
  assert.equal(isAdminEmail(ADMIN_EMAIL), true);
  assert.equal(isAdminEmail('FOUDA120691@GMAIL.COM'), true);
  assert.equal(isAdminEmail('attacker@example.com'), false);

  assert.equal(isAdminUser({ role: 'member' }, ADMIN_EMAIL, true), true);
  assert.equal(isAdminUser({ role: 'member' }, ADMIN_EMAIL, false), false);
  assert.equal(isAdminUser({ role: 'admin' }, 'other@example.com', true), true);
  assert.equal(isAdminUser({ role: 'admin' }, 'other@example.com', false), false);
});

test('effective tier and expiry handle active, expired, suspended, and admin states', () => {
  assert.equal(
    getEffectiveTier({ email: ADMIN_EMAIL, role: 'admin', subscriptionTier: 'free' }, NOW),
    'vip'
  );
  assert.equal(
    getEffectiveTier(
      {
        email: 'member@test.com',
        role: 'member',
        accountStatus: 'active',
        subscriptionTier: 'pro',
        subscriptionStatus: 'active',
        subscriptionExpiresAt: FUTURE_30D,
      },
      NOW
    ),
    'pro'
  );
  // Expired Pro downgrades to free
  assert.equal(
    getEffectiveTier(
      {
        email: 'expired@test.com',
        role: 'member',
        accountStatus: 'active',
        subscriptionTier: 'pro',
        subscriptionStatus: 'active',
        subscriptionExpiresAt: PAST_5D,
      },
      NOW
    ),
    'free'
  );
  // Suspended VIP downgrades & blocks access
  assert.equal(
    isSubscriptionActive(
      {
        email: 'suspended@test.com',
        role: 'member',
        accountStatus: 'suspended',
        subscriptionTier: 'vip',
        subscriptionStatus: 'active',
        subscriptionExpiresAt: FUTURE_30D,
      },
      NOW
    ),
    false
  );
  assert.equal(getDaysRemaining(FUTURE_30D, NOW), 30);
  assert.equal(getDaysRemaining(PAST_5D, NOW), 0);
});

test('feature entitlements enforce free daily AI quota, pro unlock, and VIP bioscience lab', () => {
  const freeProfile = {
    email: 'free@test.com',
    role: 'member' as const,
    accountStatus: 'active' as const,
    subscriptionTier: 'free' as const,
  };
  const proProfile = {
    ...freeProfile,
    subscriptionTier: 'pro' as const,
    subscriptionStatus: 'active' as const,
    subscriptionExpiresAt: FUTURE_30D,
  };
  const vipProfile = {
    ...proProfile,
    subscriptionTier: 'vip' as const,
  };

  // Free user: AI tools completely blocked (Pro & VIP only)
  assert.equal(FREE_DAILY_AI_LIMIT, 0);
  const freeChatAttempt = canAccessFeature(freeProfile, 'ai_chat', 0, NOW);
  assert.equal(freeChatAttempt.allowed, false);
  assert.equal(freeChatAttempt.requiredTier, 'pro');
  assert.equal(freeChatAttempt.remainingFreeQuota, 0);

  assert.equal(canAccessFeature(freeProfile, 'meal_alternatives_full', 0, NOW).allowed, false);
  assert.equal(canAccessFeature(freeProfile, 'meal_alternatives_full', 0, NOW).requiredTier, 'pro');
  assert.equal(canAccessFeature(freeProfile, 'vault_commands', 0, NOW).allowed, false);
  assert.equal(canAccessFeature(freeProfile, 'strength_analytics', 0, NOW).allowed, false);
  assert.equal(canAccessFeature(freeProfile, 'bioscience_lab', 0, NOW).allowed, false);

  // Pro unlocks AI chat, all 5 alternatives, all 10 vault commands & strength analytics, but bioscience lab requires VIP
  assert.equal(canAccessFeature(proProfile, 'ai_chat', 99, NOW).allowed, true);
  assert.equal(canAccessFeature(proProfile, 'meal_alternatives_full', 0, NOW).allowed, true);
  assert.equal(canAccessFeature(proProfile, 'vault_commands', 0, NOW).allowed, true);
  assert.equal(canAccessFeature(proProfile, 'strength_analytics', 0, NOW).allowed, false);
  assert.equal(canAccessFeature(proProfile, 'bioscience_lab', 0, NOW).allowed, false);
  assert.equal(canAccessFeature(proProfile, 'bioscience_lab', 0, NOW).requiredTier, 'vip');

  // VIP unlocks everything
  assert.equal(canAccessFeature(vipProfile, 'ai_chat', 999, NOW).allowed, true);
  assert.equal(canAccessFeature(vipProfile, 'meal_alternatives_full', 0, NOW).allowed, true);
  assert.equal(canAccessFeature(vipProfile, 'vault_commands', 0, NOW).allowed, true);
  assert.equal(canAccessFeature(vipProfile, 'strength_analytics', 0, NOW).allowed, true);
  assert.equal(canAccessFeature(vipProfile, 'bioscience_lab', 0, NOW).allowed, true);

  // Suspended user blocked from all features
  const suspendedCheck = canAccessFeature(
    { ...vipProfile, accountStatus: 'suspended' },
    'ai_chat',
    0,
    NOW
  );
  assert.equal(suspendedCheck.allowed, false);
});

test('slot-level helpers enforce Free limits (2 alternatives, 0 AI vault commands) vs full Pro/VIP access', async () => {
  const { getMaxUnlockedAlternatives, isMealAlternativeUnlocked, isVaultCommandUnlocked } = await import(
    '../src/utils/subscription'
  );
  assert.equal(getMaxUnlockedAlternatives('free'), 2);
  assert.equal(getMaxUnlockedAlternatives('pro'), 5);
  assert.equal(getMaxUnlockedAlternatives('vip'), 5);

  assert.equal(isMealAlternativeUnlocked('free', 0), true);
  assert.equal(isMealAlternativeUnlocked('free', 1), true);
  assert.equal(isMealAlternativeUnlocked('free', 2), false);
  assert.equal(isMealAlternativeUnlocked('free', 4), false);
  assert.equal(isMealAlternativeUnlocked('pro', 4), true);
  assert.equal(isMealAlternativeUnlocked('vip', 4), true);

  // Free users cannot use any AI vault command (Pro & VIP only)
  assert.equal(isVaultCommandUnlocked('free', 1), false);
  assert.equal(isVaultCommandUnlocked('free', 2), false);
  assert.equal(isVaultCommandUnlocked('free', 3), false);
  assert.equal(isVaultCommandUnlocked('free', 10), false);
  assert.equal(isVaultCommandUnlocked('pro', 1), true);
  assert.equal(isVaultCommandUnlocked('pro', 10), true);
  assert.equal(isVaultCommandUnlocked('vip', 10), true);
});

test('sanitizeMemberProfileUpdate strips privilege-escalation fields', () => {
  const maliciousPayload = {
    weightKg: 82,
    goal: 'muscle_gain',
    role: 'admin',
    subscriptionTier: 'vip',
    subscriptionStatus: 'active',
    accountStatus: 'active',
    subscriptionExpiresAt: FUTURE_30D,
    userId: 'other-uid',
  };
  const cleaned = sanitizeMemberProfileUpdate(maliciousPayload);
  assert.deepEqual(cleaned, { weightKg: 82, goal: 'muscle_gain' });
  assert.equal('role' in cleaned, false);
  assert.equal('subscriptionTier' in cleaned, false);
  assert.equal('userId' in cleaned, false);
});

test('calculateExpiryIso extends active expiry rather than resetting from now', () => {
  const extended = calculateExpiryIso(FUTURE_30D, 30, NOW);
  assert.equal(getDaysRemaining(extended, NOW), 60);

  const fromExpired = calculateExpiryIso(PAST_5D, 30, NOW);
  assert.equal(getDaysRemaining(fromExpired, NOW), 30);
});

test('admin analytics accurately count members, paid tiers, suspended users, and MRR', () => {
  const stats = calculateAdminStats(
    [
      { userId: 'admin', displayName: 'Admin', email: ADMIN_EMAIL, role: 'admin', accountStatus: 'active', subscriptionTier: 'vip' },
      { userId: 'u1', displayName: 'Pro1', email: 'p1@test.com', role: 'member', accountStatus: 'active', subscriptionTier: 'pro', subscriptionStatus: 'active', subscriptionExpiresAt: FUTURE_30D },
      { userId: 'u2', displayName: 'Vip1', email: 'v1@test.com', role: 'member', accountStatus: 'active', subscriptionTier: 'vip', subscriptionStatus: 'active', subscriptionExpiresAt: FUTURE_30D },
      { userId: 'u3', displayName: 'Exp1', email: 'e1@test.com', role: 'member', accountStatus: 'active', subscriptionTier: 'pro', subscriptionStatus: 'active', subscriptionExpiresAt: PAST_5D },
      { userId: 'u4', displayName: 'Sus1', email: 's1@test.com', role: 'member', accountStatus: 'suspended', subscriptionTier: 'pro', subscriptionStatus: 'active', subscriptionExpiresAt: FUTURE_30D },
    ],
    [{ status: 'pending' }, { status: 'approved' }, { status: 'pending' }],
    NOW
  );

  assert.equal(stats.totalMembers, 5);
  assert.equal(stats.proCount, 1);
  assert.equal(stats.vipCount, 1);
  assert.equal(stats.activeSubscribers, 2);
  assert.equal(stats.suspendedCount, 1);
  assert.equal(stats.pendingRequests, 2);
  assert.equal(
    stats.estimatedMonthlyRevenueEGP,
    getPlanPriceEGP('pro', 'monthly') + getPlanPriceEGP('vip', 'monthly')
  );
});

test('subscription request validation rejects bad phones/references and computes authoritative price', () => {
  const badPhone = validateSubscriptionRequestInput({
    requestedTier: 'pro',
    billingCycle: 'monthly',
    paymentMethod: 'instapay',
    paymentReference: 'REF-1234',
    contactPhone: 'abc',
  });
  assert.equal(badPhone.valid, false);

  const missingRef = validateSubscriptionRequestInput({
    requestedTier: 'pro',
    billingCycle: 'monthly',
    paymentMethod: 'vodafone_cash',
    paymentReference: '',
    contactPhone: '01012345678',
  });
  assert.equal(missingRef.valid, false);

  const ok = validateSubscriptionRequestInput({
    requestedTier: 'vip',
    billingCycle: 'quarterly',
    paymentMethod: 'instapay',
    paymentReference: 'IPN-998877',
    contactPhone: '+20 101 234 5678',
    notes: 'تم التحويل',
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.value?.amountEGP, getPlanPriceEGP('vip', 'quarterly'));
  assert.equal(ok.value?.durationDays, 90);
});
