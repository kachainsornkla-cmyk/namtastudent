import {
  CheckCircle2,
  CreditCard,
  MessageCircle,
  Minus,
  Plus,
  QrCode,
  Trash2,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useMemo, useState } from 'react';
import {
  MERCHANT_PROMPTPAY_ID,
  MERCHANT_PROMPTPAY_NAME,
} from '../data/seedCatalog';
import type {
  CartItem,
  LineNotificationRecord,
  OrderRecord,
  PaymentMethod,
  PerfumeProduct,
} from '../types';
import {
  detectCardBrand,
  formatCardExpiry,
  formatCardNumber,
  generatePromptPayPayload,
  validateCreditCardForm,
} from '../utils/promptpay';
import { PerfumeVisual } from './PerfumeVisual';

interface CartCheckoutDrawerProps {
  open: boolean;
  cart: CartItem[];
  products: PerfumeProduct[];
  defaultCustomerName?: string;
  onClose: () => void;
  onUpdateQuantity: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onSubmitOrder: (payload: {
    customerName: string;
    customerPhone: string;
    shippingAddress: string;
    lineDisplayName: string;
    paymentMethod: PaymentMethod;
    cardLast4?: string;
  }) => Promise<{
    ok: boolean;
    error?: string;
    order?: OrderRecord;
    notification?: LineNotificationRecord;
    autoRestockedNames?: string[];
  }>;
  onViewOrders: () => void;
}

const FREE_SHIPPING_THRESHOLD = 3000;
const FLAT_SHIPPING_THB = 120;

