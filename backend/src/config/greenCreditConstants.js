/**
 * Centralized Green Credit & Badge System Constants and Calculators
 */

export const CREDIT_REWARD = 20;
export const FRAUD_PENALTY = 40;
export const REVERSAL_AMOUNT = -20;

export const TRANSACTION_TYPES = {
  EARNED: 'EARNED',
  PENALTY: 'PENALTY',
  REVERSAL: 'REVERSAL'
};

export const CREDIT_DECISIONS = {
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  FRAUD: 'FRAUD',
  REVERSED: 'REVERSED'
};

export const BADGE_TIERS = [
  {
    id: 'eco_beginner',
    name: 'Eco Beginner',
    icon: '🌱',
    minCredits: 0,
    maxCredits: 99,
    description: 'Starting your civic journey towards a cleaner city.'
  },
  {
    id: 'waste_reporter',
    name: 'Waste Reporter',
    icon: '♻️',
    minCredits: 100,
    maxCredits: 249,
    description: 'Actively identifying and reporting waste in public areas.'
  },
  {
    id: 'green_citizen',
    name: 'Green Citizen',
    icon: '🌿',
    minCredits: 250,
    maxCredits: 499,
    description: 'Dedicated contributor maintaining neighborhood cleanliness.'
  },
  {
    id: 'eco_hero',
    name: 'Eco Hero',
    icon: '⭐',
    minCredits: 500,
    maxCredits: 999,
    description: 'Major civic hero with dozens of verified cleanups.'
  },
  {
    id: 'clean_city_champion',
    name: 'Clean City Champion',
    icon: '🏆',
    minCredits: 1000,
    maxCredits: 1999,
    description: 'City champion leading municipal waste management.'
  },
  {
    id: 'waste_warrior',
    name: 'Waste Warrior',
    icon: '⚔️',
    minCredits: 2000,
    maxCredits: 4999,
    description: 'Veteran waste warrior eliminating pollution hotspots.'
  },
  {
    id: 'nirmalam_ambassador',
    name: 'Nirmalam Ambassador',
    icon: '👑',
    minCredits: 5000,
    maxCredits: Infinity,
    description: 'Highest civic honor in smart waste governance.'
  }
];

/**
 * Determine badge tier based on credit balance
 * Note: Negative balances correctly return Eco Beginner
 */
export const getBadgeForCredits = (credits = 0) => {
  const c = typeof credits === 'number' ? credits : parseInt(credits, 10) || 0;
  if (c < 100) return BADGE_TIERS[0];
  for (let i = BADGE_TIERS.length - 1; i >= 0; i--) {
    if (c >= BADGE_TIERS[i].minCredits) {
      return BADGE_TIERS[i];
    }
  }
  return BADGE_TIERS[0];
};

/**
 * Calculate progress metrics towards the next tier
 */
export const getBadgeProgress = (credits = 0) => {
  const currentCredits = typeof credits === 'number' ? credits : parseInt(credits, 10) || 0;
  const currentBadge = getBadgeForCredits(currentCredits);
  const currentIndex = BADGE_TIERS.findIndex(b => b.id === currentBadge.id);
  const nextBadge = currentIndex < BADGE_TIERS.length - 1 ? BADGE_TIERS[currentIndex + 1] : null;

  if (!nextBadge) {
    return {
      currentCredits,
      currentBadge,
      nextBadge: null,
      creditsRequired: 5000,
      remainingCredits: 0,
      percentage: 100,
      isMaxTier: true
    };
  }

  const nextThreshold = nextBadge.minCredits;
  const remainingCredits = Math.max(0, nextThreshold - currentCredits);

  // For negative credits, percentage is 0 and remaining is nextThreshold - currentCredits
  let percentage = 0;
  if (currentCredits >= currentBadge.minCredits) {
    const tierSpan = nextThreshold - currentBadge.minCredits;
    const progressInTier = currentCredits - currentBadge.minCredits;
    percentage = Math.min(100, Math.max(0, Math.round((progressInTier / tierSpan) * 100)));
  }

  return {
    currentCredits,
    currentBadge,
    nextBadge,
    creditsRequired: nextThreshold,
    remainingCredits,
    percentage,
    isMaxTier: false
  };
};

export default {
  CREDIT_REWARD,
  FRAUD_PENALTY,
  REVERSAL_AMOUNT,
  TRANSACTION_TYPES,
  CREDIT_DECISIONS,
  BADGE_TIERS,
  getBadgeForCredits,
  getBadgeProgress
};
