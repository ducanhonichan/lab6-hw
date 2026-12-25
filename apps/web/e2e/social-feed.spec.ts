import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.route('**/api/v2/posts', async (route) => {
    await route.fulfill({
      status: 200,
      headers: {
        'Access-Control-Allow-Origin': '*',
      },
      json: [
        {
          _id: 'test-post-01',
          authorUid: 'test-user-01',
          username: 'Test Student',
          caption: 'Automated evidence test',
          mediaUrl: 'http://127.0.0.1:4173/favicon.svg',
          createdAt: '2026-12-20T12:00:00.000Z',
        },
      ],
    })
  })

  await page.goto('/')
})

test('renders the evidence feed', async ({ page }) => {
  await expect(
    page.getByRole('heading', {
name: /Social Evidence Platform/,
    }),
  ).toBeVisible()

  await expect(
    page.getByText('Automated evidence test'),
  ).toBeVisible()

  await expect(
    page.getByRole('heading', { name: 'Test Student' }),
  ).toBeVisible()
})

test('rejects invalid login input', async ({ page }) => {
  await page
    .getByRole('button', { name: 'Sign in / Register' })
    .click()

  const dialog = page.getByRole('dialog')

  await expect(dialog).toBeVisible()

  await dialog.getByLabel('Email').fill('invalid-email')
  await dialog.getByLabel('Password').fill('test123')

  await dialog
    .getByRole('button', { name: 'Sign in', exact: true })
    .click()

  await expect(dialog.getByRole('alert')).toHaveText(
    'Invalid email address',
  )
})

test('toggles like and verification states', async ({ page }) => {
  const like = page.getByRole('button', {
    name: 'Like post',
    exact: true,
  })

  await expect(like).toHaveAttribute('aria-pressed', 'false')
  await like.click()

  await expect(
    page.getByRole('button', { name: 'Unlike post' }),
  ).toHaveAttribute('aria-pressed', 'true')

  const verify = page.getByRole('button', {
    name: 'Toggle local verification',
  })

  await verify.click()

  await expect(verify).toHaveAttribute('aria-pressed', 'true')
  await expect(verify).toHaveText('Verified')
})