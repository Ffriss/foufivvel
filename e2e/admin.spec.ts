import { test, expect, type Page } from '@playwright/test'
import { ADMIN, ALLOW_WRITES, HAS_ADMIN, HAS_USER, PRODUCT_IMG, USER, db, expectDialog, login } from './helpers'

/** รอให้หน้าเช็คสิทธิ์เสร็จ แล้วคืน path ปัจจุบัน */
async function settledPath(page: Page, path: string) {
  await page.goto(path)
  await page.waitForTimeout(4000)
  return new URL(page.url()).pathname
}

async function firstProductId() {
  const { data } = await db().from('products').select('id').limit(1)
  return data?.[0]?.id ?? 1
}

test.describe('ADMIN — สิทธิ์การเข้าถึง', () => {
  test('TC-ADM-01 ไม่ล็อกอิน/User เข้า Dashboard', async ({ page }) => {
    expect(await settledPath(page, '/admin/add/dashboard')).toBe('/')
    if (HAS_USER) {
      await login(page, USER)
      expect(await settledPath(page, '/admin/add/dashboard')).toBe('/')
    }
  })

  test('TC-ADM-02 ไม่ใช่ admin เข้าหน้าเพิ่ม/แก้สินค้า', async ({ page }) => {
    if (HAS_USER) await login(page, USER)
    const id = await firstProductId()
    for (const path of ['/admin/add', `/admin/add/edit/${id}`]) {
      expect(await settledPath(page, path), `${path} ต้องถูก redirect ออก`).not.toBe(path)
    }
  })

  test('TC-ADM-03 ไม่ใช่ admin เข้าหน้าจัดการออเดอร์', async ({ page }) => {
    if (HAS_USER) await login(page, USER)
    const path = '/admin/add/orders'
    expect(await settledPath(page, path), `${path} ต้องถูก redirect ออก`).not.toBe(path)
  })
})

test.describe('ADMIN — จัดการสินค้า', () => {
  test.skip(!HAS_ADMIN, 'ต้องตั้ง E2E_ADMIN_EMAIL/PASSWORD')
  test.beforeEach(async ({ page }) => login(page, ADMIN))

  test('TC-ADM-04 Dashboard แสดงข้อมูล', async ({ page }) => {
    await page.goto('/admin/add/dashboard')
    await expect(page.getByRole('heading', { name: 'Inventory' })).toBeVisible()
    await expect(page.getByText('Items in Vault')).toBeVisible()
    await expect(page.getByText('Total Orders')).toBeVisible()
    await expect(page.getByText('Items In Stock')).toBeVisible()
  })

  test('TC-ADM-06 เพิ่มสินค้าไม่มีรูป', async ({ page }) => {
    await page.goto('/admin/add')
    await page.getByPlaceholder('Enter product title...').fill('E2E No Image')
    await page.getByPlaceholder('0').fill('100')
    const msg = await expectDialog(page, () => page.locator('form:has(textarea) button[type="submit"]').click())
    expect(msg).toBe('กรุณาเพิ่มรูปภาพอย่างน้อย 1 รูป')
  })

  test.describe('เขียนข้อมูลจริง', () => {
    test.skip(!ALLOW_WRITES, 'ต้องตั้ง E2E_ALLOW_WRITES=1')
    const name = `E2E Test Tee ${Date.now()}`

    test('TC-ADM-05/07/09/10/11 เพิ่ม → แก้ไข → ลบสินค้า', async ({ page }) => {
      // TC-ADM-07 อัปหลายรูปแล้วลบ 1 รูป
      await page.goto('/admin/add')
      await page.locator('input[type="file"]').setInputFiles([PRODUCT_IMG, PRODUCT_IMG])
      await expect(page.getByText('THUMBNAIL')).toBeVisible({ timeout: 30_000 })
      const thumbs = page.locator('form img')
      await expect(thumbs).toHaveCount(2)
      await page.locator('form button[type="button"]:has(svg.lucide-x)').first().click()
      await expect(thumbs).toHaveCount(1)

      // TC-ADM-05 เพิ่มสินค้า
      await page.getByPlaceholder('Enter product title...').fill(name)
      await page.getByPlaceholder('0').fill('590')
      await page.getByRole('button', { name: 'L', exact: true }).click()
      await page.getByPlaceholder('Tell the story of this piece...').fill('created by e2e test')
      const added = await expectDialog(page, () => page.locator('form:has(textarea) button[type="submit"]').click())
      expect(added).toBe('ลงขายสินค้าสำเร็จ!')
      await expect(page).toHaveURL(/\/admin\/add\/dashboard$/)
      const row = page.locator('tr', { hasText: name })
      await expect(row).toBeVisible()

      // TC-ADM-09 แก้ไข
      await row.locator('button').first().click()
      await expect(page).toHaveURL(/\/admin\/add\/edit\//)
      await expect(page.locator('input[type="number"]')).toHaveValue('590')
      await page.locator('input[type="number"]').fill('690')
      await page.getByRole('button', { name: /hoodie/i }).click()
      const updated = await expectDialog(page, () => page.getByRole('button', { name: /Save All Changes/i }).click())
      expect(updated).toBe('อัปเดตข้อมูลสินค้าเรียบร้อย!')
      await page.goto('/shop?category=hoodie')
      await expect(page.locator('a[href^="/product/"]', { hasText: name })).toContainText('690')

      // TC-ADM-10 ลบ → ยกเลิก
      await page.goto('/admin/add/dashboard')
      const del = () => page.locator('tr', { hasText: name }).locator('button').nth(1).click()
      expect(await expectDialog(page, del, false)).toBe('Confirm deletion?')
      await expect(page.locator('tr', { hasText: name })).toBeVisible()

      // TC-ADM-11 ลบ → ยืนยัน
      await expectDialog(page, del, true)
      await expect(page.locator('tr', { hasText: name })).toHaveCount(0)
    })

    test('TC-ADM-08 ราคาไม่ถูกต้อง', async ({ page }) => {
      const badName = `E2E Negative ${Date.now()}`
      await page.goto('/admin/add')
      await page.locator('input[type="file"]').setInputFiles(PRODUCT_IMG)
      await expect(page.getByText('THUMBNAIL')).toBeVisible({ timeout: 30_000 })
      await page.getByPlaceholder('Enter product title...').fill(badName)
      await page.getByPlaceholder('0').fill('-100')
      const msg = await expectDialog(page, () => page.locator('form:has(textarea) button[type="submit"]').click())
      expect(msg).toBe('กรุณาใส่ราคาที่มากกว่า 0')
      await page.waitForTimeout(2000)
      const { data } = await db().from('products').select('id').eq('name', badName)
      // เก็บกวาดถ้าบันทึกได้จริง
      if (data?.length) {
        await page.goto('/admin/add/dashboard')
        await page.locator('tr', { hasText: badName }).locator('button').nth(1).click()
        await page.waitForTimeout(2000)
      }
      expect(data?.length ?? 0, 'ราคาติดลบไม่ควรบันทึกได้').toBe(0)
    })
  })
})

// TC-ADM-12 ถึง 15 อยู่ใน order-lifecycle.spec.ts
