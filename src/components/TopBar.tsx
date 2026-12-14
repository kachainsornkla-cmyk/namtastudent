import { Menu, ShoppingBag, X } from 'lucide-react';
import { useState } from 'react';

export type ActivePage = 'storefront' | 'orders' | 'admin';

interface TopBarProps {
  activePage: ActivePage;
  cartCount: number;
  onNavigate: (page: ActivePage, sectionId?: string) => void;
  onOpenCart: () => void;
}

export function TopBar({
  activePage,
  cartCount,
  onNavigate,
  onOpenCart,
}: TopBarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (page: ActivePage, sectionId?: string) => {
    setMobileMenuOpen(false);
    onNavigate(page, sectionId);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FAFAFA]/95 backdrop-blur-sm border-b border-[#E5E4E0]">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-3 md:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick('storefront')}
          className="font-serif text-lg sm:text-2xl font-semibold tracking-[0.12em] sm:tracking-[0.14em] text-[#141413] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#141413]"
        >
          SANTAL &amp; SILK
        </button>

        {/* Zone 2: 4 Single-line Navigation Links */}
        <nav
          aria-label="เมนูหลัก"
          className="hidden md:flex items-center gap-8 text-sm font-medium text-[#575652]"
        >
          <button
            type="button"
            onClick={() => handleNavClick('storefront', 'collection')}
            className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
              activePage === 'storefront'
                ? 'text-[#141413] border-[#141413]'
                : 'border-transparent hover:text-[#141413]'
            }`}
          >
            คอลเลกชัน
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('storefront', 'recommendations')}
            className="whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:text-[#141413] transition-colors"
          >
            แนะนำสำหรับคุณ
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('orders')}
            className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
              activePage === 'orders'
                ? 'text-[#141413] border-[#141413]'
                : 'border-transparent hover:text-[#141413]'
            }`}
          >
            ติดตามคำสั่งซื้อ
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('admin')}
            className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
              activePage === 'admin'
                ? 'text-[#141413] border-[#141413]'
                : 'border-transparent hover:text-[#141413]'
            }`}
          >
            ระบบจัดการร้าน
          </button>
        </nav>

        {/* Zone 3: 1 Primary Action */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`เปิดตะกร้าสินค้า มี ${cartCount} ชิ้น`}
            className="inline-flex items-center gap-2 px-3 sm:px-4 py-2 bg-[#141413] text-white text-xs sm:text-sm font-medium hover:bg-[#2C2C2A] transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              ตะกร้า<span className="hidden sm:inline">สินค้า</span>
            </span>
            <span className="font-mono tabular-nums text-xs text-[#D6D4CE]">
              ({cartCount})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'ปิดเมนูนำทาง' : 'เปิดเมนูนำทาง'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 border border-[#DFDDD8] text-[#141413]"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          aria-label="เมนูนำทางมือถือ"
          className="md:hidden border-t border-[#E5E4E0] bg-white px-5 py-3 flex flex-col gap-1"
        >
          <button
            type="button"
            onClick={() => handleNavClick('storefront', 'collection')}
            className="text-left py-2.5 text-sm font-medium text-[#141413] border-b border-[#F1F0EC]"
          >
            คอลเลกชันน้ำหอม
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('storefront', 'recommendations')}
            className="text-left py-2.5 text-sm font-medium text-[#141413] border-b border-[#F1F0EC]"
          >
            แนะนำตามพฤติกรรม
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('orders')}
            className="text-left py-2.5 text-sm font-medium text-[#141413] border-b border-[#F1F0EC]"
          >
            ติดตามคำสั่งซื้อ &amp; แจ้งเตือน LINE
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('admin')}
            className="text-left py-2.5 text-sm font-medium text-[#141413]"
          >
            ระบบจัดการร้าน &amp; วิเคราะห์ยอดขาย
          </button>
        </nav>
      )}
    </header>
  );
}