export function CartCheckoutDrawer({
  open,
  cart,
  products,
  defaultCustomerName = '',
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onSubmitOrder,
  onViewOrders,
}: CartCheckoutDrawerProps) {
  const [step, setStep] = useState<'cart' | 'checkout' | 'confirmed'>('cart');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('promptpay');

  // Customer info
  const [customerName, setCustomerName] = useState(defaultCustomerName);
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [lineDisplayName, setLineDisplayName] = useState('');

  // Credit card form
  const [cardHolder, setCardHolder] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');

  // PromptPay QR timer (15:00)
  const [qrSecondsLeft, setQrSecondsLeft] = useState(900);
  const [submitting, setSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Confirmation state
  const [confirmedData, setConfirmedData] = useState<{
    order: OrderRecord;
    notification: LineNotificationRecord;
    autoRestockedNames: string[];
  } | null>(null);

  useEffect(() => {
    if (defaultCustomerName && !customerName) {
      setCustomerName(defaultCustomerName);
    }
  }, [defaultCustomerName, customerName]);

  useEffect(() => {
    if (!open || step !== 'checkout' || paymentMethod !== 'promptpay') return;
    setQrSecondsLeft(900);
    const id = window.setInterval(() => {
      setQrSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, step, paymentMethod]);

  const enrichedCart = useMemo(() => {
    return cart
      .map((item) => {
        const product = products.find((p) => p.id === item.productId);
        return product ? { ...item, product } : null;
      })
      .filter((x): x is { productId: string; quantity: number; product: PerfumeProduct } =>
        Boolean(x)
      );
  }, [cart, products]);

  const subtotalThb = useMemo(
    () =>
      enrichedCart.reduce(
        (sum, item) => sum + item.product.priceThb * item.quantity,
        0
      ),
    [enrichedCart]
  );

  const shippingThb =
    subtotalThb === 0 || subtotalThb >= FREE_SHIPPING_THRESHOLD
      ? 0
      : FLAT_SHIPPING_THB;
  const totalThb = subtotalThb + shippingThb;

  const promptPayPayload = useMemo(
    () => generatePromptPayPayload(MERCHANT_PROMPTPAY_ID, totalThb),
    [totalThb]
  );

  const cardBrand = detectCardBrand(cardNumber);

  if (!open) return null;

  const handleClose = () => {
    if (step === 'confirmed') {
      setStep('cart');
      setConfirmedData(null);
    }
    onClose();
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};

    if (customerName.trim().length < 2) {
      errors.customerName = 'กรุณาระบุชื่อ-นามสกุลผู้รับ';
    }
    if (customerPhone.replace(/\D/g, '').length < 9) {
      errors.customerPhone = 'กรุณาระบุเบอร์โทรศัพท์ 9–10 หลัก';
    }
    if (shippingAddress.trim().length < 8) {
      errors.shippingAddress = 'กรุณาระบุที่อยู่จัดส่งให้ครบถ้วน';
    }
    if (lineDisplayName.trim().length < 2) {
      errors.lineDisplayName = 'กรุณาระบุ LINE ID หรือชื่อบัญชี LINE เพื่อรับแจ้งเตือน';
    }

    let cardLast4: string | undefined;
    if (paymentMethod === 'credit_card') {
      const cardValidation = validateCreditCardForm({
        cardHolder,
        cardNumber,
        expiry: cardExpiry,
        cvv: cardCvv,
      });
      if (!cardValidation.valid) {
        Object.assign(errors, cardValidation.errors);
      } else {
        cardLast4 = cardValidation.last4;
      }
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setFormErrors({});
    setSubmitting(true);
    const result = await onSubmitOrder({
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      shippingAddress: shippingAddress.trim(),
      lineDisplayName: lineDisplayName.trim(),
      paymentMethod,
      cardLast4,
    });
    setSubmitting(false);

    if (!result.ok || !result.order || !result.notification) {
      setFormErrors({
        submit: result.error || 'ไม่สามารถดำเนินการชำระเงินได้ กรุณาลองใหม่',
      });
      return;
    }

    setConfirmedData({
      order: result.order,
      notification: result.notification,
      autoRestockedNames: result.autoRestockedNames || [],
    });
    setStep('confirmed');
  };

  const qrMinutes = Math.floor(qrSecondsLeft / 60)
    .toString()
    .padStart(2, '0');
  const qrSeconds = (qrSecondsLeft % 60).toString().padStart(2, '0');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ตะกร้าสินค้าและการชำระเงิน"
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="bg-white w-full max-w-xl h-full flex flex-col border-l border-[#DCDAD4]">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#E5E4E0] flex items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl text-[#141413]">
              {step === 'cart'
                ? 'ตะกร้าสินค้า'
                : step === 'checkout'
                ? 'ชำระเงินและจัดส่ง'
                : 'ยืนยันคำสั่งซื้อสำเร็จ'}
            </h2>
            <p className="text-xs text-[#6B6964] mt-0.5">
              {step === 'cart'
                ? `${enrichedCart.reduce((a, b) => a + b.quantity, 0)} รายการในตะกร้า`
                : step === 'checkout'
                ? 'รองรับ PromptPay QR และบัตรเครดิต/เดบิต พร้อมแจ้งเตือน LINE'
                : 'ระบบตัดสต็อกและส่งข้อความแจ้งเตือนผ่าน LINE แล้ว'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="ปิดตะกร้าสินค้า"
            className="w-9 h-9 inline-flex items-center justify-center border border-[#E4E3DE] text-[#141413] hover:border-[#141413]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {step === 'cart' && (
            <>
              {enrichedCart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-16 space-y-4">
                  <p className="font-serif text-2xl text-[#141413]">
                    ตะกร้าสินค้าของคุณยังว่างอยู่
                  </p>
                  <p className="text-sm text-[#575652] max-w-xs">
                    เลือกน้ำหอมกลิ่นที่ใช่จากคอลเลกชัน เพื่อรับสิทธิ์จัดส่งด่วนพิเศษฟรีเมื่อครบ ฿3,000
                  </p>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="px-5 py-2.5 bg-[#141413] text-white text-xs font-medium"
                  >
                    เลือกชมคอลเลกชัน
                  </button>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="bg-[#F6F5F1] border border-[#E5E4DF] p-3.5 text-xs text-[#43423F]">
                    {subtotalThb >= FREE_SHIPPING_THRESHOLD ? (
                      <span>ได้รับสิทธิ์จัดส่งด่วนพิเศษฟรี (ยอดสั่งซื้อครบ ฿3,000)</span>
                    ) : (
                      <span>
                        สั่งซื้อเพิ่มอีก{' '}
                        <strong className="font-mono tabular-nums text-[#141413]">
                          ฿{(FREE_SHIPPING_THRESHOLD - subtotalThb).toLocaleString('th-TH')}
                        </strong>{' '}
                        เพื่อรับสิทธิ์จัดส่งฟรี
                      </span>
                    )}
                  </div>

                  <ul className="divide-y divide-[#ECEBE6]">
                    {enrichedCart.map(({ product, quantity }) => (
                      <li key={product.id} className="py-4 flex gap-4">
                        <div className="w-20 h-20 bg-[#F2F1EE] shrink-0 overflow-hidden">
                          <PerfumeVisual product={product} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="font-serif text-lg font-semibold text-[#141413] leading-tight">
                                {product.name}
                              </h3>
                              <p className="text-xs text-[#6B6964]">
                                {product.concentration} · {product.volumeMl} ml
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onRemoveItem(product.id)}
                              aria-label={`ลบ ${product.name} ออกจากตะกร้า`}
                              className="p-1.5 text-[#78746D] hover:text-[#B91C1C]"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>

                          <div className="mt-3 flex items-center justify-between gap-3">
                            <div className="inline-flex items-center border border-[#DCDAD4]">
                              <button
                                type="button"
                                aria-label={`ลดจำนวน ${product.name}`}
                                onClick={() => onUpdateQuantity(product.id, -1)}
                                className="w-8 h-8 inline-flex items-center justify-center hover:bg-[#F5F4F0]"
                              >
                                <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                              <span className="w-8 text-center font-mono tabular-nums text-xs">
                                {quantity}
                              </span>
                              <button
                                type="button"
                                aria-label={`เพิ่มจำนวน ${product.name}`}
                                disabled={quantity >= product.stock}
                                onClick={() => onUpdateQuantity(product.id, 1)}
                                className="w-8 h-8 inline-flex items-center justify-center hover:bg-[#F5F4F0] disabled:opacity-40"
                              >
                                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>

                            <span className="font-mono tabular-nums text-sm font-medium text-[#141413]">
                              ฿{(product.priceThb * quantity).toLocaleString('th-TH')}
                            </span>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}

          {step === 'checkout' && (
            <form
              id="checkout-form"
              onSubmit={handleCheckoutSubmit}
              className="space-y-6"
              noValidate
            >
              {/* Shipping & LINE Notification Info */}
              <div className="space-y-4">
                <h3 className="text-xs font-medium tracking-[0.12em] text-[#6B6964]">
                  ข้อมูลจัดส่งและการแจ้งเตือนผ่าน LINE
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="checkout-name"
                      className="block text-xs font-medium text-[#2E2D2A] mb-1"
                    >
                      ชื่อ-นามสกุลผู้รับ *
                    </label>
                    <input
                      id="checkout-name"
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="เช่น นภัสสร วงศ์สุวรรณ"
                      className="w-full px-3 py-2 border border-[#DCDAD4] text-sm focus:outline-none focus:border-[#141413]"
                    />
                    {formErrors.customerName && (
                      <p className="text-xs text-[#B91C1C] mt-1">
                        {formErrors.customerName}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-phone"
                      className="block text-xs font-medium text-[#2E2D2A] mb-1"
                    >
                      เบอร์โทรศัพท์ *
                    </label>
                    <input
                      id="checkout-phone"
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="08X-XXX-XXXX"
                      className="w-full px-3 py-2 border border-[#DCDAD4] text-sm font-mono focus:outline-none focus:border-[#141413]"
                    />
                    {formErrors.customerPhone && (
                      <p className="text-xs text-[#B91C1C] mt-1">
                        {formErrors.customerPhone}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="checkout-line"
                    className="block text-xs font-medium text-[#2E2D2A] mb-1"
                  >
                    LINE ID หรือชื่อบัญชี LINE (สำหรับรับแจ้งเตือนสถานะคำสั่งซื้อ) *
                  </label>
                  <input
                    id="checkout-line"
                    type="text"
                    value={lineDisplayName}
                    onChange={(e) => setLineDisplayName(e.target.value)}
                    placeholder="เช่น @napassorn.w"
                    className="w-full px-3 py-2 border border-[#DCDAD4] text-sm focus:outline-none focus:border-[#141413]"
                  />
                  {formErrors.lineDisplayName && (
                    <p className="text-xs text-[#B91C1C] mt-1">
                      {formErrors.lineDisplayName}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="checkout-address"
                    className="block text-xs font-medium text-[#2E2D2A] mb-1"
                  >
                    ที่อยู่จัดส่ง *
                  </label>
                  <textarea
                    id="checkout-address"
                    rows={2}
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    placeholder="บ้านเลขที่ อาคาร ถนน แขวง/ตำบล เขต/อำเภอ จังหวัด รหัสไปรษณีย์"
                    className="w-full px-3 py-2 border border-[#DCDAD4] text-sm focus:outline-none focus:border-[#141413]"
                  />
                  {formErrors.shippingAddress && (
                    <p className="text-xs text-[#B91C1C] mt-1">
                      {formErrors.shippingAddress}
                    </p>
                  )}
                </div>
              </div>

              {/* Payment Method Selector */}
              <div className="space-y-4 pt-4 border-t border-[#ECEBE6]">
                <h3 className="text-xs font-medium tracking-[0.12em] text-[#6B6964]">
                  ช่องทางการชำระเงิน
                </h3>

                <div
                  role="tablist"
                  aria-label="เลือกวิธีชำระเงิน"
                  className="grid grid-cols-2 gap-2"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={paymentMethod === 'promptpay'}
                    onClick={() => {
                      setPaymentMethod('promptpay');
                      setFormErrors({});
                    }}
                    className={`flex items-center justify-center gap-2 py-3 px-4 border text-xs font-medium transition-colors ${
                      paymentMethod === 'promptpay'
                        ? 'bg-[#141413] text-white border-[#141413]'
                        : 'bg-white text-[#141413] border-[#DCDAD4] hover:border-[#141413]'
                    }`}
                  >
                    <QrCode className="w-4 h-4" aria-hidden="true" />
                    <span>พร้อมเพย์ QR</span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={paymentMethod === 'credit_card'}
                    onClick={() => {
                      setPaymentMethod('credit_card');
                      setFormErrors({});
                    }}
                    className={`flex items-center justify-center gap-2 py-3 px-4 border text-xs font-medium transition-colors ${
                      paymentMethod === 'credit_card'
                        ? 'bg-[#141413] text-white border-[#141413]'
                        : 'bg-white text-[#141413] border-[#DCDAD4] hover:border-[#141413]'
                    }`}
                  >
                    <CreditCard className="w-4 h-4" aria-hidden="true" />
                    <span>บัตรเครดิต / เดบิต</span>
                  </button>
                </div>

                {paymentMethod === 'promptpay' ? (
                  <div className="bg-[#F7F6F2] border border-[#E5E4DF] p-5 flex flex-col items-center text-center space-y-3">
                    <div className="text-xs font-medium text-[#113566] tracking-wide">
                      THAI QR PAYMENT · PROMPTPAY
                    </div>
                    <div
                      data-testid="promptpay-qr"
                      className="bg-white p-3.5 border border-[#E5E4DF]"
                    >
                      <QRCodeSVG
                        value={promptPayPayload}
                        size={172}
                        level="M"
                        bgColor="#FFFFFF"
                        fgColor="#141413"
                      />
                    </div>
                    <div className="space-y-1">
                      <p className="font-mono tabular-nums text-lg font-semibold text-[#141413]">
                        ฿{totalThb.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                      </p>
                      <p className="text-xs text-[#575652]">
                        {MERCHANT_PROMPTPAY_NAME}
                      </p>
                      <p className="font-mono tabular-nums text-[11px] text-[#78746D]">
                        รหัสพร้อมเพย์: {MERCHANT_PROMPTPAY_ID} · หมดอายุใน{' '}
                        {qrMinutes}:{qrSeconds}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="bg-[#F7F6F2] border border-[#E5E4DF] p-4 space-y-3">
                    <div className="flex items-center justify-between text-xs text-[#575652]">
                      <span>รองรับ Visa · Mastercard · JCB</span>
                      <span className="font-mono font-medium text-[#141413]">
                        {cardBrand}
                      </span>
                    </div>

                    <div>
                      <label
                        htmlFor="card-holder"
                        className="block text-xs font-medium text-[#2E2D2A] mb-1"
                      >
                        ชื่อผู้ถือบัตร (ภาษาอังกฤษ) *
                      </label>
                      <input
                        id="card-holder"
                        type="text"
                        value={cardHolder}
                        onChange={(e) => setCardHolder(e.target.value.toUpperCase())}
                        placeholder="NAPASSORN WONGSUWAN"
                        className="w-full px-3 py-2 bg-white border border-[#DCDAD4] text-sm font-mono focus:outline-none focus:border-[#141413]"
                      />
                      {formErrors.cardHolder && (
                        <p className="text-xs text-[#B91C1C] mt-1">
                          {formErrors.cardHolder}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="card-number"
                        className="block text-xs font-medium text-[#2E2D2A] mb-1"
                      >
                        หมายเลขบัตร 16 หลัก *
                      </label>
                      <input
                        id="card-number"
                        type="text"
                        inputMode="numeric"
                        value={cardNumber}
                        onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                        placeholder="4242 4242 4242 4242"
                        className="w-full px-3 py-2 bg-white border border-[#DCDAD4] text-sm font-mono tabular-nums focus:outline-none focus:border-[#141413]"
                      />
                      {formErrors.cardNumber && (
                        <p className="text-xs text-[#B91C1C] mt-1">
                          {formErrors.cardNumber}
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="card-expiry"
                          className="block text-xs font-medium text-[#2E2D2A] mb-1"
                        >
                          วันหมดอายุ (MM/YY) *
                        </label>
                        <input
                          id="card-expiry"
                          type="text"
                          inputMode="numeric"
                          value={cardExpiry}
                          onChange={(e) => setCardExpiry(formatCardExpiry(e.target.value))}
                          placeholder="12/30"
                          className="w-full px-3 py-2 bg-white border border-[#DCDAD4] text-sm font-mono tabular-nums focus:outline-none focus:border-[#141413]"
                        />
                        {formErrors.expiry && (
                          <p className="text-xs text-[#B91C1C] mt-1">
                            {formErrors.expiry}
                          </p>
                        )}
                      </div>
                      <div>
                        <label
                          htmlFor="card-cvv"
                          className="block text-xs font-medium text-[#2E2D2A] mb-1"
                        >
                          รหัส CVV *
                        </label>
                        <input
                          id="card-cvv"
                          type="password"
                          inputMode="numeric"
                          maxLength={4}
                          value={cardCvv}
                          onChange={(e) =>
                            setCardCvv(e.target.value.replace(/\D/g, '').slice(0, 4))
                          }
                          placeholder="123"
                          className="w-full px-3 py-2 bg-white border border-[#DCDAD4] text-sm font-mono tabular-nums focus:outline-none focus:border-[#141413]"
                        />
                        {formErrors.cvv && (
                          <p className="text-xs text-[#B91C1C] mt-1">
                            {formErrors.cvv}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {formErrors.submit && (
                  <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] p-3">
                    {formErrors.submit}
                  </p>
                )}
              </div>
            </form>
          )}

          {step === 'confirmed' && confirmedData && (
            <div className="space-y-6">
              <div className="bg-[#F6F5F1] border border-[#E5E4DF] p-5 space-y-2">
                <div className="flex items-center gap-2 text-[#15803D] text-sm font-medium">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>ชำระเงินสำเร็จและตัดสต็อกอัตโนมัติแล้ว</span>
                </div>
                <p className="font-mono tabular-nums text-lg font-semibold text-[#141413]">
                  หมายเลขคำสั่งซื้อ: {confirmedData.order.orderNumber}
                </p>
                <p className="text-xs text-[#575652]">
                  ยอดชำระ ฿{confirmedData.order.totalThb.toLocaleString('th-TH')} ·{' '}
                  {confirmedData.order.paymentMethod === 'promptpay'
                    ? 'พร้อมเพย์ QR'
                    : `บัตรเครดิตลงท้าย ${confirmedData.order.cardLast4 || '****'}`}{' '}
                  · อ้างอิง {confirmedData.order.paymentRef}
                </p>
              </div>

              {confirmedData.autoRestockedNames.length > 0 && (
                <div className="bg-[#FFFBEB] border border-[#FDE68A] p-4 text-xs text-[#92400E]">
                  ระบบจัดการสต็อกอัตโนมัติ: สินค้า{' '}
                  <strong>{confirmedData.autoRestockedNames.join(', ')}</strong>{' '}
                  ลดลงถึงเกณฑ์ขั้นต่ำ ระบบได้สั่งเติมสต็อกอัตโนมัติและบันทึก Log เรียบร้อยแล้ว
                </div>
              )}

              {/* Live LINE Notification Preview */}
              <div className="border border-[#DCDAD4] overflow-hidden">
                <div className="bg-[#06C755] text-white px-4 py-3 flex items-center justify-between text-xs font-medium">
                  <span className="inline-flex items-center gap-2">
                    <MessageCircle className="w-4 h-4" aria-hidden="true" />
                    LINE Official Account · SANTAL &amp; SILK
                  </span>
                  <span>ส่งถึง {confirmedData.notification.lineDisplayName}</span>
                </div>
                <div className="bg-[#EEF2F6] p-4">
                  <div className="bg-white border border-[#E2E8F0] p-4 space-y-2 max-w-md">
                    <p className="text-xs font-semibold text-[#141413]">
                      {confirmedData.notification.messageTitle}
                    </p>
                    <p className="text-xs text-[#475569] leading-relaxed">
                      {confirmedData.notification.messageBody}
                    </p>
                    <div className="pt-2 border-t border-[#F1F5F9] flex items-center justify-between text-[11px] text-[#64748B]">
                      <span>สถานะ: ชำระเงินแล้ว</span>
                      <span className="font-mono">ส่งแจ้งเตือนสำเร็จ</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[#E5E4E0] bg-[#FAFAFA] space-y-3">
          {step !== 'confirmed' && enrichedCart.length > 0 && (
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#575652] text-xs">
                <span>ยอดรวมสินค้า</span>
                <span className="font-mono tabular-nums">
                  ฿{subtotalThb.toLocaleString('th-TH')}
                </span>
              </div>
              <div className="flex justify-between text-[#575652] text-xs">
                <span>ค่าจัดส่งด่วนพิเศษ</span>
                <span className="font-mono tabular-nums">
                  {shippingThb === 0 ? 'ฟรี' : `฿${shippingThb.toLocaleString('th-TH')}`}
                </span>
              </div>
              <div className="flex justify-between font-medium text-[#141413] pt-2 border-t border-[#E5E4E0]">
                <span>ยอดชำระสุทธิ</span>
                <span className="font-mono tabular-nums text-base">
                  ฿{totalThb.toLocaleString('th-TH')}
                </span>
              </div>
            </div>
          )}

          {step === 'cart' && enrichedCart.length > 0 && (
            <button
              type="button"
              onClick={() => setStep('checkout')}
              className="w-full py-3 bg-[#141413] text-white text-sm font-medium hover:bg-[#2C2C2A] transition-colors"
            >
              ดำเนินการชำระเงิน
            </button>
          )}

          {step === 'checkout' && (
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setStep('cart')}
                className="px-4 py-3 border border-[#DCDAD4] text-[#141413] text-xs font-medium hover:border-[#141413]"
              >
                ย้อนกลับ
              </button>
              <button
                type="submit"
                form="checkout-form"
                disabled={submitting}
                className="flex-1 py-3 bg-[#141413] text-white text-sm font-medium hover:bg-[#2C2C2A] disabled:bg-[#8E8C86] transition-colors"
              >
                {submitting
                  ? 'กำลังยืนยันการชำระเงิน...'
                  : paymentMethod === 'promptpay'
                  ? `ยืนยันโอนพร้อมเพย์ · ฿${totalThb.toLocaleString('th-TH')}`
                  : `ชำระผ่านบัตรเครดิต · ฿${totalThb.toLocaleString('th-TH')}`}
              </button>
            </div>
          )}

          {step === 'confirmed' && (
            <div className="flex gap-3">
              <button
                type="button"
                onClick={handleClose}
                className="flex-1 py-3 border border-[#DCDAD4] text-[#141413] text-xs font-medium hover:border-[#141413]"
              >
                เลือกซื้อสินค้าต่อ
              </button>
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  onViewOrders();
                }}
                className="flex-1 py-3 bg-[#141413] text-white text-xs font-medium hover:bg-[#2C2C2A]"
              >
                ติดตามคำสั่งซื้อ &amp; LINE
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
