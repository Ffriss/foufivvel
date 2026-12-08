import { test, expect } from '@playwright/test'
import {
  HAS_USER,
  USER,
  addProductToCart,
  db,
  expectDialog,
  firstProductHref,
  login,
  navbarSearch,
  productCards,
} from './helpers'

const productLinks = (page: import('@playwright/test').Page) => page.locator('a[href^="/product/"]')

test.describe('SHOP & CART', () => {
  test('TC-SHOP-01 แสดงสินค้าหน้าแรก', async ({ page }) => {
    await page.goto('/')
    await expect(productLinks(page).first()).toBeVisible({ timeout: 20_000 })
    const first = productLinks(page).first()
    await expect(first.locator('img')).toBeVisible()
    await expect(first).toContainText('฿')
  })

  test('TC-SHOP-02 สินค้าหมดอยู่ท้ายสุด', async ({ page }) => {
    for (const path of ['/', '/shop']) {
      await page.goto(path)
      await productLinks(page).first().waitFor({ timeout: 20_000 })
      const labels = await productLinks(page).evaluateAll((els) =>
        els.map((e) => (e.textContent?.includes('Out of Stock') ? 'sold' : 'in')),
      )
      const firstSold = labels.indexOf('sold')
      if (firstSold >= 0) expect(labels.slice(firstSold)).not.toContain('in')
    }
  })

  test('TC-SHOP-03 กรองตามหมวด', async ({ page }) => {
    const { data } = await db().from('products').select('id, category')
    for (const [label, slug] of [['T-Shirts', 'tshirt'], ['Hoodies', 'hoodie'], ['Sweaters', 'sweater']]) {
      await page.goto('/categories')
      await page.locator(`a[href="/shop?category=${slug}"]`).first().click()
      await expect(page).toHaveURL(new RegExp(`/shop\\?category=${slug}$`))
      const expected = (data || []).filter((p) => p.category === slug).map((p) => `/product/${p.id}`).sort()
      if (expected.length) await productLinks(page).first().waitFor()
      else await page.waitForTimeout(2000)
      const shown = (await productLinks(page).evaluateAll((els) => els.map((e) => e.getAttribute('href')))).sort()
      expect(shown, `หมวด ${label}`).toEqual(expected)
    }
  })

  test('TC-SHOP-04 หมวดที่ไม่มีสินค้า', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto('/shop?category=no-such-category')
    await page.waitForTimeout(2500)
    await expect(productLinks(page)).toHaveCount(0)
    expect(errors).toEqual([])
  })

  test('TC-SHOP-05 ค้นหาเจอ', async ({ page }) => {
    const { data } = await db().from('products').select('id, name').limit(1)
    test.skip(!data?.length, 'ไม่มีสินค้าในระบบ')
    const p = data![0]
    const term = p.name.slice(0, Math.max(3, Math.ceil(p.name.length / 2))).toLowerCase()
    await page.goto('/')
    await navbarSearch(page, term)
    await expect(page).toHaveURL(/\/shop\?search=/)
    await expect(page.locator(`a[href="/product/${p.id}"]`)).toBeVisible()
    await expect(page.locator('input[placeholder="SEARCH..."]')).toHaveValue('')
  })

  test('TC-SHOP-06 ค้นหาไม่เจอ', async ({ page }) => {
    await page.goto('/')
    await navbarSearch(page, 'zzzzzz')
    await expect(page).toHaveURL(/search=zzzzzz/)
    await page.waitForTimeout(2500)
    await expect(productLinks(page)).toHaveCount(0)
  })

  test('TC-SHOP-07 ค้นหาช่องว่าง', async ({ page }) => {
    await page.goto('/about')
    await navbarSearch(page, '   ')
    await page.waitForTimeout(1000)
    await expect(page).toHaveURL(/\/about$/)
  })

  test('TC-SHOP-08 หน้ารายละเอียดสินค้า', async ({ page }) => {
    const href = await firstProductHref(page, 'In Stock')
    test.skip(!href, 'ไม่มีสินค้าพร้อมขาย')
    await page.goto(href!)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByText('Selected Size:')).toBeVisible()
    await expect(page.getByText('Product Manifest')).toBeVisible()
    const thumbs = page.locator('button:has(img)')
    if ((await thumbs.count()) > 1) {
      const src = await thumbs.nth(1).locator('img').getAttribute('src')
      await thumbs.nth(1).click()
      await expect(page.locator(`img[alt]`).first()).toHaveAttribute('src', src!)
    }
  })

  test('TC-SHOP-09 สินค้าไม่มีอยู่', async ({ page }) => {
    await page.goto('/product/999999999')
    await expect(page.getByText(/Error:/)).toBeVisible({ timeout: 20_000 })
  })

  test('TC-SHOP-10 เพิ่มลงตะกร้าตอนไม่ล็อกอิน', async ({ page }) => {
    const href = await firstProductHref(page, 'In Stock')
    test.skip(!href, 'ไม่มีสินค้าพร้อมขาย')
    await page.goto(href!)
    await page.waitForTimeout(1500) // รอเช็ค session
    const msg = await expectDialog(page, () => page.getByRole('button', { name: /ADD TO CART/i }).click())
    expect(msg).toBe('กรุณาล็อกอินก่อนเพิ่มสินค้าลงตะกร้า')
    await expect(page).toHaveURL(/\/login$/)
  })

  test('TC-SHOP-11 เพิ่มลงตะกร้าสำเร็จ', async ({ page }) => {
    test.skip(!HAS_USER, 'ต้องตั้ง E2E_USER_EMAIL/PASSWORD')
    await login(page, USER)
    const href = await firstProductHref(page, 'In Stock')
    test.skip(!href, 'ไม่มีสินค้าพร้อมขาย')
    await addProductToCart(page, href!)
    await expect(page.getByRole('button', { name: /ALREADY IN CART/i })).toBeDisabled()
    await expect(page.locator('a[href="/cart"] span')).toHaveText('1')
  })

  test('TC-SHOP-12 เพิ่มสินค้าซ้ำ', async ({ page }) => {
    test.skip(!HAS_USER, 'ต้องตั้ง E2E_USER_EMAIL/PASSWORD')
    await login(page, USER)
    const href = await firstProductHref(page, 'In Stock')
    test.skip(!href, 'ไม่มีสินค้าพร้อมขาย')
    await addProductToCart(page, href!)
    await page.goto(href!)
    await expect(page.getByRole('button', { name: /ALREADY IN CART/i })).toBeDisabled()
    await expect(page.locator('a[href="/cart"] span')).toHaveText('1')
  })

  test('TC-SHOP-13 สินค้าหมด', async ({ page }) => {
    const href = await firstProductHref(page, 'Out of Stock')
    test.skip(!href, 'ไม่มีสินค้าที่ขายแล้ว')
    await page.goto(href!)
    const btn = page.getByRole('button', { name: 'SOLD OUT' })
    await expect(btn).toBeDisabled()
  })

  test.describe('ตะกร้า (ล็อกอินแล้ว)', () => {
    test.skip(!HAS_USER, 'ต้องตั้ง E2E_USER_EMAIL/PASSWORD')

    async function cartWithTwo(page: import('@playwright/test').Page) {
      await login(page, USER)
      await page.goto('/shop')
      await productCards(page, 'In Stock').first().waitFor({ timeout: 20_000 })
      const hrefs = await productCards(page, 'In Stock').evaluateAll((els) => els.slice(0, 2).map((e) => e.getAttribute('href')!))
      test.skip(hrefs.length < 2, 'ต้องมีสินค้าพร้อมขายอย่างน้อย 2 ชิ้น')
      for (const h of hrefs) await addProductToCart(page, h)
      await page.goto('/cart')
      return hrefs
    }

    test('TC-SHOP-14 แสดงตะกร้าและยอดรวม', async ({ page }) => {
      await cartWithTwo(page)
      const cart = await page.evaluate(() => JSON.parse(localStorage.getItem('ayyooya-cart') || '[]'))
      const total = cart.reduce((s: number, i: { price: number }) => s + (i.price || 0), 0)
      await expect(page.getByRole('heading', { level: 3 })).toHaveCount(2)
      await expect(page.getByText('Free')).toBeVisible()
      await expect(page.getByText(`฿${total.toLocaleString()}`)).toHaveCount(2) // Subtotal + Total
    })

    test('TC-SHOP-15 ลบสินค้าออกจากตะกร้า', async ({ page }) => {
      await cartWithTwo(page)
      await page.locator('button:has(svg.lucide-trash2), button:has(svg.lucide-trash-2)').first().click()
      await expect(page.getByRole('heading', { level: 3 })).toHaveCount(1)
      await expect(page.locator('a[href="/cart"] span')).toHaveText('1')
    })

    test('TC-SHOP-16 ล้างตะกร้าทั้งหมด', async ({ page }) => {
      await cartWithTwo(page)
      await page.getByRole('button', { name: 'Clear All' }).click()
      await expect(page.getByText('Cart is empty')).toBeVisible()
      await expect(page.getByRole('link', { name: 'BACK TO SHOPPING' })).toBeVisible()
    })

    test('TC-SHOP-17 ตะกร้าคงอยู่หลังรีเฟรช', async ({ page }) => {
      await cartWithTwo(page)
      await page.reload()
      await expect(page.getByRole('heading', { level: 3 })).toHaveCount(2)
    })

    test('TC-SHOP-19 Checkout ตอนล็อกอิน', async ({ page }) => {
      await cartWithTwo(page)
      await page.getByRole('button', { name: /Proceed to Checkout/i }).click()
      await expect(page).toHaveURL(/\/checkout$/)
    })
  })

  test('TC-SHOP-18 Checkout ตอนไม่ล็อกอิน', async ({ page }) => {
    // จำลองตะกร้าที่ค้างอยู่ในเครื่องโดยไม่มี session
    await page.goto('/')
    await page.evaluate(() =>
      localStorage.setItem('ayyooya-cart', JSON.stringify([{ id: 'x', name: 'Ghost Item', price: 100, size: 'M', image_url: [] }])),
    )
    await page.goto('/cart')
    // CartContext ล้างตะกร้าทันทีเมื่อไม่มี session จึงไปไม่ถึงปุ่ม "Login to Checkout"
    // ตรวจว่าผู้ที่ไม่ได้ล็อกอินไปชำระเงินไม่ได้: ตะกร้าต้องว่าง หรือถ้าเห็นปุ่ม ต้องถูกพาไป /login
    const btn = page.getByRole('button', { name: /Login to Checkout/i })
    const empty = page.getByText('Cart is empty')
    await expect(btn.or(empty)).toBeVisible()
    if (await btn.isVisible()) {
      const msg = await expectDialog(page, () => btn.click())
      expect(msg).toBe('กรุณาล็อกอินก่อนดำเนินการชำระเงิน')
      await expect(page).toHaveURL(/\/login$/)
    } else {
      test.info().annotations.push({ type: 'actual', description: 'ตะกร้าถูกล้างอัตโนมัติเมื่อไม่ได้ล็อกอิน' })
    }
  })
})
