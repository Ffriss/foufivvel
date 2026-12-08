import { test, expect, type Page } from '@playwright/test'
import { ADMIN, ALLOW_WRITES, HAS_ADMIN, HAS_USER, USER, expectDialog, login } from './helpers'

const authForm = (page: Page) => page.locator('form:has(input[type="email"])')
const pwFields = (page: Page) => authForm(page).locator('input:not([type="email"])')

async function fillRegister(page: Page, email: string, p1: string, p2: string) {
  await page.goto('/register')
  await page.locator('input[type="email"]').fill(email)
  await pwFields(page).nth(0).fill(p1)
  await pwFields(page).nth(1).fill(p2)
}

const submitRegister = (page: Page) => page.getByRole('button', { name: /CREATE ACCOUNT/i }).click()
const submitLogin = (page: Page) => page.getByRole('button', { name: /LOG IN TO VAULT/i }).click()

async function logout(page: Page) {
  await page.goto('/profile')
  await page.getByRole('button', { name: /LOGOUT FROM SYSTEM/i }).click()
  await expect(page).toHaveURL(/\/$/)
}

test.describe('AUTH', () => {
  test('TC-AUTH-01 สมัครสมาชิกสำเร็จ', async ({ page }) => {
    test.skip(!ALLOW_WRITES, 'ต้องตั้ง E2E_ALLOW_WRITES=1 (สร้างบัญชีจริง)')
    await fillRegister(page, `e2e.${Date.now()}@example.com`, 'Test1234', 'Test1234')
    const msg = await expectDialog(page, () => submitRegister(page))
    expect(msg).toContain('สมัครสมาชิกสำเร็จ')
    await expect(page).toHaveURL(/\/$/)
  })

  test('TC-AUTH-02 รหัสผ่านไม่ตรงกัน', async ({ page }) => {
    await fillRegister(page, 'mismatch@example.com', 'Test1234', 'Test9999')
    const msg = await expectDialog(page, () => submitRegister(page))
    expect(msg).toBe('รหัสผ่านไม่ตรงกัน!')
    await expect(page).toHaveURL(/\/register$/)
  })

  test('TC-AUTH-03 สมัครด้วยอีเมลซ้ำ', async ({ page }) => {
    test.skip(!ALLOW_WRITES || !HAS_USER, 'ต้องมีบัญชี user และ E2E_ALLOW_WRITES=1')
    await fillRegister(page, USER.email, 'Test1234', 'Test1234')
    const msg = await expectDialog(page, () => submitRegister(page))
    expect(msg).not.toContain('สมัครสมาชิกสำเร็จ')
  })

  test('TC-AUTH-04 รหัสสั้นเกินไป', async ({ page }) => {
    await fillRegister(page, `short.${Date.now()}@example.com`, '123', '123')
    const msg = await expectDialog(page, () => submitRegister(page))
    expect(msg).not.toContain('สมัครสมาชิกสำเร็จ')
    expect(msg).toMatch(/password/i)
  })

  test('TC-AUTH-05 รูปแบบอีเมลผิด', async ({ page }) => {
    await fillRegister(page, 'abc', 'Test1234', 'Test1234')
    await submitRegister(page)
    const valid = await page.locator('input[type="email"]').evaluate((el: HTMLInputElement) => el.validity.valid)
    expect(valid).toBe(false)
    await expect(page).toHaveURL(/\/register$/)
  })

  test('TC-AUTH-06 เว้นช่องว่าง', async ({ page }) => {
    for (const path of ['/login', '/register']) {
      await page.goto(path)
      await authForm(page).locator('button[type="submit"]').click()
      const valid = await page.locator('input[type="email"]').evaluate((el: HTMLInputElement) => el.validity.valid)
      expect(valid).toBe(false)
      await expect(page).toHaveURL(new RegExp(path + '$'))
    }
  })

  test('TC-AUTH-07 ปุ่มแสดง/ซ่อนรหัสผ่าน', async ({ page }) => {
    await page.goto('/register')
    const fields = pwFields(page)
    await fields.nth(0).fill('Secret1')
    await fields.nth(1).fill('Secret2')
    const eyes = authForm(page).locator('button[type="button"]')
    await eyes.nth(0).click()
    await expect(fields.nth(0)).toHaveAttribute('type', 'text')
    await expect(fields.nth(1)).toHaveAttribute('type', 'password')
    await eyes.nth(0).click()
    await expect(fields.nth(0)).toHaveAttribute('type', 'password')
    await eyes.nth(1).click()
    await expect(fields.nth(1)).toHaveAttribute('type', 'text')
  })

  test('TC-AUTH-08 ล็อกอินสำเร็จ', async ({ page }) => {
    test.skip(!HAS_USER, 'ต้องตั้ง E2E_USER_EMAIL/PASSWORD')
    await login(page, USER)
  })

  test('TC-AUTH-09 ล็อกอินรหัสผิด', async ({ page }) => {
    await page.goto('/login')
    await page.locator('input[type="email"]').fill(USER.email || 'someone@example.com')
    await pwFields(page).fill('wrong123')
    const msg = await expectDialog(page, () => submitLogin(page))
    expect(msg).toContain('อีเมลหรือรหัสผ่านไม่ถูกต้อง')
    await expect(page).toHaveURL(/\/login$/)
  })

  test('TC-AUTH-10 ล็อกอินด้วยอีเมลที่ไม่มีในระบบ', async ({ page }) => {
    await page.goto('/login')
    await page.locator('input[type="email"]').fill(`nobody.${Date.now()}@example.com`)
    await pwFields(page).fill('Test1234')
    const msg = await expectDialog(page, () => submitLogin(page))
    expect(msg).toContain('อีเมลหรือรหัสผ่านไม่ถูกต้อง')
  })

  test('TC-AUTH-11 ลิงก์สลับหน้า login/register', async ({ page }) => {
    await page.goto('/login')
    await page.getByRole('link', { name: 'Register', exact: true }).click()
    await expect(page).toHaveURL(/\/register$/)
    await page.getByRole('link', { name: 'Login', exact: true }).click()
    await expect(page).toHaveURL(/\/login$/)
  })

  test('TC-AUTH-12 เข้าโปรไฟล์โดยไม่ล็อกอิน', async ({ page }) => {
    await page.goto('/profile')
    await expect(page).toHaveURL(/\/login$/)
  })

  test('TC-AUTH-13 แสดงข้อมูลโปรไฟล์', async ({ page }) => {
    test.skip(!HAS_USER, 'ต้องตั้ง E2E_USER_EMAIL/PASSWORD')
    await login(page, USER)
    await page.goto('/profile')
    await expect(page.getByRole('heading', { name: USER.email })).toBeVisible()
    await expect(page.getByText(/Status:/)).toContainText(/user/i)
  })

  test('TC-AUTH-14 ออกจากระบบ', async ({ page }) => {
    test.skip(!HAS_USER, 'ต้องตั้ง E2E_USER_EMAIL/PASSWORD')
    await login(page, USER)
    await page.evaluate(() =>
      localStorage.setItem('ayyooya-cart', JSON.stringify([{ id: 'x', name: 'X', price: 1, size: 'M' }])),
    )
    await logout(page)
    await expect(page.locator('a[href="/login"]').first()).toBeVisible()
    await expect(page.locator('a[href="/cart"] span')).toHaveCount(0)
  })

  test('TC-AUTH-15 เมนู Admin ตาม role', async ({ page }) => {
    test.skip(!HAS_USER || !HAS_ADMIN, 'ต้องมีบัญชี user และ admin')
    await login(page, USER)
    await expect(page.getByRole('link', { name: 'DASHBOARD' })).toHaveCount(0)
    await logout(page)
    await login(page, ADMIN)
    await expect(page.getByRole('link', { name: 'DASHBOARD' })).toBeVisible()
  })

  test('TC-AUTH-16 คงสถานะล็อกอินหลังรีเฟรช', async ({ page }) => {
    test.skip(!HAS_USER, 'ต้องตั้ง E2E_USER_EMAIL/PASSWORD')
    await login(page, USER)
    await page.reload()
    await expect(page.locator('a[href="/profile"]')).toBeVisible()
  })
})
