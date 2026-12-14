import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCrc16Ccitt,
  generatePromptPayPayload,
  validateCreditCardForm,
  validateLuhn,
} from './promptpay';
import {
  computePersonalizedRecommendations,
  createInitialBehaviorProfile,
  recordBehaviorSignal,
} from './recommendations';
import {
  applyOrderStockDeduction,
  buildLineStatusMessage,
  computeRealTimeAnalytics,
} from './inventoryAndAnalytics';
import {
  INITIAL_ORDERS,
  INITIAL_PERFUME_CATALOG,
  INITIAL_STOCK_LOGS,
} from '../data/seedCatalog';

test('PromptPay EMVCo QR payload includes THB 764, exact amount, and valid CRC16', () => {
  const payload = generatePromptPayPayload('0819042888', 4850);
  assert.ok(payload.startsWith('000201010212'), 'Dynamic QR header expected');
  assert.ok(payload.includes('A000000677010111'), 'PromptPay AID expected');
  assert.ok(payload.includes('0066819042888'), 'Formatted Thai mobile expected');
  assert.ok(payload.includes('5303764'), 'THB currency code 764 expected');
  assert.ok(payload.includes('54074850.00'), 'Formatted amount 4850.00 expected');
  const body = payload.slice(0, -4);
  const crc = payload.slice(-4);
  assert.equal(computeCrc16Ccitt(body), crc);
});

test('Credit card validation verifies Luhn checksum, brand, expiry, and CVV', () => {
  assert.equal(validateLuhn('4242424242424242'), true);
  assert.equal(validateLuhn('4242424242424243'), false);

  const valid = validateCreditCardForm({
    cardHolder: 'SOMCHAI PRASERT',
    cardNumber: '4242 4242 4242 4242',
    expiry: '12/30',
    cvv: '842',
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.brand, 'Visa');
  assert.equal(valid.last4, '4242');

  const invalid = validateCreditCardForm({
    cardHolder: 'A',
    cardNumber: '4242 4242 4242 4243',
    expiry: '01/20',
    cvv: '12',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.cardHolder);
  assert.ok(invalid.errors.cardNumber);
  assert.ok(invalid.errors.expiry);
  assert.ok(invalid.errors.cvv);
});

test('Behavioral recommendation engine elevates interacted fragrance family', () => {
  let profile = createInitialBehaviorProfile('u1', 'Test User');
  profile = recordBehaviorSignal(profile, 'view', 'Oud', 'oud-siam-nocturne');
  profile = recordBehaviorSignal(profile, 'cart', 'Oud', 'oud-siam-nocturne');

  const recs = computePersonalizedRecommendations(
    INITIAL_PERFUME_CATALOG,
    profile,
    3
  );
  assert.equal(recs.length, 3);
  assert.equal(recs[0].product.id, 'oud-siam-nocturne');
  assert.ok(recs[0].affinityPercent >= 70);
  assert.ok(recs[0].reasonThai.length > 10);
});

test('Automatic stock management deducts stock and triggers auto-restock below threshold', () => {
  // Nocturne Oud starts at stock=3, reorderThreshold=4, autoRestockQty=10
  const result = applyOrderStockDeduction(
    INITIAL_PERFUME_CATALOG,
    [
      {
        productId: 'oud-siam-nocturne',
        name: 'Nocturne Oud Extrait',
        thaiName: 'น็อคเทิร์น อูด เอ็กซ์แทรกต์',
        family: 'Oud',
        volumeMl: 100,
        unitPriceThb: 6900,
        quantity: 2,
      },
    ],
    'SS-TEST-01',
    'u1'
  );

  assert.equal(result.ok, true);
  const oud = result.updatedProducts.find((p) => p.id === 'oud-siam-nocturne')!;
  // 3 - 2 = 1 <= threshold 4 -> auto restock +10 => 11
  assert.equal(oud.stock, 11);
  assert.equal(oud.totalSold, 53);
  assert.equal(result.autoRestockedNames.includes('Nocturne Oud Extrait'), true);
  assert.equal(result.stockLogs.length, 2);
  assert.equal(result.stockLogs[0].changeType, 'order_deduction');
  assert.equal(result.stockLogs[1].changeType, 'auto_restock');
});

test('LINE notification builder formats Thai messages and real-time analytics computes accurate totals', () => {
  const msg = buildLineStatusMessage(INITIAL_ORDERS[0], 'shipped');
  assert.ok(msg.title.includes(INITIAL_ORDERS[0].orderNumber));
  assert.ok(msg.body.includes(INITIAL_ORDERS[0].customerName));

  const analytics = computeRealTimeAnalytics(
    INITIAL_PERFUME_CATALOG,
    INITIAL_ORDERS,
    INITIAL_STOCK_LOGS
  );
  const expectedRevenue = INITIAL_ORDERS.reduce((sum, o) => sum + o.totalThb, 0);
  assert.equal(analytics.totalRevenueThb, expectedRevenue);
  assert.equal(analytics.totalOrders, INITIAL_ORDERS.length);
  assert.equal(analytics.promptPayOrders + analytics.creditCardOrders, INITIAL_ORDERS.length);
  assert.equal(analytics.lowStockCount, 1); // Nocturne Oud starts at stock 3 <= threshold 4
});
