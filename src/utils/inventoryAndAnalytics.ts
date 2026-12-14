import type {
  AnalyticsSnapshot,
  FragranceFamily,
  LineNotificationRecord,
  OrderLineItem,
  OrderRecord,
  OrderStatus,
  PerfumeProduct,
  StockLogRecord,
} from '../types';
import { FAMILY_LABELS_THAI } from './recommendations';

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { labelThai: string; nextStatus: OrderStatus | null; stepIndex: number }
> = {
  paid: { labelThai: 'ชำระเงินแล้ว', nextStatus: 'preparing', stepIndex: 1 },
  preparing: { labelThai: 'กำลังจัดเตรียมสินค้า', nextStatus: 'shipped', stepIndex: 2 },
  shipped: { labelThai: 'จัดส่งแล้ว', nextStatus: 'delivered', stepIndex: 3 },
  delivered: { labelThai: 'ส่งมอบสำเร็จ', nextStatus: null, stepIndex: 4 },
  cancelled: { labelThai: 'ยกเลิกคำสั่งซื้อ', nextStatus: null, stepIndex: 0 },
};

export interface CheckoutStockUpdateResult {
  ok: boolean;
  error?: string;
  updatedProducts: PerfumeProduct[];
  stockLogs: StockLogRecord[];
  autoRestockedNames: string[];
}

/**
 * Pure automatic inventory engine:
 * 1. Validates stock availability for all requested items.
 * 2. Deducts stock and increments totalSold.
 * 3. If a SKU drops to or below its reorderThreshold and autoRestockEnabled is true,
 *    automatically replenishes by autoRestockQty and logs an `auto_restock` event.
 */
export function applyOrderStockDeduction(
  products: PerfumeProduct[],
  items: OrderLineItem[],
  orderNumber: string,
  actorId: string,
  nowIso: string = new Date().toISOString()
): CheckoutStockUpdateResult {
  const productMap = new Map(products.map((p) => [p.id, { ...p }]));
  const stockLogs: StockLogRecord[] = [];
  const autoRestockedNames: string[] = [];

  for (const item of items) {
    const product = productMap.get(item.productId);
    if (!product) {
      return {
        ok: false,
        error: `ไม่พบสินค้า ${item.name} ในคลัง`,
        updatedProducts: products,
        stockLogs: [],
        autoRestockedNames: [],
      };
    }
    if (item.quantity <= 0 || product.stock < item.quantity) {
      return {
        ok: false,
        error: `สินค้า ${product.name} เหลือในสต็อกเพียง ${product.stock} ชิ้น`,
        updatedProducts: products,
        stockLogs: [],
        autoRestockedNames: [],
      };
    }
  }

  for (const item of items) {
    const product = productMap.get(item.productId)!;
    const prevStock = product.stock;
    const afterDeduction = prevStock - item.quantity;

    product.stock = afterDeduction;
    product.totalSold += item.quantity;
    product.updatedAt = nowIso;

    stockLogs.push({
      id: `stk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      productId: product.id,
      productName: product.name,
      changeType: 'order_deduction',
      delta: -item.quantity,
      previousStock: prevStock,
      newStock: afterDeduction,
      note: `ตัดสต็อกอัตโนมัติจากคำสั่งซื้อ ${orderNumber}`,
      actorId,
      createdAt: nowIso,
    });

    if (
      product.autoRestockEnabled &&
      product.autoRestockQty > 0 &&
      afterDeduction <= product.reorderThreshold
    ) {
      const restockedStock = afterDeduction + product.autoRestockQty;
      product.stock = restockedStock;
      autoRestockedNames.push(product.name);

      stockLogs.push({
        id: `stk-auto-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        productId: product.id,
        productName: product.name,
        changeType: 'auto_restock',
        delta: product.autoRestockQty,
        previousStock: afterDeduction,
        newStock: restockedStock,
        note: `เติมสต็อกอัตโนมัติ (ต่ำกว่าจุดสั่งซื้อขั้นต่ำ ${product.reorderThreshold} ชิ้น)`,
        actorId: 'auto-inventory-engine',
        createdAt: nowIso,
      });
    }
  }

  return {
    ok: true,
    updatedProducts: products.map((p) => productMap.get(p.id) ?? p),
    stockLogs,
    autoRestockedNames,
  };
}

