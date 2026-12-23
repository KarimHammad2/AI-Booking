import { createClient } from '@supabase/supabase-js'
import { expect, test } from '@playwright/test'

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? ''
const local = /localhost|127\.0\.0\.1/.test(url) && Boolean(secret)

async function createOwner() {
  const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } })
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  const email = `ai-e2e-${id}@example.com`
  const password = 'twelvechars!!'
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true })
  if (error) throw error
  const slug = `ai-e2e-${id}`
  const { data: workspaceId, error: workspaceError } = await admin.rpc('daymark_create_workspace', {
    p_user_id: data.user.id, p_name: 'AI E2E Studio', p_location: 'Leeds', p_slug: slug, p_service_name: 'Consultation', p_duration: 30,
    p_meeting_type: 'In person', p_days_open: [true, true, true, true, true, true, true], p_opening: '09:00', p_closing: '17:00',
  })
  if (workspaceError) throw workspaceError
  return { email, password, slug, workspaceId: workspaceId as string, admin }
}

test.describe('AI bookings owner journey', () => {
  test.skip(!local, 'Needs the local Supabase stack')

  test('setup, simulation and activity stay isolated from live bookings', async ({ page }) => {
    test.setTimeout(120_000)
    const owner = await createOwner()
    await page.goto('/sign-in')
    await page.getByLabel('Email').first().fill(owner.email)
    await page.locator('input[type="password"]').first().fill(owner.password)
    await page.getByRole('button', { name: /^(sign in|continue)$/i }).last().click()
    await page.waitForURL('**/dashboard**')
    await page.getByRole('button', { name: 'AI bookings' }).click()
    await expect(page.getByRole('heading', { name: 'AI bookings' })).toBeVisible()
    await expect(page.getByText('Choose how customers can book through AI assistants, test a booking and see real requests.')).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Setup' })).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByRole('heading', { name: 'Website AI booking' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'External AI assistants' })).toBeVisible()
    await expect(page.getByText('Live', { exact: true })).toHaveCount(0)

    await page.getByRole('button', { name: 'Verify connection' }).click()
    await expect(page.getByText('Verified').first()).toBeVisible({ timeout: 20_000 })

    await page.getByRole('tab', { name: 'Simulator' }).click()
    await page.getByRole('button', { name: 'Start test' }).click()
    await expect(page.getByText('Simulation').first()).toBeVisible()
    const time = page.locator('button').filter({ hasText: /^\d{2}:\d{2}$/ }).first()
    await expect(time).toBeVisible({ timeout: 15_000 })
    await time.click()
    await page.getByPlaceholder('Full name').fill('Alex Morgan')
    await page.getByPlaceholder('Email').fill('alex.morgan@example.com')
    await page.getByRole('button', { name: 'Continue to review' }).click()
    await page.getByRole('button', { name: 'Confirm test booking' }).click()
    await expect(page.getByText('Test booking confirmed')).toBeVisible()
    await page.getByRole('button', { name: 'View test activity' }).click()
    await expect(page.getByRole('button', { name: 'Test runs' })).toBeVisible()
    await expect(page.getByText('Consultation').first()).toBeVisible()

    const { data: bookings } = await owner.admin.from('bookings').select('id').eq('workspace_id', owner.workspaceId)
    const { data: leads } = await owner.admin.from('leads').select('id').eq('workspace_id', owner.workspaceId)
    expect(bookings ?? []).toHaveLength(0)
    expect(leads ?? []).toHaveLength(0)

    await page.setViewportSize({ width: 390, height: 844 })
    await page.getByRole('tab', { name: 'Setup' }).click()
    await expect(page.getByRole('heading', { name: 'Website AI booking' })).toBeVisible()
  })
})
