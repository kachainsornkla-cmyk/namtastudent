import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  LineNotificationRecord,
  OrderRecord,
  OrderStatus,
  PerfumeProduct,
  StockLogRecord,
  UserBehaviorProfile,
} from '../types';

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export async function fetchCloudProducts(): Promise<PerfumeProduct[]> {
  try {
    const q = query(
      collection(db, 'products'),
      where('priceThb', '>=', 0),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        ...(data as Omit<PerfumeProduct, 'updatedAt'>),
        updatedAt: toIsoString(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'products');
  }
}

export async function seedCloudCatalogIfAdmin(
  products: PerfumeProduct[]
): Promise<void> {
  try {
    const existingSnap = await getDocs(
      query(collection(db, 'products'), where('priceThb', '>=', 0), limit(1))
    );
    if (!existingSnap.empty) return;

    const batch = writeBatch(db);
    for (const p of products.slice(0, 10)) {
      batch.set(doc(db, 'products', p.id), {
        id: p.id,
        sku: p.sku.slice(0, 40),
        name: p.name.slice(0, 120),
        thaiName: p.thaiName.slice(0, 140),
        concentration: p.concentration,
        volumeMl: p.volumeMl,
        family: p.family,
        priceThb: p.priceThb,
        stock: p.stock,
        reorderThreshold: p.reorderThreshold,
        autoRestockQty: p.autoRestockQty,
        autoRestockEnabled: p.autoRestockEnabled,
        totalSold: p.totalSold,
        topNotes: p.topNotes.slice(0, 5),
        heartNotes: p.heartNotes.slice(0, 5),
        baseNotes: p.baseNotes.slice(0, 5),
        description: p.description.slice(0, 800),
        imageUrl: p.imageUrl.slice(0, 400),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
}

export function subscribeCloudProducts(
  onData: (products: PerfumeProduct[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'products'),
    where('priceThb', '>=', 0),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      if (snap.empty) return;
      const items = snap.docs.map((d) => {
        const data = d.data();
        return {
          ...(data as Omit<PerfumeProduct, 'updatedAt'>),
          updatedAt: toIsoString(data.updatedAt),
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'products');
    }
  );
}

export function subscribeCloudOrders(
  userId: string,
  isAdmin: boolean,
  onData: (orders: OrderRecord[]) => void
): Unsubscribe {
  const q = isAdmin
    ? query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(50))
    : query(
        collection(db, 'orders'),
        where('userId', '==', userId),
        orderBy('createdAt', 'desc'),
        limit(30)
      );

  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => {
        const data = d.data();
        return {
          ...(data as Omit<OrderRecord, 'createdAt' | 'updatedAt' | 'items'>),
          items: [],
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        };
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'orders');
    }
  );
}

export function subscribeCloudNotifications(
  userId: string,
  isAdmin: boolean,
  onData: (items: LineNotificationRecord[]) => void
): Unsubscribe {
  const q = isAdmin
    ? query(
        collection(db, 'lineNotifications'),
        orderBy('createdAt', 'desc'),
        limit(50)
      )
    : query(
        collection(db, 'lineNotifications'),
        where('userId', '==', userId),
        orderBy('createdAt', 'desc'),
        limit(30)
      );

  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => {
        const data = d.data();
        return {
          ...(data as Omit<LineNotificationRecord, 'createdAt'>),
          createdAt: toIsoString(data.createdAt),
        };
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'lineNotifications');
    }
  );
}

export function subscribeCloudStockLogs(
  onData: (logs: StockLogRecord[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'stockLogs'),
    orderBy('createdAt', 'desc'),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => {
        const data = d.data();
        return {
          ...(data as Omit<StockLogRecord, 'createdAt'>),
          createdAt: toIsoString(data.createdAt),
        };
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'stockLogs');
    }
  );
}

