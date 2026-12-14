import { LogIn, LogOut, MessageCircle, Package } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { LineNotificationRecord, OrderRecord } from '../types';
import { ORDER_STATUS_META } from '../utils/inventoryAndAnalytics';

interface OrderTrackingViewProps {
  user: User | null;
  orders: OrderRecord[];
  notifications: LineNotificationRecord[];
  onSignIn: () => void;
  onSignOut: () => void;
  onGoStorefront: () => void;
}

const STEPS = [
  { key: 'paid', label: 'ชำระเงินแล้ว' },
  { key: 'preparing', label: 'จัดเตรียมสินค้า' },
  { key: 'shipped', label: 'จัดส่งแล้ว' },
  { key: 'delivered', label: 'ส่งมอบสำเร็จ' },
] as const;

function formatThaiDateTime(iso: string): string {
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

export function OrderTrackingView({
  user,
  orders,
  notifications,
  onSignIn,
  onSignOut,
  onGoStorefront,
}: OrderTrackingViewProps) {
  return (
    <main className="max-w-[1360px] mx-auto px-5 sm:px-8 py-10 pb-24 space-y-8">
      {/* Header & Account Sync Bar */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E5E4E0]">
        <div>
          <p className="text-xs tracking-[0.15em] text-[#78746D]">
            Order Status &amp; LINE Official Notifications
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#141413] mt-1">
            ติดตามคำสั่งซื้อและประวัติแจ้งเตือน LINE
          </h1>
        </div>

        <div className="flex items-center gap-3">
          {user ? (
            <div className="flex items-center gap-3 text-xs">
              <span className="text-[#575652]">
                ซิงก์คลาวด์แล้ว: <strong className="text-[#141413]">{user.email}</strong>
              </span>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#DCDAD4] text-[#141413] hover:border-[#141413] whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>ออกจากระบบ</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-2 px-4 py-2 border border-[#141413] text-[#141413] text-xs font-medium hover:bg-[#141413] hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>เข้าสู่ระบบด้วย Google เพื่อซิงก์ข้ามอุปกรณ์</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Orders List with Step Progress */}
        <section className="lg:col-span-7 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#141413]">
              รายการคำสั่งซื้อ ({orders.length})
            </h2>
            <span className="text-xs text-[#6B6964]">
              อัปเดตสถานะแบบเรียลไทม์
            </span>
          </div>

          {orders.length === 0 ? (
            <div className="bg-white border border-[#E5E4E0] p-10 text-center space-y-3">
              <Package className="w-6 h-6 text-[#8E8C86] mx-auto" aria-hidden="true" />
              <p className="font-serif text-xl text-[#141413]">ยังไม่มีคำสั่งซื้อ</p>
              <button
                type="button"
                onClick={onGoStorefront}
                className="px-4 py-2 bg-[#141413] text-white text-xs font-medium"
              >
                ไปที่หน้าร้าน
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => {
                const statusMeta = ORDER_STATUS_META[order.status];
                return (
                  <article
                    key={order.id}
                    className="bg-white border border-[#E5E4E0] p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-mono tabular-nums text-sm font-semibold text-[#141413]">
                          {order.orderNumber}
                        </p>
                        <p className="text-xs text-[#6B6964] mt-0.5">
                          {order.customerName} · LINE {order.lineDisplayName} ·{' '}
                          {formatThaiDateTime(order.createdAt)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono tabular-nums text-sm font-semibold text-[#141413]">
                          ฿{order.totalThb.toLocaleString('th-TH')}
                        </p>
                        <p className="text-xs text-[#6B6964]">
                          {order.paymentMethod === 'promptpay'
                            ? 'พร้อมเพย์ QR'
                            : `บัตรเครดิต •••• ${order.cardLast4 || '4242'}`}
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-[#43423F]">
                      รายการ: {order.itemNames.join(' · ')}
                    </p>

                    {/* Order Progress Bar */}
                    <div className="pt-2">
                      <div className="grid grid-cols-4 gap-2">
                        {STEPS.map((st, idx) => {
                          const completed = statusMeta.stepIndex >= idx + 1;
                          return (
                            <div key={st.key} className="space-y-1.5">
                              <div
                                className={`h-1 w-full ${
                                  order.status === 'cancelled'
                                    ? 'bg-[#FECACA]'
                                    : completed
                                    ? 'bg-[#141413]'
                                    : 'bg-[#E5E4E0]'
                                }`}
                              />
                              <p
                                className={`text-[11px] ${
                                  completed ? 'text-[#141413] font-medium' : 'text-[#8E8C86]'
                                }`}
                              >
                                {st.label}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: LINE Official Account Notification Feed */}
        <aside className="lg:col-span-5 border border-[#DCDAD4] bg-white overflow-hidden">
          <div className="bg-[#06C755] text-white px-5 py-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <MessageCircle className="w-5 h-5" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-semibold">SANTAL &amp; SILK Official</h2>
                <p className="text-[11px] text-white/90">
                  แจ้งเตือนสถานะคำสั่งซื้ออัตโนมัติผ่าน LINE
                </p>
              </div>
            </div>
            <span className="font-mono tabular-nums text-xs">
              {notifications.length} ข้อความ
            </span>
          </div>

          <div
            data-testid="line-notification-feed"
            className="bg-[#EEF2F6] p-4 space-y-3 max-h-[620px] overflow-y-auto"
          >
            {notifications.length === 0 ? (
              <p className="text-xs text-[#64748B] text-center py-8">
                ยังไม่มีประวัติการแจ้งเตือน LINE
              </p>
            ) : (
              notifications.map((notif) => (
                <div
                  key={notif.id}
                  className="bg-white border border-[#E2E8F0] p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#64748B]">
                    <span>ถึง {notif.lineDisplayName}</span>
                    <span className="font-mono tabular-nums">
                      {formatThaiDateTime(notif.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-[#141413]">
                    {notif.messageTitle}
                  </p>
                  <p className="text-xs text-[#475569] leading-relaxed">
                    {notif.messageBody}
                  </p>
                  <div className="pt-2 border-t border-[#F1F5F9] flex items-center justify-between text-[11px] text-[#64748B]">
                    <span>
                      สถานะ: {ORDER_STATUS_META[notif.status].labelThai}
                    </span>
                    <span className="text-[#059669] font-medium">ส่งแล้ว</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </aside>
      </div>
    </main>
  );
}
