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

  await page.route('**/api/v2/streak', async (route) => {
    await route.fulfill({
      status: 200,
      headers: {
        'Access-Control-Allow-Origin': '*',
      },
      json: [
        {
          _id: 'match-3',
          opponent: 'Northbridge FC',
          goalsFor: 0,
          goalsAgainst: 2,
          position: 19,
          leagueSize: 20,
          fanReaction: 'Supporters stay hopeful.',
          playedAt: '2026-12-20T15:00:00.000Z',
        },
        {
          _id: 'match-2',
          opponent: 'Harbor Town',
          goalsFor: 1,
          goalsAgainst: 3,
          position: 18,
          leagueSize: 20,
          fanReaction: 'The defense needs improvement.',
          playedAt: '2026-12-13T15:00:00.000Z',
        },
        {
          _id: 'match-1',
          opponent: 'Westfield United',
          goalsFor: 0,
          goalsAgainst: 1,
          position: 17,
          leagueSize: 20,
          fanReaction: 'A difficult match.',
          playedAt: '2026-12-06T15:00:00.000Z',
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
    name: 'Like',
    exact: true,
  })

  await expect(like).toHaveAttribute('aria-pressed', 'false')
  await like.click()

  await expect(
    page.getByRole('button', { name: 'Liked', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')

  const verify = page.getByRole('button', {
    name: 'Verify', exact: true,
  })

  await verify.click()

  await expect(page.getByRole('button', { name: 'Verified', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'Verified', exact: true })).toBeVisible()
})
test('navigates the accessible stories carousel', async ({ page }) => {
  const next = page.getByRole('button', { name: 'Next story' })
  const previous = page.getByRole('button', { name: 'Previous story' })

  await next.click()

  await expect(
    page.getByRole('heading', { name: 'Community Updates' })
  ).toBeVisible()

  await next.click()

  await expect(
    page.getByRole('heading', { name: 'Evidence Collection' })
  ).toBeVisible()

  await previous.focus()
  await previous.press('Enter')

  await expect(
    page.getByRole('button', { name: 'Community', exact: true })
  ).toHaveAttribute('aria-pressed', 'true')
})

test('renders losing streak and league position', async ({ page }) => {
  await expect(
    page.getByRole('heading', {
      name: 'Man Dan FC Losing Streak Tracker',
    })
  ).toBeVisible()

  await expect(
    page.getByTestId('losing-streak')
  ).toHaveText('3')

  await expect(
    page.getByTestId('league-position')
  ).toHaveText('19/20')

  await expect(
    page.getByText('Second from bottom', { exact: true })
  ).toBeVisible()
})

test('navigates fan reaction stories with keyboard', async ({ page }) => {
  await expect(
    page.getByText('Supporters stay hopeful.')
  ).toBeVisible()

  const older = page.getByRole('button', {
    name: 'Older reaction',
    exact: true,
  })

  await older.focus()
  await older.press('Enter')

  await expect(
    page.getByText('The defense needs improvement.')
  ).toBeVisible()

  await page.getByRole('button', {
    name: 'Newer reaction',
    exact: true,
  }).click()

  await expect(
    page.getByText('Supporters stay hopeful.')
  ).toBeVisible()
})

test('resets the losing streak after a victory', async ({ page }) => {
  await page.route('**/api/v2/streak', async (route) => {
    await route.fulfill({
      status: 200,
      headers: {
        'Access-Control-Allow-Origin': '*',
      },
      json: [
        {
          _id: 'winning-match',
          opponent: 'Eastgate FC',
          goalsFor: 2,
          goalsAgainst: 0,
          position: 18,
          leagueSize: 20,
          fanReaction: 'Victory at last!',
          playedAt: '2026-12-25T15:00:00.000Z',
        },
        {
          _id: 'previous-loss',
          opponent: 'Harbor Town',
          goalsFor: 0,
          goalsAgainst: 2,
          position: 19,
          leagueSize: 20,
          fanReaction: 'Keep supporting the team.',
          playedAt: '2026-12-20T15:00:00.000Z',
        },
      ],
    })
  })

  await page.reload()

  await expect(
    page.getByTestId('losing-streak')
  ).toHaveText('0')

  await expect(
    page.getByTestId('league-position')
  ).toHaveText('18/20')

  await expect(
    page.getByText('Victory at last!')
  ).toBeVisible()
})
