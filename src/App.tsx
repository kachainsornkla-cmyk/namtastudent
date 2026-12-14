import { onAuthStateChanged, type User } from 'firebase/auth';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AdminDashboardView } from './components/AdminDashboardView';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OrderTrackingView } from './components/OrderTrackingView';
import { ProductDetailModal } from './components/ProductDetailModal';
import { StorefrontView } from './components/StorefrontView';
import { TopBar, type ActivePage } from './components/TopBar';
import {
  INITIAL_LINE_NOTIFICATIONS,
  INITIAL_ORDERS,
  INITIAL_PERFUME_CATALOG,
  INITIAL_STOCK_LOGS,
} from './data/seedCatalog';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  signInWithGoogle,
  signOutAccount,
  testFirestoreConnection,
} from './firebase';
import {
  fetchCloudProducts,
  persistCloudBehaviorProfile,
  persistCloudOrderCheckout,
  persistCloudOrderStatusUpdate,
  persistCloudProductRestock,
  seedCloudCatalogIfAdmin,
  subscribeCloudNotifications,
  subscribeCloudOrders,
  subscribeCloudProducts,
  subscribeCloudStockLogs,
} from './services/storeSync';
import type {
  CartItem,
  FragranceFamily,
  LineNotificationRecord,
  OrderLineItem,
  OrderRecord,
  OrderStatus,
  PaymentMethod,
  PerfumeProduct,
  StockLogRecord,
  UserBehaviorProfile,
} from './types';
import {
  applyOrderStockDeduction,
  computeRealTimeAnalytics,
  createLineNotificationRecord,
} from './utils/inventoryAndAnalytics';
import {
  computePersonalizedRecommendations,
  createInitialBehaviorProfile,
  recordBehaviorSignal,
} from './utils/recommendations';

const STORAGE_KEY_PREFIX = 'santal_silk_v1_';

function loadLocal<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(`${STORAGE_KEY_PREFIX}${key}`);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function saveLocal<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(`${STORAGE_KEY_PREFIX}${key}`, JSON.stringify(value));
  } catch {
    // Ignore storage quota issues in restricted iframes
  }
}

