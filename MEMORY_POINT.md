# MEMORY POINT — SANTAL & SILK Haute Parfumerie

**บันทึกเมื่อ:** 2026-12-09  
**สถานะปัจจุบัน:** ระบบหลักเสร็จสมบูรณ์ พร้อมใช้งาน ทดสอบผ่านครบทุกส่วน (TypeScript, Build, Unit Tests, Security Rules, Browser Verification)

---

## 1. สิ่งที่สร้างเสร็จสมบูรณ์แล้ว
- **หน้าร้านน้ำหอมออนไลน์ (`SANTAL & SILK`)**:
  - 6 รายการน้ำหอมพร้อมภาพถ่ายสตูดิโอ 5 ขวด + งานออกแบบ `Coffret Découverte (5 × 10 ml)`
  - หน้าต่างรายละเอียดกลิ่นพร้อม Olfactory Pyramid (Top / Heart / Base Notes) และสถานะสต็อกเรียลไทม์
  - ฟีเจอร์กรองตามตระกูลกลิ่น (`Woody`, `Floral`, `Citrus`, `Oud`, `Fresh`, `Discovery`) และค้นหาตามชื่อหรือโน้ตกลิ่น
- **ระบบแนะนำสินค้าตามพฤติกรรมผู้ใช้**:
  - บันทึกสัญญาณพฤติกรรม (เข้าชม, กรองตระกูลกลิ่น, เพิ่มลงตะกร้า, สั่งซื้อ) และปรับอันดับคำแนะนำพร้อมเหตุผลภาษาไทยแบบเรียลไทม์
- **ระบบชำระเงิน**:
  - **พร้อมเพย์ (PromptPay QR)**: สร้าง EMVCo QR Code มาตรฐาน ธปท. ตามยอดชำระจริง พร้อมตัวจับเวลา 15 นาที
  - **บัตรเครดิต/เดบิต**: ตรวจสอบหมายเลขบัตร (Luhn), ประเภทบัตร (Visa/Mastercard/JCB), วันหมดอายุ และ CVV
- **ระบบจัดการสต็อกสินค้าอัตโนมัติ**:
  - ตัดสต็อกทันทีหลังชำระเงิน และเติมสต็อกอัตโนมัติทันทีเมื่อคงเหลือต่ำกว่าเกณฑ์ (`reorderThreshold`) พร้อมบันทึกประวัติ (`stockLogs`)
- **ระบบแจ้งเตือนสถานะคำสั่งซื้อผ่าน LINE**:
  - ส่งข้อความแจ้งเตือนภาษาไทยอัตโนมัติทุกสถานะ (`ชำระเงินแล้ว` → `กำลังจัดเตรียมสินค้า` → `จัดส่งแล้ว` → `ส่งมอบสำเร็จ`) พร้อมหน้าติดตามคำสั่งซื้อและฟีด LINE Official Account
- **ระบบวิเคราะห์ยอดขายแบบเรียลไทม์ (Admin Console)**:
  - KPI ยอดขายรวม/วันนี้/AOV/แจ้งเตือนสต็อกต่ำ, กราฟแนวโน้มยอดขายรายวัน, กราฟแยกตามตระกูลกลิ่น, สัดส่วน PromptPay vs บัตรเครดิต และอันดับสินค้าขายดี

## 2. ฐานข้อมูลและไฟล์ส่งออก
- **Firebase (เปิดใช้งานแล้วใน AI Studio)**:
  - Provisioned Firestore & Google Auth (`firebase-applet-config.json`)
  - Deployed `firestore.rules` (ผ่าน ESLint Security Rules และ `firestore.rules.test.ts`, บัญชี Admin เริ่มต้น: `kachainsornkla@gmail.com`)
- **Supabase (PostgreSQL)**:
  - `supabase/migrations/001_initial_schema.sql` — ตาราง, Triggers ตัด/เติมสต็อกอัตโนมัติ, Triggers แจ้งเตือน LINE, Analytics Views, Realtime และ RLS
  - `supabase/seed.sql` — ข้อมูลน้ำหอมเริ่มต้น 6 รายการ
  - `supabase/config.toml` — ค่าตั้งต้น Supabase CLI
- **ชุดไฟล์สำหรับ GitHub**:
  - `santal-silk-github-supabase.zip` — รวมซอร์สโค้ด รูปภาพ `README.md` และโฟลเดอร์ `supabase/` พร้อมซ่อนคีย์ลับเรียบร้อย

## 3. ขั้นตอนถัดไปเมื่อกลับมาทำต่อ
1. ดาวน์โหลด `santal-silk-github-supabase.zip` เพื่ออัปโหลดขึ้น GitHub
2. รัน `supabase/migrations/001_initial_schema.sql` และ `supabase/seed.sql` ใน Supabase SQL Editor (หากต้องการย้ายไปใช้ Supabase เป็นฐานข้อมูลหลัก)
3. เชื่อมต่อ `LINE_CHANNEL_ACCESS_TOKEN` ผ่าน Backend / Supabase Edge Function สำหรับส่งข้อความเข้าแอป LINE จริง
4. ปรับแก้รายการสินค้า ราคา หมายเลขพร้อมเพย์ร้านค้า หรือเปลี่ยนมาเชื่อมต่อ client โดยตรงกับ Supabase SDK (หากต้องการ)
