# FOUFIVVEL

เว็บร้านขายเสื้อผ้า สร้างด้วย Next.js (App Router) และใช้ Supabase เป็นทั้งฐานข้อมูล ระบบล็อกอิน และที่เก็บไฟล์

- ลูกค้า: ดูสินค้า ค้นหา ใส่ตะกร้า ชำระเงินด้วยการโอนแล้วแนบสลิป และติดตามสถานะออเดอร์กับเลขพัสดุ
- แอดมิน: เพิ่ม/แก้ไขสินค้า ยืนยันหรือยกเลิกออเดอร์ และใส่เลขพัสดุ

## เทคโนโลยี

| ส่วน | ที่ใช้ |
|---|---|
| Framework | Next.js 16, React 19, TypeScript |
| สไตล์ | Tailwind CSS 4, ไอคอนจาก lucide-react |
| Backend | Supabase (Auth, Postgres, Storage, Realtime) |
| ทดสอบ | Playwright (E2E) |

## เริ่มต้นใช้งาน

ต้องมี Node.js 20 ขึ้นไป และโปรเจกต์ Supabase

```bash
npm install
```

สร้างไฟล์ `.env.local` ที่ root ของโปรเจกต์

```env
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon key>
```

แล้วรัน

```bash
npm run dev
```

เปิด http://localhost:3000

### สิ่งที่ต้องมีใน Supabase

| ประเภท | ชื่อ | ใช้ทำอะไร |
|---|---|---|
| ตาราง | `products` | ข้อมูลสินค้า (`is_sold` บอกว่าขายไปแล้วหรือยัง) |
| ตาราง | `orders` | ออเดอร์ สถานะ และเลขพัสดุ |
| ตาราง | `slips` | สลิปการโอนเงิน |
| Storage bucket | `product-images` | รูปสินค้า |
| Storage bucket | `slips` | ไฟล์สลิปที่ลูกค้าอัปโหลด |

ถ้าจะให้ลูกค้าได้รับแจ้งเตือนสถานะออเดอร์แบบ realtime ต้องเปิด Realtime ให้ตาราง `orders` ด้วย

### บัญชีแอดมิน

หน้า `/admin/*` จะเปิดได้เฉพาะผู้ใช้ที่มี `user_metadata.role = "admin"` ส่วนบัญชีที่สมัครผ่านหน้า `/register` จะได้ role เป็น `user` ถ้าต้องการให้บัญชีไหนเป็นแอดมิน ให้ไปแก้ metadata ของบัญชีนั้นใน Supabase Dashboard ที่ Authentication → Users

## โครงสร้างหน้า

| เส้นทาง | หน้า |
|---|---|
| `/` | หน้าแรก |
| `/shop`, `/categories` | รายการสินค้า แยกตามหมวด |
| `/product/[id]` | รายละเอียดสินค้า |
| `/cart` → `/checkout` | ตะกร้า และชำระเงินพร้อมแนบสลิป |
| `/orders` | ออเดอร์ของฉัน สถานะ และเลขพัสดุ |
| `/login`, `/register`, `/profile` | บัญชีผู้ใช้ |
| `/about`, `/contact` | ข้อมูลร้าน |
| `/admin/add` | เพิ่มสินค้า |
| `/admin/add/edit/[id]` | แก้ไขสินค้า |
| `/admin/add/dashboard` | แดชบอร์ดแอดมิน |
| `/admin/add/orders` | จัดการออเดอร์ |

Supabase client ที่ทั้งแอปใช้ร่วมกันอยู่ที่ `app/lib/supabase.ts` ส่วนตะกร้าจัดการใน `app/context/CartContext.tsx`

## คำสั่ง

| คำสั่ง | ทำอะไร |
|---|---|
| `npm run dev` | รันโหมดพัฒนา |
| `npm run build` | build สำหรับ production |
| `npm start` | รันเวอร์ชันที่ build แล้ว |
| `npm run lint` | ตรวจโค้ดด้วย ESLint |
| `npm run test:e2e` | รันเทสต์ E2E |
| `npm run test:e2e:report` | เปิดรายงานผลเทสต์ล่าสุด |

## ทดสอบ E2E (Playwright)

เทสต์อยู่ในโฟลเดอร์ `e2e/` และ**ยิงไปที่ Supabase จริง**ตามที่ตั้งไว้ใน `.env.local` ถ้าตอนรันยังไม่มีเซิร์ฟเวอร์เปิดอยู่ Playwright จะสั่ง `npm run dev` ให้เอง

ครั้งแรกให้ติดตั้งเบราว์เซอร์ก่อน

```bash
npx playwright install chromium
```

จากนั้นคัดลอก `.env.e2e.example` ไปเป็น `.env.e2e` แล้วใส่บัญชีสำหรับทดสอบ ถ้าไม่ได้ตั้งตัวแปรไหน เทสต์ที่ต้องใช้ค่านั้นจะถูกข้ามไป ไม่ได้ fail

| ตัวแปร | ความหมาย |
|---|---|
| `E2E_USER_EMAIL`, `E2E_USER_PASSWORD` | บัญชีลูกค้าทั่วไป |
| `E2E_ADMIN_EMAIL`, `E2E_ADMIN_PASSWORD` | บัญชีที่มี role เป็น admin |
| `E2E_ALLOW_WRITES` | ตั้งเป็น `1` เพื่อเปิดเทสต์ที่เขียนข้อมูลจริง เช่นสมัครบัญชี สร้างออเดอร์ เพิ่มสินค้า และยืนยันหรือยกเลิกออเดอร์ |
| `E2E_PORT` | พอร์ตที่ใช้รันเว็บตอนเทสต์ (ค่าเริ่มต้น 3000) |

| ไฟล์ | ครอบคลุม |
|---|---|
| `auth.spec.ts` | สมัคร ล็อกอิน ออกจากระบบ |
| `shop-cart.spec.ts` | หน้าร้าน ค้นหา ตะกร้า |
| `checkout-orders.spec.ts` | ชำระเงิน และหน้าออเดอร์ |
| `admin.spec.ts` | สิทธิ์เข้าหน้าแอดมิน และการจัดการสินค้า |
| `order-lifecycle.spec.ts` | วงจรออเดอร์ตั้งแต่ลูกค้าสั่ง แอดมินยืนยันหรือยกเลิก ใส่เลขพัสดุ ไปจนถึงแจ้งเตือน realtime |

ข้อควรระวัง

- เมื่อตั้ง `E2E_ALLOW_WRITES=1` เทสต์จะสร้างข้อมูลจริงลงในฐานข้อมูล ถ้าทำได้ควรแยกโปรเจกต์ Supabase ไว้สำหรับทดสอบโดยเฉพาะ
- เทสต์ตั้งให้รันทีละตัว (`workers: 1`) เพราะใช้ฐานข้อมูลเดียวกัน ถ้ารันพร้อมกันข้อมูลจะชนกัน
- ถ้าใช้บัญชีแอดมินเดียวกันทั้งตอนทดสอบและตอนเปิดเว็บใช้งานเอง ห้ามเปลี่ยน `signOut({ scope: 'local' })` ในเทสต์กลับไปเป็น `signOut()` เฉยๆ เพราะแบบนั้นจะเป็นการออกจากระบบทุกเครื่อง แล้วเบราว์เซอร์ของคุณจะขึ้น error `Invalid Refresh Token: Refresh Token Not Found`
