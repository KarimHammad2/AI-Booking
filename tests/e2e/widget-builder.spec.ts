import { createClient } from '@supabase/supabase-js'
import { expect, test, type Page } from '@playwright/test'

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? ''
const local = /localhost|127\.0\.0\.1/.test(url) && Boolean(secret)
const shots = process.env.WIDGET_SHOTS

async function createOwner() {
  const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } })
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  const email = `builder-${id}@example.com`
  const password = 'twelvechars!!'
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true })
  if (error) throw error
  const slug = `builder-${id}`
  const { error: workspaceError } = await admin.rpc('daymark_create_workspace', {
    p_user_id: data.user.id, p_name: 'Builder Studio', p_location: 'Leeds', p_slug: slug, p_service_name: 'Consultation', p_duration: 30,
    p_meeting_type: 'In person', p_days_open: [true, true, true, true, true, true, true], p_opening: '09:00', p_closing: '17:00',
  })
  if (workspaceError) throw workspaceError
  return { email, password, slug }
}

async function openBuilder(page: Page, owner: { email: string; password: string }) {
  await page.goto('/sign-in')
  await page.getByLabel('Email').first().fill(owner.email)
  await page.locator('input[type="password"]').first().fill(owner.password)
  await page.getByRole('button', { name: /^(sign in|continue)$/i }).last().click()
  await page.waitForURL('**/dashboard**')
  await page.getByRole('button', { name: 'Booking widget' }).click()
  await expect(page.getByRole('heading', { name: 'Start with your brand' })).toBeVisible()
}

const step = (page: Page, name: string) => page.getByRole('button', { name: new RegExp(`^Step \\d: ${name}$`) }).click()
const preview = (page: Page) => page.getByRole('region', { name: 'Live preview' })
const shot = async (page: Page, name: string) => { if (shots) { await page.waitForTimeout(700); await page.screenshot({ path: `${shots}/${name}.png` }) } }
const fits = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')

test.describe('widget builder', () => {
  test.skip(!local, 'Needs the local Supabase stack')

  test('an owner sets up the widget step by step and a customer books with it', async ({ page }) => {
    test.setTimeout(120_000)
    const owner = await createOwner()
    await page.setViewportSize({ width: 1280, height: 860 })
    await openBuilder(page, owner)

    await page.getByLabel('Heading').fill('Visit our studio')
    await expect(preview(page).getByRole('heading', { name: 'Visit our studio' }).first()).toBeVisible()
    await page.getByLabel('Cover image').setInputFiles({ name: 'cover.png', mimeType: 'image/png', buffer: png })
    await expect(page.getByText('Cover image saved')).toBeVisible()
    await expect(page.getByLabel('Heading')).toHaveValue('Visit our studio')
    await expect(preview(page).locator('img[src*="widget-media"]').first()).toBeVisible()
    await shot(page, '1-brand')
    await page.getByRole('button', { name: 'Save and continue' }).click()

    await expect(page.getByRole('heading', { name: 'Choose a style' })).toBeVisible()
    await page.getByRole('button', { name: 'Banner' }).click()
    await page.getByLabel('Accent colour hex code').fill('#09')
    await expect(preview(page).getByRole('heading', { name: 'Visit our studio' }).first()).toBeVisible()
    await page.getByRole('button', { name: 'Save and continue' }).click()
    await expect(page.getByText('Accent colour needs a 6-digit hex colour, such as #096550.')).toBeVisible()
    await page.getByRole('button', { name: 'Use #2F80ED' }).click()
    await page.getByRole('button', { name: 'Side panel' }).click()
    await shot(page, '2-style')
    await page.getByRole('button', { name: 'Save and continue' }).click()

    await page.getByRole('button', { name: 'Date and time', exact: true }).click()
    await expect(preview(page).getByRole('heading', { name: 'Choose a date and time' })).toBeVisible()
    await shot(page, '3-wording')
    await step(page, 'Questions')

    await page.getByRole('button', { name: 'Add question' }).click()
    await page.getByLabel('Question', { exact: true }).fill('How did you hear about us?')
    await page.getByLabel('Answer type').selectOption('select')
    await page.getByRole('textbox', { name: 'Option 1' }).fill('A friend')
    await page.getByRole('textbox', { name: 'Option 2' }).fill('Online search')
    await page.getByRole('switch', { name: 'Required' }).click()
    await expect(preview(page).getByText('How did you hear about us?')).toBeVisible()
    await shot(page, '4-questions')
    await page.getByRole('button', { name: 'Save and continue' }).click()

    await page.getByLabel('Heading').fill('Thanks {name}, see you soon')
    await expect(preview(page).getByRole('heading', { name: 'Thanks Alex, see you soon' })).toBeVisible()
    await shot(page, '5-confirmation')
    await page.getByRole('button', { name: 'Save and continue' }).click()

    await expect(page.locator('pre')).not.toContainText('data-mode')
    await page.getByRole('button', { name: /^Popup/ }).click()
    await expect(page.locator('pre')).toContainText('data-mode="popup"')
    await page.getByRole('button', { name: 'Floating corner' }).click()
    await expect(page.locator('pre')).toContainText('data-placement="floating"')
    await shot(page, '6-install')

    await page.setViewportSize({ width: 390, height: 844 })
    for (const name of ['Install', 'Brand', 'Style', 'Wording', 'Questions', 'Confirmation']) {
      await step(page, name)
      await fits(page)
      await shot(page, `mobile-${name.toLowerCase()}`)
    }

    page.on('dialog', dialog => void dialog.accept())
    await page.goto(`/widget-test?business=${owner.slug}&mode=popup`)
    await page.getByRole('button', { name: 'Book an appointment' }).click()
    const frame = page.frameLocator('#daymark-booking-dialog iframe')
    await expect(frame.getByRole('heading', { name: 'Visit our studio' }).first()).toBeVisible()
    await page.waitForTimeout(300)
    await shot(page, 'popup-mobile')
    await page.setViewportSize({ width: 1280, height: 860 })

    await page.goto(`/widget-test?business=${owner.slug}&mode=inline`)
    const inline = page.frameLocator('iframe[title="Book an appointment"]')
    await inline.getByRole('button', { name: 'Continue' }).click()
    await inline.getByRole('button', { name: 'Next month' }).click()
    await inline.getByRole('button', { name: '15', exact: true }).click()
    await expect(inline.getByRole('heading', { name: /^\w+ 15 / })).toBeVisible()
    await inline.getByRole('button', { name: '10:00' }).click()
    await page.waitForTimeout(500)
    await expect(inline.getByRole('heading', { name: /^\w+ 15 / })).toBeVisible()
    await shot(page, 'inline-date')
    await inline.getByRole('button', { name: 'Continue' }).click()
    await inline.getByLabel('Full name').fill('Priya Shah')
    await inline.getByLabel('Email address').fill('priya@example.com')
    await inline.getByRole('button', { name: 'Review booking' }).click()
    await expect(inline.getByText('Answer “How did you hear about us?” to continue.')).toBeVisible()
    await inline.getByLabel('How did you hear about us?').selectOption('Online search')
    await inline.getByRole('button', { name: 'Review booking' }).click()
    await inline.getByRole('button', { name: 'Confirm booking' }).click()
    await expect(inline.getByRole('heading', { name: 'Thanks Priya, see you soon' })).toBeVisible()
    await shot(page, 'inline-thanks')
  })
})