/**
 * Generates authentic Thai LINE Flex Message text for order status transitions.
 */
export function buildLineStatusMessage(
  order: Pick<
    OrderRecord,
    'orderNumber' | 'customerName' | 'totalThb' | 'paymentMethod' | 'itemNames'
  >,
  status: OrderStatus
): { title: string; body: string } {
  const paymentLabel =
    order.paymentMethod === 'promptpay' ? 'พร้อมเพย์ QR' : 'บัตรเครดิต/เดบิต';
  const itemsLabel = order.itemNames.slice(0, 2).join(', ');
  const amountFormatted = `฿${order.totalThb.toLocaleString('th-TH')}`;

  switch (status) {
    case 'paid':
      return {
        title: `ยืนยันการชำระเงินแล้ว · ${order.orderNumber}`,
        body: `ขอบคุณคุณ${order.customerName} ระบบได้รับยอด ${amountFormatted} (${paymentLabel}) สำหรับ ${itemsLabel} เรียบร้อยแล้ว ทีมปรุงน้ำหอมกำลังตรวจสอบคำสั่งซื้อของคุณ`,
      };
    case 'preparing':
      return {
        title: `กำลังจัดเตรียมบรรจุภัณฑ์ · ${order.orderNumber}`,
        body: `ขวดน้ำหอม ${itemsLabel} กำลังถูกบรรจุลงกล่องกันกระแทกพร้อมการ์ดกลิ่นทดลอง เตรียมส่งมอบให้บริษัทขนส่งภายในวันนี้`,
      };
    case 'shipped':
      return {
        title: `จัดส่งพัสดุแล้ว · ${order.orderNumber}`,
        body: `คำสั่งซื้อของคุณ${order.customerName} ถูกส่งมอบให้ขนส่งด่วนพิเศษแล้ว (เลขพัสดุ SS-${order.orderNumber.slice(-5)}TH) คาดว่าจะถึงภายใน 1–2 วันทำการ`,
      };
    case 'delivered':
      return {
        title: `ส่งมอบความหอมสำเร็จ · ${order.orderNumber}`,
        body: `พัสดุ ${order.orderNumber} ถูกส่งถึงมือคุณ${order.customerName} เรียบร้อยแล้ว ขอให้เพลิดเพลินกับกลิ่นหอมจาก SANTAL & SILK`,
      };
    case 'cancelled':
      return {
        title: `แจ้งยกเลิกคำสั่งซื้อ · ${order.orderNumber}`,
        body: `คำสั่งซื้อ ${order.orderNumber} ถูกยกเลิกเรียบร้อยแล้ว หากมีการชำระเงินระบบจะดำเนินการคืนยอดภายใน 3–5 วันทำการ`,
      };
  }
}

export function createLineNotificationRecord(
  order: OrderRecord,
  status: OrderStatus,
  deliveryChannel: 'line_messaging_api' | 'line_sandbox_preview' = 'line_sandbox_preview',
  nowIso: string = new Date().toISOString()
): LineNotificationRecord {
  const { title, body } = buildLineStatusMessage(order, status);
  return {
    id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    orderId: order.id,
    orderNumber: order.orderNumber,
    userId: order.userId,
    lineDisplayName: order.lineDisplayName || order.customerName,
    status,
    messageTitle: title,
    messageBody: body,
    deliveryChannel,
    deliveryStatus: 'delivered',
    createdAt: nowIso,
  };
}

/**
 * Pure real-time analytics engine computing KPIs and chart series from live store state.
 */
