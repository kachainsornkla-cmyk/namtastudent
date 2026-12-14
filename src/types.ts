export type FragranceFamily =
  | 'Woody'
  | 'Floral'
  | 'Citrus'
  | 'Oud'
  | 'Fresh'
  | 'Discovery';

export type ConcentrationType =
  | 'Eau de Parfum'
  | 'Extrait de Parfum'
  | 'Discovery Set';

export type PaymentMethod = 'promptpay' | 'credit_card';

export type OrderStatus =
  | 'paid'
  | 'preparing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export interface PerfumeProduct {
  id: string;
  sku: string;
  name: string;
  thaiName: string;
  concentration: ConcentrationType;
  volumeMl: number;
  family: FragranceFamily;
  priceThb: number;
  stock: number;
  reorderThreshold: number;
  autoRestockQty: number;
  autoRestockEnabled: boolean;
  totalSold: number;
  topNotes: string[];
  heartNotes: string[];
  baseNotes: string[];
  description: string;
  imageUrl: string;
  updatedAt: string;
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export interface OrderLineItem {
  productId: string;
  name: string;
  thaiName: string;
  family: FragranceFamily;
  volumeMl: number;
  unitPriceThb: number;
  quantity: number;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  lineDisplayName: string;
  paymentMethod: PaymentMethod;
  paymentRef: string;
  cardLast4?: string;
  subtotalThb: number;
  shippingThb: number;
  totalThb: number;
  status: OrderStatus;
  primaryFamily: FragranceFamily;
  totalUnits: number;
  itemNames: string[];
  items: OrderLineItem[];
  createdAt: string;
  updatedAt: string;
}

export interface LineNotificationRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  userId: string;
  lineDisplayName: string;
  status: OrderStatus;
  messageTitle: string;
  messageBody: string;
  deliveryChannel: 'line_messaging_api' | 'line_sandbox_preview';
  deliveryStatus: 'sent' | 'delivered' | 'failed';
  createdAt: string;
}

export interface StockLogRecord {
  id: string;
  productId: string;
  productName: string;
  changeType:
    | 'order_deduction'
    | 'auto_restock'
    | 'manual_restock'
    | 'threshold_update';
  delta: number;
  previousStock: number;
  newStock: number;
  note: string;
  actorId: string;
  createdAt: string;
}

export interface UserBehaviorProfile {
  userId: string;
  displayName: string;
  lineDisplayName: string;
  viewedProductIds: string[];
  cartedProductIds: string[];
  purchasedProductIds: string[];
  woodyScore: number;
  floralScore: number;
  citrusScore: number;
  oudScore: number;
  freshScore: number;
  updatedAt: string;
}

export interface RecommendationItem {
  product: PerfumeProduct;
  score: number;
  affinityPercent: number;
  reasonThai: string;
  matchedNotes: string[];
}

export interface AnalyticsSnapshot {
  totalRevenueThb: number;
  todayRevenueThb: number;
  totalOrders: number;
  activeOrdersCount: number;
  averageOrderValueThb: number;
  totalUnitsSold: number;
  lowStockCount: number;
  autoRestockEventsCount: number;
  promptPayOrders: number;
  promptPayRevenueThb: number;
  creditCardOrders: number;
  creditCardRevenueThb: number;
  revenueByFamily: Array<{
    family: FragranceFamily;
    labelThai: string;
    revenueThb: number;
    units: number;
  }>;
  salesTimeline: Array<{
    label: string;
    revenueThb: number;
    orders: number;
  }>;
  topProducts: Array<{
    productId: string;
    name: string;
    family: FragranceFamily;
    totalSold: number;
    stock: number;
    revenueEstimateThb: number;
  }>;
}