export async function persistCloudOrderCheckout(params: {
  order: OrderRecord;
  notification: LineNotificationRecord;
  updatedProducts: PerfumeProduct[];
  stockLogs: StockLogRecord[];
  isAdmin: boolean;
}): Promise<void> {
  const { order, notification, updatedProducts, stockLogs, isAdmin } = params;
  try {
    await setDoc(doc(db, 'orders', order.id), {
      id: order.id,
      orderNumber: order.orderNumber.slice(0, 32),
      userId: order.userId,
      customerName: order.customerName.slice(0, 120),
      customerPhone: order.customerPhone.slice(0, 24),
      shippingAddress: order.shippingAddress.slice(0, 400),
      lineDisplayName: order.lineDisplayName.slice(0, 80),
      paymentMethod: order.paymentMethod,
      paymentRef: order.paymentRef.slice(0, 80),
      ...(order.cardLast4 ? { cardLast4: order.cardLast4.slice(0, 4) } : {}),
      subtotalThb: order.subtotalThb,
      shippingThb: order.shippingThb,
      totalThb: order.totalThb,
      status: 'paid',
      primaryFamily: order.primaryFamily,
      totalUnits: order.totalUnits,
      itemNames: order.itemNames.slice(0, 10),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'lineNotifications', notification.id), {
      id: notification.id,
      orderId: order.id,
      orderNumber: notification.orderNumber.slice(0, 32),
      userId: order.userId,
      lineDisplayName: notification.lineDisplayName.slice(0, 80),
      status: notification.status,
      messageTitle: notification.messageTitle.slice(0, 140),
      messageBody: notification.messageBody.slice(0, 500),
      deliveryChannel: notification.deliveryChannel,
      deliveryStatus: notification.deliveryStatus,
      createdAt: serverTimestamp(),
    });

    for (const log of stockLogs) {
      const prod = updatedProducts.find((p) => p.id === log.productId);
      if (prod && (isAdmin || log.changeType === 'order_deduction')) {
        await updateDoc(doc(db, 'products', prod.id), {
          stock: prod.stock,
          totalSold: prod.totalSold,
          updatedAt: serverTimestamp(),
        });
      }
      if (isAdmin || log.changeType === 'order_deduction') {
        await setDoc(doc(db, 'stockLogs', log.id), {
          id: log.id,
          productId: log.productId,
          productName: log.productName.slice(0, 120),
          changeType: log.changeType,
          delta: log.delta,
          previousStock: log.previousStock,
          newStock: log.newStock,
          note: log.note.slice(0, 240),
          actorId: order.userId,
          createdAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${order.id}`);
  }
}

export async function persistCloudOrderStatusUpdate(
  orderId: string,
  nextStatus: OrderStatus,
  notification: LineNotificationRecord
): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'lineNotifications', notification.id), {
      id: notification.id,
      orderId,
      orderNumber: notification.orderNumber.slice(0, 32),
      userId: notification.userId,
      lineDisplayName: notification.lineDisplayName.slice(0, 80),
      status: nextStatus,
      messageTitle: notification.messageTitle.slice(0, 140),
      messageBody: notification.messageBody.slice(0, 500),
      deliveryChannel: notification.deliveryChannel,
      deliveryStatus: notification.deliveryStatus,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function persistCloudProductRestock(
  product: PerfumeProduct,
  log: StockLogRecord
): Promise<void> {
  try {
    await updateDoc(doc(db, 'products', product.id), {
      stock: product.stock,
      reorderThreshold: product.reorderThreshold,
      autoRestockQty: product.autoRestockQty,
      autoRestockEnabled: product.autoRestockEnabled,
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'stockLogs', log.id), {
      id: log.id,
      productId: log.productId,
      productName: log.productName.slice(0, 120),
      changeType: log.changeType,
      delta: log.delta,
      previousStock: log.previousStock,
      newStock: log.newStock,
      note: log.note.slice(0, 240),
      actorId: log.actorId,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `products/${product.id}`);
  }
}

export async function persistCloudBehaviorProfile(
  profile: UserBehaviorProfile
): Promise<void> {
  try {
    await setDoc(
      doc(db, 'userProfiles', profile.userId),
      {
        userId: profile.userId,
        displayName: (profile.displayName || 'Customer').slice(0, 120),
        lineDisplayName: (profile.lineDisplayName || '').slice(0, 80),
        viewedProductIds: profile.viewedProductIds.slice(0, 20),
        cartedProductIds: profile.cartedProductIds.slice(0, 20),
        purchasedProductIds: profile.purchasedProductIds.slice(0, 20),
        woodyScore: Math.min(10000, Math.max(0, profile.woodyScore)),
        floralScore: Math.min(10000, Math.max(0, profile.floralScore)),
        citrusScore: Math.min(10000, Math.max(0, profile.citrusScore)),
        oudScore: Math.min(10000, Math.max(0, profile.oudScore)),
        freshScore: Math.min(10000, Math.max(0, profile.freshScore)),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `userProfiles/${profile.userId}`
    );
  }
}
