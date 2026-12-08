import { test, expect, type Browser, type Page } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import {
  ADMIN,
  ALLOW_WRITES,
  HAS_ADMIN,
  HAS_USER,
  SLIP,
  USER,
  addProductToCart,
  db,
  expectDialog,
  firstProductHref,
  login,
} from './helpers'

/**
 * วงจรออเดอร์แบบเต็ม: user สั่ง → admin ยกเลิก/ยืนยัน → ใส่เลขพัสดุ → user เห็นและคัดลอก
 * ใช้ 2 เบราว์เซอร์ (user + admin) และเขียนข้อมูลจริง ต้องตั้ง E2E_ALLOW_WRITES=1
 * จบแล้วคืนสถานะสินค้าที่ถูกตัดสต็อกกลับเป็น In Stock
 */
test.describe.configure({ mode: 'serial' })
test.skip(!ALLOW_WRITES || !HAS_USER || !HAS_ADMIN, 'ต้องมีบัญชี user + admin และ E2E_ALLOW_WRITES=1')

const TAG = `${Date.now()}`
const CANCEL_NAME = `E2E CANCEL ${TAG}`
const CONFIRM_NAME = `E2E CONFIRM ${TAG}`
const TRACKING = 'TH1234567890'

let browser: Browser
let user: Page
let admin: Page
let productHref = ''
let productId = ''

async function placeOrder(page: Page, customerName: string) {
  await addProductToCart(page, productHref)
  await page.goto('/checkout')
  await page.locator('input[type="file"]').setInputFiles(SLIP)
  await page.getByPlaceholder('FULL NAME').fill(customerName)
  await page.getByPlaceholder('PHONE NUMBER').fill('0812345678')
  await page.getByPlaceholder('SHIPPING ADDRESS...').fill(`123 กรุงเทพฯ (E2E TEST ${TAG})`)
  const msg = await expectDialog(page, () => page.getByRole('button', { name: /Finalize Order/i }).click())
  expect(msg).toBe('สั่งซื้อสำเร็จ!')
  await expect(page).toHaveURL(/\/orders$/, { timeout: 20_000 })
}

async function orderByName(name: string) {
  const { data } = await db().from('orders').select('*').eq('customer_name', name).single()
  return data
}

/** การ์ดออเดอร์ในหน้า admin ที่มีชื่อลูกค้าตรงกัน */
const adminCard = (name: string) =>
  admin.locator('h2', { hasText: name }).locator('xpath=ancestor::div[contains(@class,"rounded-[40px]")][1]')

/** การ์ดออเดอร์ในหน้า /orders ของ user ตามเลขอ้างอิง */
const userCard = (id: number) =>
  user.locator('div.rounded-\\[48px\\]', { hasText: `#${String(id).padStart(5, '0')}` })

const trackingDot = (page: Page) => page.locator('a[href="/orders"] span.animate-ping')

test.beforeAll(async ({ browser: b }) => {
  browser = b
  user = await (await browser.newContext()).newPage()
  const adminCtx = await browser.newContext()
  admin = await adminCtx.newPage()
  await user.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await login(user, USER)
  await login(admin, ADMIN)
  productHref = (await firstProductHref(user, 'In Stock')) || ''
  productId = productHref.split('/').pop() || ''
})

test.afterAll(async () => {
  // คืนสต็อกสินค้าที่ TC-ADM-12 ตัดไป (ใช้สิทธิ์ admin เหมือนที่หน้าเว็บทำ)
  if (productId) {
    const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: false },
    })
    await c.auth.signInWithPassword(ADMIN)
    await c.from('products').update({ is_sold: false }).eq('id', productId)
    // scope 'local' เท่านั้น: ค่าเริ่มต้น (global) จะเพิกถอน refresh token ของ admin ทุกเครื่อง
    // ทำให้เบราว์เซอร์ที่ล็อกอิน admin ค้างไว้เจอ "Invalid Refresh Token: Refresh Token Not Found"
    await c.auth.signOut({ scope: 'local' })
  }
  await user?.context().close()
  await admin?.context().close()
})

test('TC-ADM-13 ยกเลิกออเดอร์', async () => {
  test.skip(!productHref, 'ไม่มีสินค้าพร้อมขาย')
  await placeOrder(user, CANCEL_NAME)
  await admin.goto('/admin/add/orders')
  const card = adminCard(CANCEL_NAME)
  await expect(card).toBeVisible({ timeout: 20_000 })
  const msg = await expectDialog(admin, () => card.getByRole('button', { name: 'Cancel', exact: true }).click())
  expect(msg).toBe('ยกเลิกออเดอร์นี้?')
  await expect(card.getByText('CANCELED', { exact: true })).toBeVisible()
  expect((await orderByName(CANCEL_NAME))?.status).toBe('canceled')
  const { data: p } = await db().from('products').select('is_sold').eq('id', productId).single()
  expect(p?.is_sold, 'สินค้าต้องยัง In Stock').toBe(false)
})

test('TC-ADM-12 ยืนยันออเดอร์', async () => {
  test.skip(!productHref, 'ไม่มีสินค้าพร้อมขาย')
  await placeOrder(user, CONFIRM_NAME)
  await admin.goto('/admin/add/orders')
  const card = adminCard(CONFIRM_NAME)
  await expect(card).toBeVisible({ timeout: 20_000 })
  const msgs: string[] = []
  admin.on('dialog', async (d) => {
    msgs.push(d.message())
    await d.accept()
  })
  await card.getByRole('button', { name: /Confirm/ }).click()
  await expect.poll(() => msgs.length).toBe(2)
  admin.removeAllListeners('dialog')
  expect(msgs).toEqual(['ยืนยันออเดอร์และตัดสต็อกสินค้า?', 'Confirmed: ออเดอร์ถูกยืนยันแล้ว'])
  await expect(card.getByText('COMPLETED', { exact: true })).toBeVisible()
  expect((await orderByName(CONFIRM_NAME))?.status).toBe('completed')
  await user.goto(productHref)
  await expect(user.getByRole('button', { name: 'SOLD OUT' })).toBeDisabled({ timeout: 20_000 })
})

