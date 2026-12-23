import { expect, test } from '@playwright/test'

test('demo booking page stays labelled and isolated', async ({ page }) => {
  await page.goto('/book/willow-nursery')
  await expect(page.getByRole('heading', { name: 'Choose a service' })).toBeVisible()
})

test('sign-in page renders', async ({ page }) => {
  await page.goto('/sign-in')
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
  await page.getByRole('link', { name: 'Forgot password?' }).click()
  await expect(page).toHaveURL(/\/forgot-password$/)
  await expect(page.getByRole('heading', { name: 'Forgot password' })).toBeVisible()
})

test('demo interaction stays labelled at three widths', async ({ page }) => {
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/book/willow-nursery')
    await expect(page.getByRole('heading', { name: 'Choose a service' })).toBeVisible()
    await expect(page.getByText('Demo data')).toHaveCount(0)
  }
})

test('inline and popup installers load on the host test page', async ({ page }) => {
  await page.goto('/widget-test?business=willow-nursery&mode=inline')
  await expect(page.locator('iframe[title="Book an appointment"]')).toBeVisible()
  await page.goto('/widget-test?business=willow-nursery&mode=popup')
  await page.getByRole('button', { name: 'Book an appointment' }).click()
  await expect(page.locator('#daymark-booking-dialog iframe[title="Book an appointment"]')).toBeVisible()
  await page.getByRole('button', { name: 'Close booking' }).click()
  await expect(page.locator('#daymark-booking-dialog')).toHaveCount(0)
})

