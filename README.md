# SANTAL & SILK — Haute Parfumerie & E-Commerce Platform

ระบบร้านค้าน้ำหอมออนไลน์ครบวงจร พัฒนาด้วย React, TypeScript, Tailwind CSS v4 และรองรับการเชื่อมต่อฐานข้อมูล **Supabase (PostgreSQL)** และ **Firebase Firestore**

## ฟีเจอร์หลัก
- **หน้าร้านค้าน้ำหอมระดับพรีเมียม**: แสดงโครงสร้างพีระมิดกลิ่น (Top / Heart / Base Notes), กรองตามตระกูลกลิ่น และค้นหาตามโน้ตกลิ่น
- **แนะนำสินค้าตามพฤติกรรมผู้ใช้**: วิเคราะห์คะแนนความชอบตระกูลกลิ่นและโน้ตกลิ่นจากการเข้าชม กรอง ใส่ตะกร้า และสั่งซื้อแบบเรียลไทม์
- **การชำระเงินผ่านพร้อมเพย์และบัตรเครดิต**: สร้าง PromptPay EMVCo QR Code ตามมาตรฐาน ธปท. พร้อมตรวจสอบความถูกต้องบัตรเครดิตด้วย Luhn Algorithm
- **ระบบจัดการสต็อกสินค้าอัตโนมัติ**: ตัดสต็อกทันทีเมื่อชำระเงิน และสั่งเติมสต็อกอัตโนมัติเมื่อคงเหลือต่ำกว่าจุดสั่งซื้อขั้นต่ำ (พร้อม Audit Log)
- **ระบบแจ้งเตือนสถานะคำสั่งซื้อผ่าน LINE**: แจ้งเตือนทุกสถานะ (`ชำระเงินแล้ว` → `กำลังจัดเตรียมสินค้า` → `จัดส่งแล้ว` → `ส่งมอบสำเร็จ`)
- **ระบบวิเคราะห์ยอดขายแบบเรียลไทม์**: กราฟยอดขายรายวัน, ยอดขายแยกตามตระกูลกลิ่น, สัดส่วน PromptPay vs บัตรเครดิต และอันดับสินค้าขายดี

---

## 1. การนำขึ้น GitHub

```bash
unzip santal-silk-github-supabase.zip -d santal-silk
cd santal-silk
git init
git add .
git commit -m "Initial commit: SANTAL & SILK perfume store + Supabase schema"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

---

## 2. การตั้งค่าฐานข้อมูลบน Supabase

1. สร้างโปรเจกต์ใหม่ที่ [Supabase Dashboard](https://supabase.com/dashboard)
2. เปิด **SQL Editor** แล้วรันไฟล์ตามลำดับ:
   - `supabase/migrations/001_initial_schema.sql` — สร้างตารางทั้งหมด (`products`, `orders`, `order_items`, `line_notifications`, `stock_logs`, `user_behavior_profiles`, `store_admins`), Trigger ตัด/เติมสต็อกอัตโนมัติ, Trigger สร้างแจ้งเตือน LINE, Views วิเคราะห์ยอดขาย, Supabase Realtime และ Row Level Security (RLS)
   - `supabase/seed.sql` — เพิ่มข้อมูลน้ำหอมเริ่มต้น 6 รายการ
3. เพิ่มสิทธิ์ผู้ดูแลระบบ (Admin) ด้วยคำสั่ง SQL หลังลงทะเบียนผู้ใช้ใน Supabase Auth:
   ```sql
   insert into public.store_admins (user_id, email)
   values ('<AUTH_USER_UUID>', 'your-admin@example.com');
   ```
4. คัดลอก `.env.example` เป็น `.env` และกรอกค่า `VITE_SUPABASE_URL` และ `VITE_SUPABASE_ANON_KEY` (และ `LINE_CHANNEL_ACCESS_TOKEN` บนฝั่ง Edge Function / Backend หากต้องการยิง LINE Messaging API จริง)

---

## 3. การรันโปรเจกต์ในเครื่อง

```bash
npm install
npm run dev
```

สำหรับการตรวจสอบ TypeScript และทดสอบ Unit Tests:
```bash
npm run lint
npx tsx --test src/utils/commerce.test.ts
npm run build
```
