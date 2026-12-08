import { test, expect, type Page } from '@playwright/test'
import { ALLOW_WRITES, HAS_USER, SLIP, USER, addProductToCart, expectDialog, firstProductHref, login } from './helpers'

async function loggedInCheckout(page: Page) {
  await login(page, USER)
  const href = await firstProductHref(page, 'In Stock')
  test.skip(!href, 'ไม่มีสินค้าพร้อมขาย')
  await addProductToCart(page, href!)
  await page.goto('/checkout')
  await expect(page.getByRole('heading', { name: 'Shipping' })).toBeVisible()
}

const finalize = (page: Page) => page.getByRole('button', { name: /Finalize Order/i })
const slipInput = (page: Page) => page.locator('input[type="file"]')

async function fillShipping(page: Page, { phone = '0812345678' } = {}) {
  await page.getByPlaceholder('FULL NAME').fill('ทดสอบ ระบบ')
  await page.getByPlaceholder('PHONE NUMBER').fill(phone)
  await page.getByPlaceholder('SHIPPING ADDRESS...').fill('123 กรุงเทพฯ (E2E TEST)')
}

test.describe('CHECKOUT & ORDERS', () => {
  test('TC-ORD-01 Checkout ตะกร้าว่าง', async ({ page }) => {
    await page.goto('/checkout')
    await expect(page.getByText('No items in cart.')).toBeVisible()
  })

  test.describe('ล็อกอินแล้ว', () => {
    test.skip(!HAS_USER, 'ต้องตั้ง E2E_USER_EMAIL/PASSWORD')

    test('TC-ORD-02 ยอดชำระและ QR', async ({ page }) => {
      await loggedInCheckout(page)
      const cart = await page.evaluate(() => JSON.parse(localStorage.getItem('ayyooya-cart') || '[]'))
      const total = cart.reduce((s: number, i: { price: number }) => s + (i.price || 0), 0)
      await expect(page.getByAltText('QR')).toBeVisible()
      const loaded = await page.getByAltText('QR').evaluate((img: HTMLImageElement) => img.naturalWidth > 0)
      expect(loaded, 'รูป QR ต้องโหลดได้').toBe(true)
      await expect(page.getByRole('heading', { level: 2 })).toHaveText(`฿${total.toLocaleString()}`)
    })

    test('TC-ORD-03 ปุ่มสั่งซื้อตอนไม่แนบสลิป', async ({ page }) => {
      await loggedInCheckout(page)
      await fillShipping(page)
      await expect(finalize(page)).toBeDisabled()
    })

    test('TC-ORD-04 แนบสลิปและ preview', async ({ page }) => {
      await loggedInCheckout(page)
      await slipInput(page).setInputFiles(SLIP)
      await expect(page.getByAltText('Slip Preview')).toBeVisible()
      await expect(finalize(page)).toBeEnabled()
    })

    test('TC-ORD-05 ลบสลิปที่แนบ', async ({ page }) => {
      await loggedInCheckout(page)
      await slipInput(page).setInputFiles(SLIP)
      await page.locator('label button').click()
      await expect(page.getByAltText('Slip Preview')).toHaveCount(0)
      await expect(page.getByText('Attach Transaction Slip')).toBeVisible()
      await expect(finalize(page)).toBeDisabled()
    })

    test('TC-ORD-06 กรอกที่อยู่ไม่ครบ', async ({ page }) => {
      await loggedInCheckout(page)
      await slipInput(page).setInputFiles(SLIP)
      await fillShipping(page, { phone: '' })
      await finalize(page).click()
      const valid = await page.getByPlaceholder('PHONE NUMBER').evaluate((el: HTMLInputElement) => el.validity.valid)
      expect(valid).toBe(false)
      await expect(page).toHaveURL(/\/checkout$/)
    })

    test('TC-ORD-07 สั่งซื้อสำเร็จ + TC-ORD-08 ออเดอร์ปรากฏในประวัติ', async ({ page }) => {
      test.skip(!ALLOW_WRITES, 'ต้องตั้ง E2E_ALLOW_WRITES=1 (สร้างออเดอร์จริง)')
      await loggedInCheckout(page)
      await slipInput(page).setInputFiles(SLIP)
      await fillShipping(page)
      const msg = await expectDialog(page, () => finalize(page).click())
      expect(msg).toBe('สั่งซื้อสำเร็จ!')
      await expect(page).toHaveURL(/\/orders$/, { timeout: 20_000 })
      const cart = await page.evaluate(() => JSON.parse(localStorage.getItem('ayyooya-cart') || '[]'))
      expect(cart).toEqual([])
      await expect(page.getByText(/pending/i).first()).toBeVisible()
    })

    test('TC-ORD-10 ประวัติสั่งซื้อของตัวเอง', async ({ page }) => {
      await login(page, USER)
      await page.goto('/orders')
      await expect(page.getByText('Retrieving Vault...')).toHaveCount(0, { timeout: 20_000 })
      await expect(page.getByText(/error/i)).toHaveCount(0)
    })

    test('TC-ORD-13 คัดลอกเลขพัสดุ', async ({ page, context }) => {
      await context.grantPermissions(['clipboard-read', 'clipboard-write'])
      await login(page, USER)
      await page.goto('/orders')
      await expect(page.getByText('Retrieving Vault...')).toHaveCount(0, { timeout: 20_000 })
      const copyBtn = page.locator('button:has(svg.lucide-copy)').first()
      test.skip((await copyBtn.count()) === 0, 'ไม่มีออเดอร์ที่มีเลขพัสดุ')
      const msg = await expectDialog(page, () => copyBtn.click())
      expect(msg).toMatch(/^Copied Tracking ID: /)
      const clip = await page.evaluate(() => navigator.clipboard.readText())
      expect(msg).toContain(clip)
    })
  })

  test('TC-ORD-09 สั่งซื้อหลัง session หมด', async ({ page }) => {
    await page.goto('/')
    await page.evaluate(() =>
      localStorage.setItem('ayyooya-cart', JSON.stringify([{ id: 'x', name: 'Ghost Item', price: 100, size: 'M', image_url: [] }])),
    )
    await page.goto('/checkout')
    // CartContext ล้างตะกร้าเมื่อไม่มี session: ต้องสั่งซื้อไม่ได้ ไม่ว่าทางใด
    const shipping = page.getByRole('heading', { name: 'Shipping' })
    const empty = page.getByText('No items in cart.')
    await expect(shipping.or(empty)).toBeVisible()
    if (await shipping.isVisible()) {
      await slipInput(page).setInputFiles(SLIP)
      await fillShipping(page)
      const msg = await expectDialog(page, () => finalize(page).click())
      expect(msg).toBe('เกิดข้อผิดพลาด: กรุณาล็อกอินก่อนดำเนินการ')
    } else {
      test.info().annotations.push({ type: 'actual', description: 'ตะกร้าถูกล้าง แสดง No items in cart.' })
    }
  })

  test('TC-ORD-16 เข้า /orders โดยไม่ล็อกอิน', async ({ page }) => {
    await page.goto('/orders')
    await expect(page.getByText('Retrieving Vault...')).toHaveCount(0, { timeout: 20_000 })
    await expect(page.locator('button:has(svg.lucide-eye)')).toHaveCount(0)
  })
})