export function computeRealTimeAnalytics(
  products: PerfumeProduct[],
  orders: OrderRecord[],
  stockLogs: StockLogRecord[],
  now: Date = new Date()
): AnalyticsSnapshot {
  const validOrders = orders.filter((o) => o.status !== 'cancelled');
  const todayKey = now.toISOString().slice(0, 10);

  let totalRevenueThb = 0;
  let todayRevenueThb = 0;
  let totalUnitsSold = 0;
  let promptPayOrders = 0;
  let promptPayRevenueThb = 0;
  let creditCardOrders = 0;
  let creditCardRevenueThb = 0;

  const familyTotals = new Map<FragranceFamily, { revenueThb: number; units: number }>([
    ['Woody', { revenueThb: 0, units: 0 }],
    ['Floral', { revenueThb: 0, units: 0 }],
    ['Citrus', { revenueThb: 0, units: 0 }],
    ['Oud', { revenueThb: 0, units: 0 }],
    ['Fresh', { revenueThb: 0, units: 0 }],
    ['Discovery', { revenueThb: 0, units: 0 }],
  ]);

  const activeOrdersCount = validOrders.filter(
    (o) => o.status !== 'delivered'
  ).length;

  for (const order of validOrders) {
    totalRevenueThb += order.totalThb;
    totalUnitsSold += order.totalUnits;
    if (order.createdAt.slice(0, 10) === todayKey) {
      todayRevenueThb += order.totalThb;
    }

    if (order.paymentMethod === 'promptpay') {
      promptPayOrders += 1;
      promptPayRevenueThb += order.totalThb;
    } else {
      creditCardOrders += 1;
      creditCardRevenueThb += order.totalThb;
    }

    if (order.items && order.items.length > 0) {
      for (const item of order.items) {
        const entry = familyTotals.get(item.family) ?? { revenueThb: 0, units: 0 };
        entry.revenueThb += item.unitPriceThb * item.quantity;
        entry.units += item.quantity;
        familyTotals.set(item.family, entry);
      }
    } else {
      const entry = familyTotals.get(order.primaryFamily) ?? {
        revenueThb: 0,
        units: 0,
      };
      entry.revenueThb += order.totalThb;
      entry.units += order.totalUnits;
      familyTotals.set(order.primaryFamily, entry);
    }
  }

  // Group sales into a clean 6-slot chronological timeline (last 5 days + Today)
  const timelineBuckets: Array<{
    dateKey: string;
    label: string;
    revenueThb: number;
    orders: number;
  }> = [];

  for (let offset = 5; offset >= 0; offset--) {
    const d = new Date(now);
    d.setDate(d.getDate() - offset);
    const dateKey = d.toISOString().slice(0, 10);
    const label =
      offset === 0
        ? 'วันนี้'
        : `${d.getDate()}/${d.getMonth() + 1}`;
    timelineBuckets.push({ dateKey, label, revenueThb: 0, orders: 0 });
  }

  for (const order of validOrders) {
    const orderDay = order.createdAt.slice(0, 10);
    const bucket = timelineBuckets.find((b) => b.dateKey === orderDay);
    if (bucket) {
      bucket.revenueThb += order.totalThb;
      bucket.orders += 1;
    }
  }

  const lowStockCount = products.filter(
    (p) => p.stock <= p.reorderThreshold
  ).length;

  const autoRestockEventsCount = stockLogs.filter(
    (l) => l.changeType === 'auto_restock'
  ).length;

  const revenueByFamily = Array.from(familyTotals.entries())
    .map(([family, stats]) => ({
      family,
      labelThai: FAMILY_LABELS_THAI[family],
      revenueThb: stats.revenueThb,
      units: stats.units,
    }))
    .sort((a, b) => b.revenueThb - a.revenueThb);

  const topProducts = [...products]
    .sort((a, b) => b.totalSold - a.totalSold)
    .slice(0, 5)
    .map((p) => ({
      productId: p.id,
      name: p.name,
      family: p.family,
      totalSold: p.totalSold,
      stock: p.stock,
      revenueEstimateThb: p.totalSold * p.priceThb,
    }));

  return {
    totalRevenueThb,
    todayRevenueThb,
    totalOrders: validOrders.length,
    activeOrdersCount,
    averageOrderValueThb:
      validOrders.length > 0 ? Math.round(totalRevenueThb / validOrders.length) : 0,
    totalUnitsSold,
    lowStockCount,
    autoRestockEventsCount,
    promptPayOrders,
    promptPayRevenueThb,
    creditCardOrders,
    creditCardRevenueThb,
    revenueByFamily,
    salesTimeline: timelineBuckets.map(({ label, revenueThb, orders: count }) => ({
      label,
      revenueThb,
      orders: count,
    })),
    topProducts,
  };
}
