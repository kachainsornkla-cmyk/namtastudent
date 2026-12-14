import { Minus, Plus, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';
import type { PerfumeProduct } from '../types';
import { FAMILY_LABELS_THAI } from '../utils/recommendations';
import { PerfumeVisual } from './PerfumeVisual';

interface ProductDetailModalProps {
  product: PerfumeProduct | null;
  onClose: () => void;
  onAddToCart: (product: PerfumeProduct, quantity: number) => void;
}

export function ProductDetailModal({
  product,
  onClose,
  onAddToCart,
}: ProductDetailModalProps) {
  const [quantity, setQuantity] = useState(1);

  if (!product) return null;

  const maxQty = Math.max(1, product.stock);
  const safeQty = Math.min(quantity, maxQty);
  const isLowStock = product.stock > 0 && product.stock <= product.reorderThreshold;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/50 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-[#DCDAD4] w-full max-w-4xl max-h-[90vh] overflow-y-auto grid grid-cols-1 md:grid-cols-12">
        {/* Left: Visual + Scent Pyramid */}
        <div className="md:col-span-6 bg-[#F4F3EF] flex flex-col justify-between">
          <div className="aspect-[4/3] w-full overflow-hidden">
            <PerfumeVisual product={product} />
          </div>

          <div className="p-6 border-t border-[#E5E4DF] space-y-4">
            <h3 className="text-xs font-medium tracking-[0.14em] text-[#6B6964]">
              โครงสร้างพีระมิดกลิ่น (Olfactory Pyramid)
            </h3>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-4 pb-2.5 border-b border-[#E5E4DF]">
                <dt className="text-xs text-[#6B6964] shrink-0">Top Notes</dt>
                <dd className="text-right text-[#141413]">
                  {product.topNotes.join(' · ')}
                </dd>
              </div>
              <div className="flex justify-between gap-4 pb-2.5 border-b border-[#E5E4DF]">
                <dt className="text-xs text-[#6B6964] shrink-0">Heart Notes</dt>
                <dd className="text-right text-[#141413]">
                  {product.heartNotes.join(' · ')}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-xs text-[#6B6964] shrink-0">Base Notes</dt>
                <dd className="text-right text-[#141413]">
                  {product.baseNotes.join(' · ')}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Right: Contiguous Purchase Module */}
        <div className="md:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-4">
              <p className="text-xs text-[#78746D]">
                {product.concentration} · {product.volumeMl} ml ·{' '}
                {FAMILY_LABELS_THAI[product.family]}
              </p>
              <button
                type="button"
                onClick={onClose}
                aria-label="ปิดหน้ารายละเอียดสินค้า"
                className="w-9 h-9 inline-flex items-center justify-center border border-[#E4E3DE] text-[#141413] hover:border-[#141413]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div>
              <h2
                id="pdp-title"
                className="font-serif text-3xl sm:text-4xl font-semibold text-[#141413]"
              >
                {product.name}
              </h2>
              <p className="text-sm text-[#575652] mt-1">{product.thaiName}</p>
            </div>

            <div className="flex items-baseline justify-between pt-1">
              <p className="font-mono tabular-nums text-2xl font-medium text-[#141413]">
                ฿{product.priceThb.toLocaleString('th-TH')}
              </p>
              <p className="font-mono text-xs text-[#6B6964]">
                SKU: {product.sku}
              </p>
            </div>

            <p className="text-sm text-[#43423F] leading-relaxed">
              {product.description}
            </p>

            <div className="py-3.5 border-y border-[#ECEBE6] flex items-center justify-between text-xs">
              <span className="text-[#575652]">สถานะสต็อกปัจจุบัน</span>
              <span
                className={`font-mono tabular-nums font-medium ${
                  product.stock === 0
                    ? 'text-[#B91C1C]'
                    : isLowStock
                    ? 'text-[#B45309]'
                    : 'text-[#15803D]'
                }`}
              >
                {product.stock === 0
                  ? 'สินค้าหมดชั่วคราว'
                  : isLowStock
                  ? `เหลือน้อย (${product.stock} ขวด · เปิดเติมสต็อกอัตโนมัติ)`
                  : `พร้อมจัดส่ง (${product.stock} ขวด)`}
              </span>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="inline-flex items-center border border-[#D8D6D0]">
                <button
                  type="button"
                  aria-label="ลดจำนวน"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="w-10 h-11 inline-flex items-center justify-center text-[#141413] hover:bg-[#F5F4F0]"
                >
                  <Minus className="w-4 h-4" aria-hidden="true" />
                </button>
                <span className="w-11 text-center font-mono tabular-nums text-sm text-[#141413]">
                  {safeQty}
                </span>
                <button
                  type="button"
                  aria-label="เพิ่มจำนวน"
                  onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                  className="w-10 h-11 inline-flex items-center justify-center text-[#141413] hover:bg-[#F5F4F0]"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <button
                type="button"
                disabled={product.stock <= 0}
                onClick={() => {
                  onAddToCart(product, safeQty);
                  setQuantity(1);
                  onClose();
                }}
                className="flex-1 h-11 bg-[#141413] text-white text-sm font-medium hover:bg-[#2C2C2A] disabled:bg-[#C9C7C1] transition-colors"
              >
                {product.stock > 0
                  ? `เพิ่มลงตะกร้า · ฿${(product.priceThb * safeQty).toLocaleString('th-TH')}`
                  : 'สินค้าหมดชั่วคราว'}
              </button>
            </div>

            <p className="flex items-center gap-2 text-xs text-[#6B6964]">
              <ShieldCheck className="w-4 h-4 text-[#8A704C] shrink-0" aria-hidden="true" />
              <span>
                จัดส่งด่วนพิเศษฟรีเมื่อสั่งซื้อครบ ฿3,000 · แจ้งเตือนสถานะผ่าน LINE ทันทีหลังชำระเงิน
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