test('TC-ORD-11 สถานะออเดอร์', async () => {
  const cancelled = await orderByName(CANCEL_NAME)
  const confirmed = await orderByName(CONFIRM_NAME)
  test.skip(!cancelled || !confirmed, 'ต้องผ่าน TC-ADM-12/13 ก่อน')
  await user.goto('/orders')
  await expect(userCard(confirmed.id)).toContainText('Confirmed', { timeout: 20_000 })
  await expect(userCard(confirmed.id).locator('svg.lucide-circle-check, svg.lucide-check-circle-2, svg.lucide-circle-check-big')).toHaveCount(1)
  await expect(userCard(cancelled.id)).toContainText('Canceled')
  await expect(userCard(cancelled.id).locator('svg.lucide-circle-x, svg.lucide-x-circle')).toHaveCount(1)
  const pending = user.locator('div.rounded-\\[48px\\]', { hasText: 'Pending Review' })
  if (await pending.count()) await expect(pending.first().locator('svg.lucide-clock')).toHaveCount(1)
})

test('TC-ORD-12 ดูรายละเอียดและสลิป', async () => {
  const o = await orderByName(CONFIRM_NAME)
  test.skip(!o, 'ต้องผ่าน TC-ADM-12 ก่อน')
  await user.goto('/orders')
  await userCard(o.id).getByRole('button', { name: /View Details/i }).click()
  const modal = user.locator('div.fixed.inset-0')
  await expect(modal).toBeVisible()
  await expect(modal.getByRole('heading', { name: CONFIRM_NAME })).toBeVisible()
  await expect(modal.getByText('0812345678')).toBeVisible()
  await expect(modal.getByText(`(E2E TEST ${TAG})`)).toBeVisible()
  const main = modal.locator('div.aspect-\\[3\\/4\\] img')
  await expect(main).toHaveAttribute('src', new RegExp(`/slips/${o.slip_url}$`))
  await expect.poll(() => main.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0), { message: 'รูปสลิปต้องโหลดได้', timeout: 15_000 }).toBe(true)
  await modal.locator('button:has(img)').first().click()
  await expect(main).not.toHaveAttribute('src', /\/slips\//)
  await modal.locator('button:has(svg.lucide-x)').first().click()
  await expect(modal).toHaveCount(0)
})

test('TC-ADM-14 ใส่เลขพัสดุว่าง', async () => {
  await admin.goto('/admin/add/orders')
  const card = adminCard(CONFIRM_NAME)
  await card.getByRole('button', { name: /Add Tracking ID/i }).click()
  await admin.getByPlaceholder('ENTER ID (e.g. TH12345)').fill('')
  const msg = await expectDialog(admin, () => admin.getByRole('button', { name: /Update Dispatch Info/i }).click())
  expect(msg).toBe('กรุณากรอกเลขพัสดุ')
})

test('TC-ADM-15 ใส่เลขพัสดุสำเร็จ + TC-ORD-14 แจ้งเตือน realtime', async () => {
  // user เปิดหน้าแรกค้างไว้ก่อน admin ใส่เลขพัสดุ
  await user.goto('/')
  await expect(user.locator('a[href="/orders"]')).toBeVisible()
  await expect(trackingDot(user)).toHaveCount(0)
  await user.waitForTimeout(3000) // ให้ realtime subscribe เสร็จ

  await admin.getByPlaceholder('ENTER ID (e.g. TH12345)').fill(TRACKING)
  const msg = await expectDialog(admin, () => admin.getByRole('button', { name: /Update Dispatch Info/i }).click())
  expect(msg).toBe('SUCCESS: บันทึกเลขพัสดุสำเร็จ')
  await expect(admin.getByPlaceholder('ENTER ID (e.g. TH12345)')).toHaveCount(0)
  expect((await orderByName(CONFIRM_NAME))?.tracking_number).toBe(TRACKING)

  // TC-ORD-14: จุดแจ้งเตือนต้องขึ้นโดยไม่รีเฟรช
  await expect(trackingDot(user), 'จุดแจ้งเตือนควรขึ้นแบบ realtime').toBeVisible({ timeout: 15_000 })
})

test('TC-ORD-13 คัดลอกเลขพัสดุ', async () => {
  const o = await orderByName(CONFIRM_NAME)
  await user.goto('/orders')
  const card = userCard(o.id)
  await expect(card).toContainText(TRACKING, { timeout: 20_000 })
  await expect(card).toContainText('Item Dispatched')
  const msg = await expectDialog(user, () => card.locator('button:has(svg.lucide-copy)').click())
  expect(msg).toBe(`Copied Tracking ID: ${TRACKING}`)
  expect(await user.evaluate(() => navigator.clipboard.readText())).toBe(TRACKING)
})

test('TC-ORD-15 ล้างจุดแจ้งเตือน', async () => {
  await user.goto('/')
  await expect(trackingDot(user), 'ก่อนกดเมนู Orders ต้องมีจุด').toBeVisible({ timeout: 15_000 })
  await user.locator('a[href="/orders"]').click()
  await expect(user).toHaveURL(/\/orders$/)
  await expect(trackingDot(user)).toHaveCount(0)
  await user.waitForTimeout(1500) // ให้บันทึก viewed_tracking_ids เสร็จ
  await user.reload()
  await user.goto('/')
  await user.waitForTimeout(3000)
  await expect(trackingDot(user)).toHaveCount(0)
})
