import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(
  process.cwd(),
  fs.existsSync(path.resolve(process.cwd(), 'firestore.rules'))
    ? 'firestore.rules'
    : 'DRAFT_firestore.rules'
);
const rulesSource = fs.readFileSync(rulesPath, 'utf8');

test('Dirty Dozen #1–#12: Hardened Eight Pillars static security assertions', () => {
  // 1. Default-deny catch-all first
  assert.ok(
    rulesSource.includes('match /{document=**}') &&
      rulesSource.includes('allow read, write: if false;'),
    'Default-deny catch-all must exist'
  );

  // 2. Path variable ID poisoning guard
  assert.ok(
    rulesSource.includes("id.matches('^[a-zA-Z0-9_\\\\-]+$')"),
    'isValidId regex guard must exist'
  );

  // 3. Verified email guard against admin email spoofing (#4)
  assert.ok(
    rulesSource.includes('request.auth.token.email_verified == true'),
    'Verified email check required for writes and admin bootstrap'
  );

  // 4. Shadow field injection guard (#1): hasAll + hasOnly in blueprints
  assert.ok(
    rulesSource.includes('data.keys().hasAll(') &&
      rulesSource.includes('data.keys().hasOnly('),
    'Strict create key allowlists required'
  );

  // 5. PII isolation on orders and userProfiles (#3)
  assert.ok(
    rulesSource.includes('existing().userId == request.auth.uid || isAdmin()') &&
      rulesSource.includes('resource.data.userId == request.auth.uid || isAdmin()'),
    'Orders and LINE notifications must isolate PII to owner or admin'
  );

  // 6. Stock inflation & price tampering guard (#5, #6)
  assert.ok(
    rulesSource.includes("affectedKeys().hasOnly(['stock', 'totalSold', 'updatedAt'])") &&
      rulesSource.includes('incoming().stock < existing().stock'),
    'Shoppers can only decrement stock and cannot alter price'
  );

  // 7. Order status shortcutting guard (#7, #8)
  assert.ok(
    rulesSource.includes("incoming().status == 'paid'") &&
      rulesSource.includes("affectedKeys().hasOnly(['status', 'updatedAt'])"),
    'Orders must start as paid and only admins can advance status'
  );

  // 8. Referential integrity on LINE notifications and Stock logs (#9)
  assert.ok(
    rulesSource.includes('exists(/databases/$(database)/documents/orders/$(incoming().orderId))') &&
      rulesSource.includes('exists(/databases/$(database)/documents/products/$(incoming().productId))'),
    'Foreign key existence checks required'
  );

  // 9. Strict server timestamp integrity (#10)
  assert.ok(
    rulesSource.includes('incoming().createdAt == request.time') &&
      rulesSource.includes('incoming().updatedAt == request.time'),
    'Server request.time enforcement required'
  );

  // 10. Bounded string/array sizes (#12)
  assert.ok(
    rulesSource.includes('isValidStringArray(data.viewedProductIds, 20)') &&
      rulesSource.includes('data.shippingAddress.size() <= 400'),
    'Bounded array and string sizes required'
  );
});
