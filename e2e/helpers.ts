import { expect, type Page } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'

export const USER = { email: process.env.E2E_USER_EMAIL || '', password: process.env.E2E_USER_PASSWORD || '' }
export const ADMIN = { email: process.env.E2E_ADMIN_EMAIL || '', password: process.env.E2E_ADMIN_PASSWORD || '' }
export const HAS_USER = !!(USER.email && USER.password)
export const HAS_ADMIN = !!(ADMIN.email && ADMIN.password)
export const ALLOW_WRITES = process.env.E2E_ALLOW_WRITES === '1'

/** รอ alert/confirm ที่เกิดจาก action แล้วคืนข้อความ (กด OK ให้อัตโนมัติ เว้นแต่ accept=false) */
export async function expectDialog(page: Page, action: () => Promise<unknown>, accept = true): Promise<string> {
  const dialogPromise = page.waitForEvent('dialog')
  // ห้าม await action ก่อน: คลิกจะค้างจนกว่า dialog จะถูกปิด
  const actionPromise = action()
  const dialog = await dialogPromise
  const msg = dialog.message()
  if (accept) await dialog.accept()
  else await dialog.dismiss()
  await actionPromise
  return msg
}

/** ปิด alert ทุกตัวที่เด้งโดยไม่ได้ตั้งใจ */
export function autoAcceptDialogs(page: Page) {
  page.on('dialog', (d) => d.accept().catch(() => {}))
}

export async function login(page: Page, creds: { email: string; password: string }) {
  await page.goto('/login')
  await page.locator('input[type="email"]').fill(creds.email)
  await page.locator('input[placeholder="••••••••"]').fill(creds.password)
  await page.getByRole('button', { name: /LOG IN TO VAULT/i }).click()
  await page.waitForURL((url) => url.pathname === '/', { timeout: 20_000 })
  // รอให้ Navbar รับรู้สถานะล็อกอิน (ลิงก์ไอคอนผู้ใช้ชี้ไป /profile)
  await expect(page.locator('a[href="/profile"]')).toBeVisible()
}

/** ลิงก์ไปหน้าสินค้าบน /shop แยกตามสถานะสต็อก */
export function productCards(page: Page, stock: 'In Stock' | 'Out of Stock') {
  return page.locator('a[href^="/product/"]').filter({ hasText: stock })
}

export async function firstProductHref(page: Page, stock: 'In Stock' | 'Out of Stock'): Promise<string | null> {
  await page.goto('/shop')
  await page.locator('a[href^="/product/"]').first().waitFor({ timeout: 20_000 }).catch(() => {})
  const card = productCards(page, stock).first()
  if ((await card.count()) === 0) return null
  return card.getAttribute('href')
}

export async function cartBadge(page: Page) {
  return page.locator('a[href="/cart"] span')
}

export async function clearCartStorage(page: Page) {
  await page.evaluate(() => localStorage.removeItem('ayyooya-cart'))
}

/** Supabase client (anon key) สำหรับอ่านข้อมูลที่คาดหวังเท่านั้น */
export function db() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  })
}

/** ค้นหาผ่านช่องค้นหาใน Navbar (ช่องจะกว้างขึ้นเมื่อ hover) */
export async function navbarSearch(page: Page, text: string) {
  const input = page.locator('input[placeholder="SEARCH..."]')
  await input.locator('xpath=..').hover()
  await input.fill(text)
  await input.press('Enter')
}

/** ใส่สินค้าลงตะกร้าผ่านหน้าสินค้า (ต้องล็อกอินแล้ว) */
export async function addProductToCart(page: Page, href: string) {
  await page.goto(href)
  await page.getByRole('button', { name: /ADD TO CART/i }).click()
  await expect(page.getByRole('button', { name: /ALREADY IN CART/i })).toBeVisible()
}

export const SLIP = 'e2e/fixtures/slip.jpg'
export const PRODUCT_IMG = 'e2e/fixtures/product.png'
