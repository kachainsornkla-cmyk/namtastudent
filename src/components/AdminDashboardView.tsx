import {
  ArrowUpRight,
  BarChart3,
  Bell,
  Boxes,
  LogIn,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { User } from 'firebase/auth';
import type {
  AnalyticsSnapshot,
  LineNotificationRecord,
  OrderRecord,
  OrderStatus,
  PerfumeProduct,
  StockLogRecord,
} from '../types';
import { ORDER_STATUS_META } from '../utils/inventoryAndAnalytics';

interface AdminDashboardViewProps {
  user: User | null;
  isAdmin: boolean;
  products: PerfumeProduct[];
  orders: OrderRecord[];
  notifications: LineNotificationRecord[];
  stockLogs: StockLogRecord[];
  analytics: AnalyticsSnapshot;
  onSignIn: () => void;
  onAdvanceOrderStatus: (order: OrderRecord, nextStatus: OrderStatus) => void;
  onManualRestock: (productId: string, addQty: number) => void;
  onUpdateAutoRestockConfig: (
    productId: string,
    patch: Partial<
      Pick<PerfumeProduct, 'reorderThreshold' | 'autoRestockQty' | 'autoRestockEnabled'>
    >
  ) => void;
}

type AdminTab = 'analytics' | 'inventory' | 'orders_line';

function formatTimeShort(iso: string): string {
  try {
    return new Date(iso).toLocaleString('th-TH', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function AdminDashboardView({
  user,
  isAdmin,
  products,
  orders,
  notifications,
  stockLogs,
  analytics,
  onSignIn,
  onAdvanceOrderStatus,
  onManualRestock,
  onUpdateAutoRestockConfig,
}: AdminDashboardViewProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('analytics');

  const totalPaymentOrders =
    analytics.promptPayOrders + analytics.creditCardOrders;
  const promptPayShare =
    totalPaymentOrders > 0
      ? Math.round((analytics.promptPayOrders / totalPaymentOrders) * 100)
      : 0;
  const creditCardShare = totalPaymentOrders > 0 ? 100 - promptPayShare : 0;

  return (
    <main className="max-w-[1360px] mx-auto px-5 sm:px-8 py-8 pb-24 space-y-8">
      {/* Workspace Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-[#E5E4E0]">
        <div>
          <p className="text-xs text-[#6B6964]">
            ระบบจัดการร้าน / ศูนย์ปฏิบัติการและวิเคราะห์ยอดขายเรียลไทม์
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#141413] mt-1">
            ศูนย์ควบคุมร้านค้า SANTAL &amp; SILK
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!user ? (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-2 px-4 py-2 border border-[#141413] text-[#141413] text-xs font-medium hover:bg-[#141413] hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>เข้าสู่ระบบ Admin (Google) เพื่อซิงก์คลาวด์</span>
            </button>
          ) : (
            <span className="text-xs text-[#575652]">
              บัญชีปัจจุบัน: <strong className="text-[#141413]">{user.email}</strong>
              {isAdmin ? ' · สิทธิ์ผู้ดูแลระบบ' : ' · โหมดผู้ใช้งานทั่วไป'}
            </span>
          )}
        </div>
      </div>

      {/* Sub-Navigation Tabs */}
      <div
        role="tablist"
        aria-label="หมวดหมู่ระบบจัดการร้าน"
        className="flex flex-wrap items-center gap-2 border-b border-[#E5E4E0] pb-4"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'analytics'}
          onClick={() => setActiveTab('analytics')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'analytics'
              ? 'bg-[#141413] text-white border-[#141413]'
              : 'bg-white text-[#575652] border-[#E4E3DE] hover:border-[#141413] hover:text-[#141413]'
          }`}
        >
          <BarChart3 className="w-4 h-4" aria-hidden="true" />
          <span>วิเคราะห์ยอดขายเรียลไทม์</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'inventory'}
          onClick={() => setActiveTab('inventory')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'inventory'
              ? 'bg-[#141413] text-white border-[#141413]'
              : 'bg-white text-[#575652] border-[#E4E3DE] hover:border-[#141413] hover:text-[#141413]'
          }`}
        >
          <Boxes className="w-4 h-4" aria-hidden="true" />
          <span>จัดการสต็อกอัตโนมัติ ({analytics.lowStockCount} รายการใกล้หมด)</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'orders_line'}
          onClick={() => setActiveTab('orders_line')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'orders_line'
              ? 'bg-[#141413] text-white border-[#141413]'
              : 'bg-white text-[#575652] border-[#E4E3DE] hover:border-[#141413] hover:text-[#141413]'
          }`}
        >
          <Bell className="w-4 h-4" aria-hidden="true" />
          <span>คำสั่งซื้อ &amp; แจ้งเตือน LINE ({orders.length})</span>
        </button>
      </div>

      {/* TAB 1: Real-Time Sales Analytics */}
      {activeTab === 'analytics' && (
        <div className="space-y-8">
          {/* 4 KPI Strip */}
          <div
            data-testid="analytics-kpi-grid"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#E5E4E0] bg-white divide-y sm:divide-y-0 sm:divide-x divide-[#E5E4E0]"
          >
            <div className="p-5 space-y-1">
              <p className="text-xs text-[#6B6964]">ยอดขายรวมทั้งหมด</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-[#141413]">
                ฿{analytics.totalRevenueThb.toLocaleString('th-TH')}
              </p>
              <p className="text-xs text-[#575652]">
                จาก {analytics.totalOrders} คำสั่งซื้อ ({analytics.totalUnitsSold} ขวด)
              </p>
            </div>

            <div className="p-5 space-y-1">
              <p className="text-xs text-[#6B6964]">ยอดขายวันนี้ (เรียลไทม์)</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-[#141413]">
                ฿{analytics.todayRevenueThb.toLocaleString('th-TH')}
              </p>
              <p className="text-xs text-[#15803D]">
                รอดำเนินการ {analytics.activeOrdersCount} รายการ
              </p>
            </div>

            <div className="p-5 space-y-1">
              <p className="text-xs text-[#6B6964]">มูลค่าเฉลี่ยต่อคำสั่งซื้อ (AOV)</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-[#141413]">
                ฿{analytics.averageOrderValueThb.toLocaleString('th-TH')}
              </p>
              <p className="text-xs text-[#575652]">
                PromptPay {promptPayShare}% · บัตรเครดิต {creditCardShare}%
              </p>
            </div>

            <div className="p-5 space-y-1">
              <p className="text-xs text-[#6B6964]">สถานะสต็อกอัตโนมัติ</p>
              <p
                className={`font-mono tabular-nums text-2xl font-semibold ${
                  analytics.lowStockCount > 0 ? 'text-[#B45309]' : 'text-[#15803D]'
                }`}
              >
                {analytics.lowStockCount} รายการต่ำกว่าเกณฑ์
              </p>
              <p className="text-xs text-[#575652]">
                เติมสต็อกอัตโนมัติแล้ว {analytics.autoRestockEventsCount} ครั้ง
              </p>
            </div>
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white border border-[#E5E4E0] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-[#141413]">
                    แนวโน้มยอดขายย้อนหลัง 6 วัน (บาท)
                  </h2>
                  <p className="text-xs text-[#6B6964]">
                    อัปเดตทันทีเมื่อมีคำสั่งซื้อใหม่จากหน้าร้าน
                  </p>
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#78746D]" aria-hidden="true" />
              </div>

              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={analytics.salesTimeline}
                    margin={{ top: 8, right: 12, left: 4, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#ECEBE6" />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 12, fill: '#575652' }}
                      axisLine={{ stroke: '#E5E4E0' }}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#575652' }}
                      axisLine={{ stroke: '#E5E4E0' }}
                      tickFormatter={(v) => `฿${(Number(v) / 1000).toFixed(0)}k`}
                    />
                    <Tooltip
                      formatter={(value) => [
                        `฿${Number(value ?? 0).toLocaleString('th-TH')}`,
                        'ยอดขาย',
                      ]}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#DCDAD4',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="revenueThb"
                      stroke="#141413"
                      strokeWidth={2}
                      fill="#E5DFD3"
                      fillOpacity={0.65}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white border border-[#E5E4E0] p-6 space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-[#141413]">
                  ยอดขายแยกตามตระกูลกลิ่น (บาท)
                </h2>
                <p className="text-xs text-[#6B6964]">
                  ข้อมูลประกอบการวางแผนสต็อกและคำแนะนำกลิ่น
                </p>
              </div>

              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={analytics.revenueByFamily}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 8, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#ECEBE6" />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 11, fill: '#575652' }}
                      tickFormatter={(v) => `฿${(Number(v) / 1000).toFixed(0)}k`}
                    />
                    <YAxis
                      type="category"
                      dataKey="family"
                      width={74}
                      tick={{ fontSize: 12, fill: '#141413' }}
                    />
                    <Tooltip
                      formatter={(value) => [
                        `฿${Number(value ?? 0).toLocaleString('th-TH')}`,
                        'รายได้',
                      ]}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#DCDAD4',
                        fontSize: '12px',
                      }}
                    />
                    <Bar
                      dataKey="revenueThb"
                      fill="#8A704C"
                      barSize={18}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Payment Split & Top Fragrances */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white border border-[#E5E4E0] p-6 space-y-5">
              <h2 className="text-sm font-semibold text-[#141413]">
                สัดส่วนช่องทางการชำระเงิน
              </h2>
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#141413] font-medium">
                      พร้อมเพย์ (PromptPay QR)
                    </span>
                    <span className="font-mono tabular-nums text-[#141413]">
                      ฿{analytics.promptPayRevenueThb.toLocaleString('th-TH')} (
                      {analytics.promptPayOrders} รายการ · {promptPayShare}%)
                    </span>
                  </div>
                  <div className="h-2 bg-[#EFECE7] w-full">
                    <div
                      className="h-full bg-[#113566]"
                      style={{ width: `${promptPayShare}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#141413] font-medium">
                      บัตรเครดิต / เดบิต
                    </span>
                    <span className="font-mono tabular-nums text-[#141413]">
                      ฿{analytics.creditCardRevenueThb.toLocaleString('th-TH')} (
                      {analytics.creditCardOrders} รายการ · {creditCardShare}%)
                    </span>
                  </div>
                  <div className="h-2 bg-[#EFECE7] w-full">
                    <div
                      className="h-full bg-[#8A704C]"
                      style={{ width: `${creditCardShare}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 bg-white border border-[#E5E4E0] overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E5E4E0]">
                <h2 className="text-sm font-semibold text-[#141413]">
                  อันดับน้ำหอมขายดีสูงสุด
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F7F6F2] text-[#575652] border-b border-[#E5E4E0]">
                    <tr>
                      <th className="py-2.5 px-5 font-medium">ชื่อกลิ่น</th>
                      <th className="py-2.5 px-4 font-medium">ตระกูล</th>
                      <th className="py-2.5 px-4 font-medium text-right">ขายแล้ว</th>
                      <th className="py-2.5 px-4 font-medium text-right">สต็อกคงเหลือ</th>
                      <th className="py-2.5 px-5 font-medium text-right">ยอดขายสะสม</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0EFEA]">
                    {analytics.topProducts.map((item) => (
                      <tr key={item.productId} className="hover:bg-[#FAF9F7]">
                        <td className="py-3 px-5 font-medium text-[#141413]">
                          {item.name}
                        </td>
                        <td className="py-3 px-4 text-[#575652]">{item.family}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {item.totalSold}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {item.stock}
                        </td>
                        <td className="py-3 px-5 text-right font-mono tabular-nums font-medium text-[#141413]">
                          ฿{item.revenueEstimateThb.toLocaleString('th-TH')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Automatic Stock Management */}
      {activeTab === 'inventory' && (
        <div className="space-y-8">
          <div className="bg-white border border-[#E5E4E0] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E5E4E0] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-[#141413]">
                  ตารางควบคุมสต็อกสินค้าอัตโนมัติ
                </h2>
                <p className="text-xs text-[#6B6964]">
                  เมื่อยอดคงเหลือหลังหักคำสั่งซื้อลดลงถึงเกณฑ์ขั้นต่ำ ระบบจะเติมสต็อกอัตโนมัติตามจำนวนที่กำหนดทันที
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F7F6F2] text-[#575652] border-b border-[#E5E4E0]">
                  <tr>
                    <th className="py-3 px-5 font-medium">SKU / ชื่อน้ำหอม</th>
                    <th className="py-3 px-4 font-medium text-right">คงเหลือ</th>
                    <th className="py-3 px-4 font-medium text-right">เกณฑ์แจ้งเตือน</th>
                    <th className="py-3 px-4 font-medium text-right">จำนวนเติมอัตโนมัติ</th>
                    <th className="py-3 px-4 font-medium">เติมอัตโนมัติ</th>
                    <th className="py-3 px-4 font-medium">สถานะ</th>
                    <th className="py-3 px-5 font-medium text-right">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EFEA]">
                  {products.map((p) => {
                    const isLow = p.stock <= p.reorderThreshold;
                    return (
                      <tr key={p.id} className="hover:bg-[#FAF9F7]">
                        <td className="py-3.5 px-5">
                          <p className="font-medium text-[#141413]">{p.name}</p>
                          <p className="font-mono text-[11px] text-[#78746D]">
                            {p.sku} · ฿{p.priceThb.toLocaleString('th-TH')}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-sm font-semibold text-[#141413]">
                          {p.stock}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <input
                            type="number"
                            min={1}
                            max={100}
                            aria-label={`เกณฑ์แจ้งเตือนสต็อกต่ำของ ${p.name}`}
                            value={p.reorderThreshold}
                            onChange={(e) => {
                              const v = Math.max(0, parseInt(e.target.value || '0', 10));
                              onUpdateAutoRestockConfig(p.id, { reorderThreshold: v });
                            }}
                            className="w-16 px-2 py-1 border border-[#DCDAD4] text-right font-mono tabular-nums bg-white"
                          />
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <input
                            type="number"
                            min={1}
                            max={200}
                            aria-label={`จำนวนเติมสต็อกอัตโนมัติของ ${p.name}`}
                            value={p.autoRestockQty}
                            onChange={(e) => {
                              const v = Math.max(1, parseInt(e.target.value || '1', 10));
                              onUpdateAutoRestockConfig(p.id, { autoRestockQty: v });
                            }}
                            className="w-16 px-2 py-1 border border-[#DCDAD4] text-right font-mono tabular-nums bg-white"
                          />
                        </td>
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateAutoRestockConfig(p.id, {
                                autoRestockEnabled: !p.autoRestockEnabled,
                              })
                            }
                            aria-pressed={p.autoRestockEnabled}
                            className={`px-3 py-1 border text-[11px] font-medium whitespace-nowrap ${
                              p.autoRestockEnabled
                                ? 'bg-[#141413] text-white border-[#141413]'
                                : 'bg-white text-[#575652] border-[#DCDAD4]'
                            }`}
                          >
                            {p.autoRestockEnabled ? 'เปิดอัตโนมัติ' : 'ปิดไว้'}
                          </button>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`font-medium ${
                              isLow ? 'text-[#B45309]' : 'text-[#15803D]'
                            }`}
                          >
                            {isLow ? 'ใกล้หมด (ต่ำกว่าเกณฑ์)' : 'สต็อกปกติ'}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <button
                            type="button"
                            onClick={() => onManualRestock(p.id, 10)}
                            aria-label={`เติมสต็อก ${p.name} เพิ่ม 10 ขวด`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#141413] text-[#141413] hover:bg-[#141413] hover:text-white transition-colors whitespace-nowrap"
                          >
                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>เติม +10 ขวด</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Stock Audit Trail */}
          <div className="bg-white border border-[#E5E4E0] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E5E4E0] flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#141413]">
                ประวัติความเคลื่อนไหวสต็อกอัตโนมัติ ({stockLogs.length} รายการ)
              </h2>
              <RefreshCw className="w-4 h-4 text-[#78746D]" aria-hidden="true" />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F7F6F2] text-[#575652] border-b border-[#E5E4E0]">
                  <tr>
                    <th className="py-2.5 px-5 font-medium">เวลา</th>
                    <th className="py-2.5 px-4 font-medium">สินค้า</th>
                    <th className="py-2.5 px-4 font-medium">ประเภท</th>
                    <th className="py-2.5 px-4 font-medium text-right">เปลี่ยนแปลง</th>
                    <th className="py-2.5 px-4 font-medium text-right">คงเหลือใหม่</th>
                    <th className="py-2.5 px-5 font-medium">รายละเอียด</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EFEA]">
                  {stockLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2.5 px-5 font-mono tabular-nums text-[#6B6964] whitespace-nowrap">
                        {formatTimeShort(log.createdAt)}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-[#141413]">
                        {log.productName}
                      </td>
                      <td className="py-2.5 px-4 text-[#575652]">
                        {log.changeType === 'order_deduction'
                          ? 'ตัดสต็อกจากการขาย'
                          : log.changeType === 'auto_restock'
                          ? 'เติมสต็อกอัตโนมัติ'
                          : 'เติมสต็อกโดยแอดมิน'}
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right font-mono tabular-nums font-medium ${
                          log.delta < 0 ? 'text-[#B91C1C]' : 'text-[#15803D]'
                        }`}
                      >
                        {log.delta > 0 ? `+${log.delta}` : log.delta}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {log.newStock}
                      </td>
                      <td className="py-2.5 px-5 text-[#575652]">{log.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Orders & LINE Notification Push Manager */}
      {activeTab === 'orders_line' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white border border-[#E5E4E0] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E5E4E0]">
              <h2 className="text-sm font-semibold text-[#141413]">
                จัดการสถานะคำสั่งซื้อ (ส่งแจ้งเตือน LINE ทันทีเมื่อเปลี่ยนสถานะ)
              </h2>
            </div>
            <div className="divide-y divide-[#F0EFEA]">
              {orders.map((order) => {
                const meta = ORDER_STATUS_META[order.status];
                const nextMeta = meta.nextStatus
                  ? ORDER_STATUS_META[meta.nextStatus]
                  : null;
                return (
                  <div
                    key={order.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono font-semibold text-[#141413]">
                          {order.orderNumber}
                        </span>
                        <span className="text-[#8E8C86]">·</span>
                        <span className="font-medium text-[#8A704C]">
                          {meta.labelThai}
                        </span>
                      </div>
                      <p className="text-xs text-[#43423F]">
                        {order.customerName} (LINE: {order.lineDisplayName}) ·{' '}
                        {order.itemNames.join(', ')}
                      </p>
                      <p className="font-mono tabular-nums text-xs text-[#6B6964]">
                        ฿{order.totalThb.toLocaleString('th-TH')} ·{' '}
                        {order.paymentMethod === 'promptpay' ? 'พร้อมเพย์' : 'บัตรเครดิต'}
                      </p>
                    </div>

                    <div className="shrink-0">
                      {meta.nextStatus && nextMeta ? (
                        <button
                          type="button"
                          onClick={() => onAdvanceOrderStatus(order, meta.nextStatus!)}
                          className="px-4 py-2 bg-[#141413] text-white text-xs font-medium hover:bg-[#2C2C2A] transition-colors whitespace-nowrap"
                        >
                          อัปเดตเป็น “{nextMeta.labelThai}” + ส่ง LINE
                        </button>
                      ) : (
                        <span className="text-xs text-[#15803D] font-medium">
                          เสร็จสมบูรณ์แล้ว
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-[#E5E4E0] overflow-hidden">
            <div className="bg-[#06C755] text-white px-5 py-3.5 flex items-center justify-between text-xs font-medium">
              <span>ประวัติการส่งแจ้งเตือน LINE ล่าสุด</span>
              <span className="font-mono tabular-nums">{notifications.length} รายการ</span>
            </div>
            <div className="divide-y divide-[#ECEBE6] max-h-[560px] overflow-y-auto">
              {notifications.map((n) => (
                <div key={n.id} className="p-4 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-[#6B6964]">
                    <span className="font-medium text-[#141413]">
                      {n.lineDisplayName}
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatTimeShort(n.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-[#141413]">
                    {n.messageTitle}
                  </p>
                  <p className="text-xs text-[#575652] leading-relaxed">
                    {n.messageBody}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
