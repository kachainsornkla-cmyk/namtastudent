import type {
  FragranceFamily,
  PerfumeProduct,
  RecommendationItem,
  UserBehaviorProfile,
} from '../types';

export const FAMILY_LABELS_THAI: Record<FragranceFamily, string> = {
  Woody: 'วูดดี้และไม้หอม',
  Floral: 'ฟลอรัลและดอกไม้',
  Citrus: 'ซิตรัสสดชื่น',
  Oud: 'อูดและเครื่องเทศ',
  Fresh: 'เฟรชสะอาดบางเบา',
  Discovery: 'ชุดทดลองกลิ่น',
};

export type BehaviorAction = 'view' | 'filter' | 'cart' | 'purchase';

const ACTION_WEIGHTS: Record<BehaviorAction, number> = {
  filter: 2,
  view: 4,
  cart: 8,
  purchase: 14,
};

function appendBoundedUnique(list: string[], id: string, max: number): string[] {
  const next = [id, ...list.filter((item) => item !== id)];
  return next.slice(0, max);
}

export function createInitialBehaviorProfile(
  userId: string = 'guest-session',
  displayName: string = 'ผู้เยี่ยมชม'
): UserBehaviorProfile {
  return {
    userId,
    displayName,
    lineDisplayName: '',
    viewedProductIds: [],
    cartedProductIds: [],
    purchasedProductIds: [],
    woodyScore: 0,
    floralScore: 0,
    citrusScore: 0,
    oudScore: 0,
    freshScore: 0,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Pure state reducer updating a user's behavioral scent affinity profile.
 */
export function recordBehaviorSignal(
  profile: UserBehaviorProfile,
  action: BehaviorAction,
  family: FragranceFamily,
  productId?: string
): UserBehaviorProfile {
  const weight = ACTION_WEIGHTS[action];
  const next: UserBehaviorProfile = {
    ...profile,
    updatedAt: new Date().toISOString(),
  };

  if (family === 'Woody') next.woodyScore = Math.min(10000, next.woodyScore + weight);
  if (family === 'Floral') next.floralScore = Math.min(10000, next.floralScore + weight);
  if (family === 'Citrus') next.citrusScore = Math.min(10000, next.citrusScore + weight);
  if (family === 'Oud') next.oudScore = Math.min(10000, next.oudScore + weight);
  if (family === 'Fresh') next.freshScore = Math.min(10000, next.freshScore + weight);

  if (productId) {
    if (action === 'view') {
      next.viewedProductIds = appendBoundedUnique(next.viewedProductIds, productId, 20);
    } else if (action === 'cart') {
      next.cartedProductIds = appendBoundedUnique(next.cartedProductIds, productId, 20);
    } else if (action === 'purchase') {
      next.purchasedProductIds = appendBoundedUnique(
        next.purchasedProductIds,
        productId,
        20
      );
    }
  }

  return next;
}

export function getDominantFamily(profile: UserBehaviorProfile): {
  family: FragranceFamily | null;
  totalSignals: number;
} {
  const scores: Array<{ family: FragranceFamily; score: number }> = [
    { family: 'Woody', score: profile.woodyScore },
    { family: 'Floral', score: profile.floralScore },
    { family: 'Citrus', score: profile.citrusScore },
    { family: 'Oud', score: profile.oudScore },
    { family: 'Fresh', score: profile.freshScore },
  ];

  const totalSignals = scores.reduce((acc, item) => acc + item.score, 0);
  if (totalSignals === 0) {
    return { family: null, totalSignals: 0 };
  }

  scores.sort((a, b) => b.score - a.score);
  return { family: scores[0].family, totalSignals };
}

function getFamilyScore(
  profile: UserBehaviorProfile,
  family: FragranceFamily
): number {
  switch (family) {
    case 'Woody':
      return profile.woodyScore;
    case 'Floral':
      return profile.floralScore;
    case 'Citrus':
      return profile.citrusScore;
    case 'Oud':
      return profile.oudScore;
    case 'Fresh':
      return profile.freshScore;
    case 'Discovery':
      return Math.round(
        (profile.woodyScore +
          profile.floralScore +
          profile.citrusScore +
          profile.oudScore +
          profile.freshScore) /
          4
      );
  }
}

/**
 * Generates ranked personalized fragrance recommendations based on real
 * behavioral interactions (views, filters, cart additions, purchases, shared notes).
 */
export function computePersonalizedRecommendations(
  products: PerfumeProduct[],
  profile: UserBehaviorProfile,
  limitCount: number = 3
): RecommendationItem[] {
  const interactedIds = new Set([
    ...profile.viewedProductIds,
    ...profile.cartedProductIds,
    ...profile.purchasedProductIds,
  ]);

  const interactedProducts = products.filter((p) => interactedIds.has(p.id));
  const preferredNoteSet = new Set<string>();
  interactedProducts.forEach((p) => {
    [...p.topNotes, ...p.heartNotes, ...p.baseNotes].forEach((n) =>
      preferredNoteSet.add(n)
    );
  });

  const { totalSignals } = getDominantFamily(profile);

  const scored: RecommendationItem[] = products.map((product) => {
    const familyScore = getFamilyScore(profile, product.family);
    const allNotes = [...product.topNotes, ...product.heartNotes, ...product.baseNotes];
    const matchedNotes = allNotes.filter((n) => preferredNoteSet.has(n));

    const isViewed = profile.viewedProductIds.includes(product.id);
    const isCarted = profile.cartedProductIds.includes(product.id);
    const isPurchased = profile.purchasedProductIds.includes(product.id);

    // Base score combines behavioral affinity + note overlap + bestseller popularity
    let score = 0;
    if (totalSignals > 0) {
      score += familyScore * 3.2;
      score += matchedNotes.length * 6;
      if (isCarted) score += 10;
      else if (isViewed) score += 5;
      // Encourage complementary discovery if already purchased
      if (isPurchased) score -= 12;
    }

    // Gentle popularity tie-breaker normalized from real totalSold
    score += Math.min(18, product.totalSold * 0.15);

    // Deprioritize out-of-stock items
    if (product.stock <= 0) {
      score -= 100;
    }

    let reasonThai: string;
    if (totalSignals === 0) {
      reasonThai =
        product.totalSold >= 60
          ? `กลิ่นยอดนิยมประจำห้องปรุง (${product.totalSold} ขวดที่จำหน่ายแล้ว)`
          : `แนะนำสำหรับเริ่มต้นค้นหาเอกลักษณ์กลิ่นแนว${FAMILY_LABELS_THAI[product.family]}`;
    } else if (isCarted) {
      reasonThai = `อยู่ในความสนใจของคุณ — กลิ่นแนว${FAMILY_LABELS_THAI[product.family]}ที่เพิ่งเลือกไว้`;
    } else if (matchedNotes.length > 0 && familyScore > 0) {
      reasonThai = `ตรงกับพฤติกรรมกลุ่ม${FAMILY_LABELS_THAI[product.family]} และโน้ต ${matchedNotes.slice(0, 2).join(', ')}`;
    } else if (familyScore > 0) {
      reasonThai = `สอดคล้องกับกลุ่มกลิ่น${FAMILY_LABELS_THAI[product.family]}ที่คุณเข้าชมล่าสุด`;
    } else if (matchedNotes.length > 0) {
      reasonThai = `มีโครงสร้างกลิ่นโน้ต ${matchedNotes.slice(0, 2).join(', ')} ใกล้เคียงกับขวดที่คุณสนใจ`;
    } else if (product.family === 'Discovery') {
      reasonThai = 'ชุดทดลอง 5 กลิ่นหลักเพื่อค้นหาเอกลักษณ์ก่อนเลือกขวดใหญ่';
    } else {
      reasonThai = `กลิ่นแนะนำคู่ขนานแนว${FAMILY_LABELS_THAI[product.family]}ที่ได้รับความนิยมสูง`;
    }

    const affinityPercent =
      totalSignals === 0
        ? Math.min(94, 76 + Math.round(Math.min(18, product.totalSold * 0.2)))
        : Math.min(99, Math.max(62, Math.round(64 + Math.min(35, score * 0.7))));

    return {
      product,
      score,
      affinityPercent,
      reasonThai,
      matchedNotes: matchedNotes.slice(0, 3),
    };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limitCount);
}
