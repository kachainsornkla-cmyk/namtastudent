import { ArrowRight, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { useMemo, useState } from 'react';
import { HERO_IMAGE_URL } from '../data/seedCatalog';
import type {
  FragranceFamily,
  PerfumeProduct,
  RecommendationItem,
  UserBehaviorProfile,
} from '../types';
import { FAMILY_LABELS_THAI, getDominantFamily } from '../utils/recommendations';
import { PerfumeVisual } from './PerfumeVisual';

interface StorefrontViewProps {
  products: PerfumeProduct[];
  recommendations: RecommendationItem[];
  behaviorProfile: UserBehaviorProfile;
  onSelectProduct: (product: PerfumeProduct) => void;
  onAddToCart: (product: PerfumeProduct) => void;
  onFilterFamily: (family: FragranceFamily | 'All') => void;
  onResetBehavior: () => void;
}

const FILTER_OPTIONS: Array<{ value: FragranceFamily | 'All'; label: string }> = [
  { value: 'All', label: 'ทั้งหมด' },
  { value: 'Woody', label: 'Woody' },
  { value: 'Floral', label: 'Floral' },
  { value: 'Citrus', label: 'Citrus' },
  { value: 'Oud', label: 'Oud' },
  { value: 'Fresh', label: 'Fresh' },
  { value: 'Discovery', label: 'Discovery Set' },
];

export function StorefrontView({
  products,
  recommendations,
  behaviorProfile,
  onSelectProduct,
  onAddToCart,
  onFilterFamily,
  onResetBehavior,
}: StorefrontViewProps) {
  const [selectedFamily, setSelectedFamily] = useState<FragranceFamily | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const { family: dominantFamily, totalSignals } = useMemo(
    () => getDominantFamily(behaviorProfile),
    [behaviorProfile]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedFamily !== 'All' && p.family !== selectedFamily) return false;
      if (!q) return true;
      const hay = [
        p.name,
        p.thaiName,
        p.family,
        ...p.topNotes,
        ...p.heartNotes,
        ...p.baseNotes,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [products, selectedFamily, searchQuery]);

  const handleFamilyClick = (family: FragranceFamily | 'All') => {
    setSelectedFamily(family);
    onFilterFamily(family);
  };

  return (
    <main className="pb-24">
      {/* 1. Editorial Campaign Hero */}
      <section className="max-w-[1360px] mx-auto px-5 sm:px-8 pt-8 sm:pt-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-between py-2 sm:py-6">
            <div className="space-y-6">
              <p className="text-xs tracking-[0.18em] text-[#78746D]">
                Haute Parfumerie · Bangkok Atelier
              </p>
              <h1 className="text-4xl sm:text-5xl xl:text-[3.25rem] leading-[1.18] tracking-[-0.015em] text-[#141413] font-semibold">
                ศิลปะแห่งกลิ่นหอม
                <span className="block font-normal text-[#6B6760] mt-1.5">
                  ที่คัดสรรตามเอกลักษณ์ของคุณ
                </span>
              </h1>
              <p className="text-[15px] text-[#575652] leading-relaxed max-w-md">
                น้ำหอมปรุงพิเศษความเข้มข้นสูงจากวัตถุดิบธรรมชาติ พร้อมระบบวิเคราะห์โน้ตกลิ่นตามพฤติกรรมการเลือกชม
                ชำระเงินทันทีผ่านพร้อมเพย์และบัตรเครดิต พร้อมแจ้งเตือนทุกขั้นตอนผ่าน LINE
              </p>
            </div>

            <div className="pt-8 space-y-6">
              <div className="flex flex-wrap items-center gap-4">
                <a
                  href="#collection"
                  className="inline-flex items-center gap-2.5 px-6 py-3 bg-[#141413] text-white text-sm font-medium hover:bg-[#2C2C2A] transition-colors whitespace-nowrap shrink-0"
                >
                  <span>สำรวจคอลเลกชัน</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </a>
                <a
                  href="#recommendations"
                  className="inline-flex items-center gap-2 px-5 py-3 border border-[#D8D6D0] text-[#141413] text-sm font-medium hover:border-[#141413] transition-colors whitespace-nowrap shrink-0"
                >
                  <span>กลิ่นที่เหมาะกับคุณ</span>
                </a>
              </div>

              <div className="pt-6 border-t border-[#E5E4E0] grid grid-cols-3 gap-5 text-xs text-[#575652]">
                <div>
                  <p className="font-mono tabular-nums text-sm sm:text-[15px] text-[#141413] font-medium">
                    25–30%
                  </p>
                  <p className="mt-0.5">ความเข้มข้นหัวน้ำหอม</p>
                </div>
                <div>
                  <p className="font-mono tabular-nums text-sm sm:text-[15px] text-[#141413] font-medium">
                    PromptPay · Card
                  </p>
                  <p className="mt-0.5">ชำระเงินปลอดภัยทันที</p>
                </div>
                <div>
                  <p className="font-mono tabular-nums text-sm sm:text-[15px] text-[#141413] font-medium">
                    LINE Alert
                  </p>
                  <p className="mt-0.5">แจ้งเตือนสถานะทุกขั้นตอน</p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 relative bg-[#ECEAE4] overflow-hidden min-h-[320px] sm:min-h-[420px]">
            <img
              src={HERO_IMAGE_URL}
              alt="SANTAL & SILK signature smoked glass perfume flacon on travertine plinth"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-6 sm:p-8 flex items-end justify-between gap-4">
              <div className="text-white">
                <p className="text-xs tracking-[0.14em] text-white/80">
                  Signature Edition · 100 ml
                </p>
                <p className="font-serif text-2xl sm:text-3xl mt-1">
                  Sandalwood &amp; Amber
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const sig = products.find((p) => p.id === 'santal-nocturne');
                  if (sig) onSelectProduct(sig);
                }}
                className="px-4 py-2 bg-white text-[#141413] text-xs font-medium hover:bg-[#F3F2EE] transition-colors whitespace-nowrap shrink-0"
              >
                ดูรายละเอียดกลิ่น
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Behavioral Personalized Recommendations */}
      <section
        id="recommendations"
        className="max-w-[1360px] mx-auto px-5 sm:px-8 pt-20"
      >
        <div className="border-t border-[#E5E4E0] pt-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div className="space-y-2">
              <p className="text-xs tracking-[0.15em] text-[#8A704C]">
                แนะนำสินค้าตามพฤติกรรมผู้ใช้งาน
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl text-[#141413]">
                คัดสรรกลิ่นหอมสำหรับคุณโดยเฉพาะ
              </h2>
              <p className="text-sm text-[#575652]">
                {dominantFamily ? (
                  <>
                    ตรวจพบความชอบกลุ่มกลิ่น{' '}
                    <strong className="font-medium text-[#141413]">
                      {dominantFamily} ({FAMILY_LABELS_THAI[dominantFamily]})
                    </strong>{' '}
                    จากพฤติกรรมการเลือกชมและเลือกสินค้าของคุณ ({totalSignals}{' '}
                    คะแนนสัญญาณพฤติกรรม)
                  </>
                ) : (
                  'ลองคลิกชมรายละเอียดน้ำหอมหรือเลือกกลุ่มกลิ่นที่สนใจ ระบบจะปรับอันดับคำแนะนำแบบเรียลไทม์ทันที'
                )}
              </p>
            </div>

            {totalSignals > 0 && (
              <button
                type="button"
                onClick={onResetBehavior}
                className="inline-flex items-center gap-2 text-xs font-medium text-[#575652] hover:text-[#141413] transition-colors self-start md:self-auto whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>รีเซ็ตโปรไฟล์พฤติกรรม</span>
              </button>
            )}
          </div>

          <div
            data-testid="recommendations-grid"
            className="grid grid-cols-1 md:grid-cols-3 gap-6"
          >
            {recommendations.map((rec, idx) => (
              <article
                key={rec.product.id}
                className="group bg-white border border-[#E5E4E0] hover:border-[#BDBAB2] transition-all duration-200 flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => onSelectProduct(rec.product)}
                  aria-label={`ดูรายละเอียด ${rec.product.name}`}
                  className="aspect-[4/3] w-full bg-[#F2F1EE] overflow-hidden text-left"
                >
                  <PerfumeVisual product={rec.product} />
                </button>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#6B6964]">
                      <span>
                        อันดับที่ {idx + 1} · {rec.product.family}
                      </span>
                      <span className="font-mono tabular-nums text-[#8A704C] font-medium">
                        ตรงใจ {rec.affinityPercent}%
                      </span>
                    </div>

                    <h3 className="font-serif text-xl font-semibold text-[#141413]">
                      <button
                        type="button"
                        onClick={() => onSelectProduct(rec.product)}
                        className="hover:underline text-left"
                      >
                        {rec.product.name}
                      </button>
                    </h3>

                    <p className="text-xs text-[#575652] leading-relaxed">
                      {rec.reasonThai}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-[#F0EFEA] flex items-center justify-between gap-3">
                    <span className="font-mono tabular-nums text-base font-medium text-[#141413]">
                      ฿{rec.product.priceThb.toLocaleString('th-TH')}
                    </span>
                    <button
                      type="button"
                      disabled={rec.product.stock <= 0}
                      onClick={() => onAddToCart(rec.product)}
                      className="px-4 py-2 bg-[#141413] text-white text-xs font-medium hover:bg-[#2E2E2B] disabled:bg-[#C9C7C1] transition-colors whitespace-nowrap shrink-0"
                    >
                      {rec.product.stock > 0 ? 'เพิ่มลงตะกร้า' : 'สินค้าหมด'}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Curated Collection Grid */}
      <section id="collection" className="max-w-[1360px] mx-auto px-5 sm:px-8 pt-20">
        <div className="border-t border-[#E5E4E0] pt-12">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
            <div className="space-y-2">
              <p className="text-xs tracking-[0.15em] text-[#78746D]">
                The Collection · สต็อกอัปเดตอัตโนมัติแบบเรียลไทม์
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl text-[#141413]">
                คอลเลกชันน้ำหอมทั้งหมด
              </h2>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="relative">
                <Search
                  className="w-4 h-4 text-[#78746D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ค้นหาชื่อน้ำหอม หรือโน้ตกลิ่น..."
                  aria-label="ค้นหาชื่อน้ำหอม หรือโน้ตกลิ่น"
                  className="w-full sm:w-64 pl-10 pr-4 py-2 bg-white border border-[#DCDAD4] text-sm text-[#141413] placeholder:text-[#8E8C86] focus:outline-none focus:border-[#141413]"
                />
              </div>
            </div>
          </div>

          {/* Interactive Scent Family Filter Bar */}
          <div
            role="tablist"
            aria-label="กรองตามตระกูลกลิ่น"
            className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-8"
          >
            <SlidersHorizontal
              className="w-4 h-4 text-[#78746D] mr-1 shrink-0"
              aria-hidden="true"
            />
            {FILTER_OPTIONS.map((opt) => {
              const active = selectedFamily === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleFamilyClick(opt.value)}
                  className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${
                    active
                      ? 'bg-[#141413] text-white border-[#141413]'
                      : 'bg-white text-[#575652] border-[#E4E3DE] hover:border-[#141413] hover:text-[#141413]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {filteredProducts.length === 0 ? (
            <div className="bg-white border border-[#E5E4E0] p-12 text-center space-y-3">
              <p className="font-serif text-2xl text-[#141413]">
                ไม่พบน้ำหอมที่ตรงกับคำค้นหา
              </p>
              <p className="text-sm text-[#575652]">
                ลองเปลี่ยนตระกูลกลิ่นหรือล้างคำค้นหาเพื่อดูคอลเลกชันทั้งหมด
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedFamily('All');
                  setSearchQuery('');
                }}
                className="mt-2 px-5 py-2 bg-[#141413] text-white text-xs font-medium"
              >
                แสดงน้ำหอมทั้งหมด
              </button>
            </div>
          ) : (
            <div
              data-testid="catalog-grid"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7"
            >
              {filteredProducts.map((product) => {
                const isLowStock =
                  product.stock > 0 && product.stock <= product.reorderThreshold;

                return (
                  <article
                    key={product.id}
                    className="group bg-white border border-[#E5E4E0] hover:border-[#BDBAB2] transition-all duration-200 flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectProduct(product)}
                      aria-label={`เปิดรายละเอียด ${product.name}`}
                      className="aspect-[4/3] w-full bg-[#F2F1EE] overflow-hidden text-left"
                    >
                      <PerfumeVisual product={product} />
                    </button>

                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs text-[#6B6964]">
                          <span>
                            {product.concentration} · {product.volumeMl} ml
                          </span>
                          <span
                            className={`font-mono tabular-nums ${
                              product.stock === 0
                                ? 'text-[#B91C1C]'
                                : isLowStock
                                ? 'text-[#B45309] font-medium'
                                : 'text-[#575652]'
                            }`}
                          >
                            {product.stock === 0
                              ? 'หมดชั่วคราว'
                              : isLowStock
                              ? `เหลือน้อย ${product.stock} ขวด`
                              : `คงเหลือ ${product.stock} ขวด`}
                          </span>
                        </div>

                        <h3 className="font-serif text-[22px] font-semibold text-[#141413] leading-snug">
                          <button
                            type="button"
                            onClick={() => onSelectProduct(product)}
                            className="hover:underline text-left"
                          >
                            {product.name}
                          </button>
                        </h3>

                        <p className="text-xs text-[#575652]">
                          {product.thaiName}
                        </p>

                        <p className="text-xs text-[#78746D] pt-1">
                          โน้ตหลัก: {product.topNotes[0]} · {product.heartNotes[0]} ·{' '}
                          {product.baseNotes[0]}
                        </p>
                      </div>

                      <div className="pt-4 border-t border-[#F0EFEA] flex items-center justify-between gap-3">
                        <span className="font-mono tabular-nums text-base font-medium text-[#141413]">
                          ฿{product.priceThb.toLocaleString('th-TH')}
                        </span>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectProduct(product)}
                            className="px-3 py-2 text-xs font-medium text-[#141413] border border-[#DCDAD4] hover:border-[#141413] transition-colors whitespace-nowrap shrink-0"
                          >
                            โน้ตกลิ่น
                          </button>
                          <button
                            type="button"
                            disabled={product.stock <= 0}
                            onClick={() => onAddToCart(product)}
                            aria-label={`เพิ่ม ${product.name} ลงตะกร้า`}
                            className="px-4 py-2 bg-[#141413] text-white text-xs font-medium hover:bg-[#2C2C2A] disabled:bg-[#C9C7C1] transition-colors whitespace-nowrap shrink-0"
                          >
                            เพิ่มลงตะกร้า
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