function PerfumeCommerceApp() {
  const [activePage, setActivePage] = useState<ActivePage>('storefront');
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  const [products, setProducts] = useState<PerfumeProduct[]>(() =>
    loadLocal('products', INITIAL_PERFUME_CATALOG)
  );
  const [orders, setOrders] = useState<OrderRecord[]>(() =>
    loadLocal('orders', INITIAL_ORDERS)
  );
  const [notifications, setNotifications] = useState<LineNotificationRecord[]>(() =>
    loadLocal('notifications', INITIAL_LINE_NOTIFICATIONS)
  );
  const [stockLogs, setStockLogs] = useState<StockLogRecord[]>(() =>
    loadLocal('stockLogs', INITIAL_STOCK_LOGS)
  );
  const [cart, setCart] = useState<CartItem[]>(() => loadLocal('cart', []));
  const [behaviorProfile, setBehaviorProfile] = useState<UserBehaviorProfile>(() =>
    loadLocal('behavior', createInitialBehaviorProfile())
  );

  const [selectedProduct, setSelectedProduct] = useState<PerfumeProduct | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const behaviorSaveTimerRef = useRef<number | null>(null);

  const isAdmin = Boolean(
    user?.email &&
      user.emailVerified &&
      user.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL
  );

  // Persist local state for seamless guest session continuity
  useEffect(() => saveLocal('products', products), [products]);
  useEffect(() => saveLocal('orders', orders), [orders]);
  useEffect(() => saveLocal('notifications', notifications), [notifications]);
  useEffect(() => saveLocal('stockLogs', stockLogs), [stockLogs]);
  useEffect(() => saveLocal('cart', cart), [cart]);
  useEffect(() => saveLocal('behavior', behaviorProfile), [behaviorProfile]);

  // Boot Firestore connection check & Auth listener
  useEffect(() => {
    void testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        setBehaviorProfile((prev) => ({
          ...prev,
          userId: nextUser.uid,
          displayName: nextUser.displayName || nextUser.email || 'ลูกค้า',
        }));
      }
    });
    return unsub;
  }, []);

  // Load public cloud catalog once if already seeded
  useEffect(() => {
    let active = true;
    fetchCloudProducts()
      .then((cloudProducts) => {
        if (active && cloudProducts.length > 0) {
          setProducts(cloudProducts);
        }
      })
      .catch(() => {
        // Fallback smoothly to deterministic seed catalog
      });
    return () => {
      active = false;
    };
  }, []);

  // Attach real-time Firestore listeners once authenticated
  useEffect(() => {
    if (!authReady || !user) return;
    const uid = user.uid;
    const unsubs: Array<() => void> = [];

    if (isAdmin) {
      void seedCloudCatalogIfAdmin(INITIAL_PERFUME_CATALOG).catch(() => {});
    }

    unsubs.push(
      subscribeCloudProducts((cloudProducts) => {
        if (cloudProducts.length > 0) setProducts(cloudProducts);
      })
    );
    unsubs.push(
      subscribeCloudOrders(uid, isAdmin, (cloudOrders) => {
        if (cloudOrders.length > 0) {
          setOrders((prev) => {
            const seedMap = new Map(prev.map((o) => [o.id, o]));
            cloudOrders.forEach((co) => {
              const existing = seedMap.get(co.id);
              seedMap.set(co.id, {
                ...co,
                items: existing?.items || [],
              });
            });
            return Array.from(seedMap.values()).sort((a, b) =>
              b.createdAt.localeCompare(a.createdAt)
            );
          });
        }
      })
    );
    unsubs.push(
      subscribeCloudNotifications(uid, isAdmin, (cloudNotifs) => {
        if (cloudNotifs.length > 0) {
          setNotifications((prev) => {
            const map = new Map(prev.map((n) => [n.id, n]));
            cloudNotifs.forEach((cn) => map.set(cn.id, cn));
            return Array.from(map.values()).sort((a, b) =>
              b.createdAt.localeCompare(a.createdAt)
            );
          });
        }
      })
    );
    if (isAdmin) {
      unsubs.push(
        subscribeCloudStockLogs((cloudLogs) => {
          if (cloudLogs.length > 0) {
            setStockLogs((prev) => {
              const map = new Map(prev.map((l) => [l.id, l]));
              cloudLogs.forEach((cl) => map.set(cl.id, cl));
              return Array.from(map.values()).sort((a, b) =>
                b.createdAt.localeCompare(a.createdAt)
              );
            });
          }
        })
      );
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, user, isAdmin]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((current) => (current === msg ? null : current));
    }, 3200);
  };

  const syncBehaviorDebounced = (nextProfile: UserBehaviorProfile) => {
    if (!user) return;
    if (behaviorSaveTimerRef.current) {
      window.clearTimeout(behaviorSaveTimerRef.current);
    }
    behaviorSaveTimerRef.current = window.setTimeout(() => {
      void persistCloudBehaviorProfile({
        ...nextProfile,
        userId: user.uid,
      }).catch(() => {});
    }, 1200);
  };

  const trackBehavior = (
    action: 'view' | 'filter' | 'cart' | 'purchase',
    family: FragranceFamily,
    productId?: string
  ) => {
    setBehaviorProfile((prev) => {
      const updated = recordBehaviorSignal(prev, action, family, productId);
      syncBehaviorDebounced(updated);
      return updated;
    });
  };

  const recommendations = useMemo(
    () => computePersonalizedRecommendations(products, behaviorProfile, 3),
    [products, behaviorProfile]
  );

  const analytics = useMemo(
    () => computeRealTimeAnalytics(products, orders, stockLogs),
    [products, orders, stockLogs]
  );

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const handleNavigate = (page: ActivePage, sectionId?: string) => {
    setActivePage(page);
    if (page === 'storefront' && sectionId) {
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSelectProduct = (product: PerfumeProduct) => {
    setSelectedProduct(product);
    trackBehavior('view', product.family, product.id);
  };

  const handleFilterFamily = (family: FragranceFamily | 'All') => {
    if (family !== 'All') {
      trackBehavior('filter', family);
    }
  };

  const handleAddToCart = (product: PerfumeProduct, quantity: number = 1) => {
    if (product.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        const nextQty = Math.min(product.stock, existing.quantity + quantity);
        return prev.map((i) =>
          i.productId === product.id ? { ...i, quantity: nextQty } : i
        );
      }
      return [...prev, { productId: product.id, quantity: Math.min(product.stock, quantity) }];
    });
    trackBehavior('cart', product.family, product.id);
    showToast(`เพิ่ม ${product.name} ลงในตะกร้าแล้ว`);
  };

  const handleUpdateCartQuantity = (productId: string, delta: number) => {
    const product = products.find((p) => p.id === productId);
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId) return item;
          const max = product ? product.stock : 99;
          return { ...item, quantity: Math.min(max, item.quantity + delta) };
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveCartItem = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  const handleSubmitOrder = async (payload: {
    customerName: string;
    customerPhone: string;
    shippingAddress: string;
    lineDisplayName: string;
    paymentMethod: PaymentMethod;
    cardLast4?: string;
  }) => {
    const lineItems: OrderLineItem[] = cart
      .map((item) => {
        const product = products.find((p) => p.id === item.productId);
        if (!product) return null;
        return {
          productId: product.id,
          name: product.name,
          thaiName: product.thaiName,
          family: product.family,
          volumeMl: product.volumeMl,
          unitPriceThb: product.priceThb,
          quantity: item.quantity,
        };
      })
      .filter((x): x is OrderLineItem => Boolean(x));

    if (lineItems.length === 0) {
      return { ok: false, error: 'ไม่มีสินค้าในตะกร้า' };
    }

    const nowIso = new Date().toISOString();
    const randomSuffix = Math.floor(10000 + Math.random() * 89999);
    const orderId = `ord-${Date.now()}-${randomSuffix}`;
    const orderNumber = `SS-${nowIso.slice(2, 10).replace(/-/g, '')}-${randomSuffix
      .toString()
      .slice(-2)}`;
    const actorId = user?.uid || 'guest-session';

    // Automatic stock deduction + auto-restock trigger
    const stockResult = applyOrderStockDeduction(
      products,
      lineItems,
      orderNumber,
      actorId,
      nowIso
    );

    if (!stockResult.ok) {
      return { ok: false, error: stockResult.error };
    }

    const subtotalThb = lineItems.reduce(
      (sum, item) => sum + item.unitPriceThb * item.quantity,
      0
    );
    const shippingThb = subtotalThb >= 3000 ? 0 : 120;
    const totalThb = subtotalThb + shippingThb;

    const newOrder: OrderRecord = {
      id: orderId,
      orderNumber,
      userId: actorId,
      customerName: payload.customerName,
      customerPhone: payload.customerPhone,
      shippingAddress: payload.shippingAddress,
      lineDisplayName: payload.lineDisplayName,
      paymentMethod: payload.paymentMethod,
      paymentRef:
        payload.paymentMethod === 'promptpay'
          ? `PP-${randomSuffix}88`
          : `CC-${randomSuffix}14`,
      cardLast4: payload.cardLast4,
      subtotalThb,
      shippingThb,
      totalThb,
      status: 'paid',
      primaryFamily: lineItems[0].family,
      totalUnits: lineItems.reduce((sum, item) => sum + item.quantity, 0),
      itemNames: lineItems.map((i) => `${i.name} ×${i.quantity}`),
      items: lineItems,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const lineNotification = createLineNotificationRecord(
      newOrder,
      'paid',
      'line_sandbox_preview',
      nowIso
    );

    setProducts(stockResult.updatedProducts);
    setOrders((prev) => [newOrder, ...prev]);
    setNotifications((prev) => [lineNotification, ...prev]);
    setStockLogs((prev) => [...stockResult.stockLogs, ...prev]);
    setCart([]);

    // Record purchase signals for personalized recommendations
    lineItems.forEach((item) => {
      trackBehavior('purchase', item.family, item.productId);
    });

    if (user) {
      void persistCloudOrderCheckout({
        order: newOrder,
        notification: lineNotification,
        updatedProducts: stockResult.updatedProducts,
        stockLogs: stockResult.stockLogs,
        isAdmin,
      }).catch(() => {});
    }

    return {
      ok: true,
      order: newOrder,
      notification: lineNotification,
      autoRestockedNames: stockResult.autoRestockedNames,
    };
  };

  const handleAdvanceOrderStatus = (
    order: OrderRecord,
    nextStatus: OrderStatus
  ) => {
    const nowIso = new Date().toISOString();
    const updatedOrder: OrderRecord = {
      ...order,
      status: nextStatus,
      updatedAt: nowIso,
    };
    const newNotif = createLineNotificationRecord(
      updatedOrder,
      nextStatus,
      'line_sandbox_preview',
      nowIso
    );

    setOrders((prev) => prev.map((o) => (o.id === order.id ? updatedOrder : o)));
    setNotifications((prev) => [newNotif, ...prev]);
    showToast(`อัปเดตสถานะ ${order.orderNumber} และส่งแจ้งเตือน LINE แล้ว`);

    if (user && isAdmin) {
      void persistCloudOrderStatusUpdate(order.id, nextStatus, newNotif).catch(
        () => {}
      );
    }
  };

  const handleManualRestock = (productId: string, addQty: number) => {
    const target = products.find((p) => p.id === productId);
    if (!target) return;
    const nowIso = new Date().toISOString();
    const nextStock = target.stock + addQty;
    const updatedProduct: PerfumeProduct = {
      ...target,
      stock: nextStock,
      updatedAt: nowIso,
    };
    const log: StockLogRecord = {
      id: `stk-man-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      productId: target.id,
      productName: target.name,
      changeType: 'manual_restock',
      delta: addQty,
      previousStock: target.stock,
      newStock: nextStock,
      note: `ผู้ดูแลระบบเติมสต็อกเพิ่ม +${addQty} ขวด`,
      actorId: user?.uid || 'store-admin',
      createdAt: nowIso,
    };

    setProducts((prev) =>
      prev.map((p) => (p.id === productId ? updatedProduct : p))
    );
    setStockLogs((prev) => [log, ...prev]);
    showToast(`เติมสต็อก ${target.name} เพิ่ม ${addQty} ขวดแล้ว`);

    if (user && isAdmin) {
      void persistCloudProductRestock(updatedProduct, log).catch(() => {});
    }
  };

  const handleUpdateAutoRestockConfig = (
    productId: string,
    patch: Partial<
      Pick<PerfumeProduct, 'reorderThreshold' | 'autoRestockQty' | 'autoRestockEnabled'>
    >
  ) => {
    setProducts((prev) =>
      prev.map((p) =>
        p.id === productId
          ? { ...p, ...patch, updatedAt: new Date().toISOString() }
          : p
      )
    );
  };

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      showToast('เข้าสู่ระบบด้วย Google สำเร็จ');
    } catch {
      showToast('ไม่สามารถเปิดหน้าต่างเข้าสู่ระบบได้ในขณะนี้');
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutAccount();
      showToast('ออกจากระบบเรียบร้อยแล้ว');
    } catch {
      // ignore
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#141413] flex flex-col">
      <TopBar
        activePage={activePage}
        cartCount={cartCount}
        onNavigate={handleNavigate}
        onOpenCart={() => setCartOpen(true)}
      />

      <div className="flex-1">
        {activePage === 'storefront' && (
          <StorefrontView
            products={products}
            recommendations={recommendations}
            behaviorProfile={behaviorProfile}
            onSelectProduct={handleSelectProduct}
            onAddToCart={(p) => handleAddToCart(p, 1)}
            onFilterFamily={handleFilterFamily}
            onResetBehavior={() => {
              setBehaviorProfile(
                createInitialBehaviorProfile(
                  user?.uid || 'guest-session',
                  user?.displayName || 'ผู้เยี่ยมชม'
                )
              );
              showToast('รีเซ็ตโปรไฟล์ความชอบกลิ่นเรียบร้อยแล้ว');
            }}
          />
        )}

        {activePage === 'orders' && (
          <OrderTrackingView
            user={user}
            orders={orders}
            notifications={notifications}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onGoStorefront={() => handleNavigate('storefront')}
          />
        )}

        {activePage === 'admin' && (
          <AdminDashboardView
            user={user}
            isAdmin={isAdmin}
            products={products}
            orders={orders}
            notifications={notifications}
            stockLogs={stockLogs}
            analytics={analytics}
            onSignIn={handleSignIn}
            onAdvanceOrderStatus={handleAdvanceOrderStatus}
            onManualRestock={handleManualRestock}
            onUpdateAutoRestockConfig={handleUpdateAutoRestockConfig}
          />
        )}
      </div>

      {/* Minimal Quiet Footer */}
      <footer className="border-t border-[#E5E4E0] bg-white">
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#6B6964]">
          <div className="space-y-1">
            <p className="font-serif text-base tracking-[0.12em] text-[#141413] font-semibold">
              SANTAL &amp; SILK
            </p>
            <p>
              Haute Parfumerie Bangkok · รองรับพร้อมเพย์ บัตรเครดิต แจ้งเตือน LINE และระบบสต็อกอัตโนมัติ
            </p>
          </div>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => handleNavigate('storefront', 'collection')}
              className="hover:text-[#141413]"
            >
              คอลเลกชัน
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('orders')}
              className="hover:text-[#141413]"
            >
              ติดตามคำสั่งซื้อ
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('admin')}
              className="hover:text-[#141413]"
            >
              ระบบจัดการร้าน
            </button>
          </div>
        </div>
      </footer>

      <ProductDetailModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={handleAddToCart}
      />

      <CartCheckoutDrawer
        open={cartOpen}
        cart={cart}
        products={products}
        defaultCustomerName={user?.displayName || ''}
        onClose={() => setCartOpen(false)}
        onUpdateQuantity={handleUpdateCartQuantity}
        onRemoveItem={handleRemoveCartItem}
        onSubmitOrder={handleSubmitOrder}
        onViewOrders={() => handleNavigate('orders')}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-5 z-50 bg-[#141413] text-white px-5 py-3 text-xs font-medium border border-[#2C2C2A] shadow-lg max-w-[calc(100vw-2.5rem)]"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PerfumeCommerceApp />
    </ErrorBoundary>
  );
}
