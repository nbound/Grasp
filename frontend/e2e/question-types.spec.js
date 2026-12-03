import { test, expect } from '@playwright/test'
test('mixed question types round-trip, score, and support live teacher approval', async ({
  page,
  browser,
}) => {
  test.setTimeout(120000)
  await page.goto('/login?role=teacher')
  await page.getByLabel('Email', { exact: true }).fill('teacher@example.test')
  await page.getByLabel('Password', { exact: true }).fill('fixture-password')
  await page.getByRole('button', { name: 'Sign In', exact: true }).click()
  await page.getByRole('link', { name: 'Create Quiz +' }).click()
  await page.getByLabel('Quiz Title', { exact: true }).fill('Mixed types')
  const types = [
    'multiple_choice',
    'true_false',
    'multiple_selection',
    'matching',
    'short_answer',
    'short_answer',
  ]
  for (let i = 0; i < 6; i++) {
    if (i) await page.getByRole('button', { name: 'Add Question +' }).click()
    const q = page.locator('section').filter({
      has: page.getByRole('heading', {
        name: `Question ${i + 1}`,
        exact: true,
      }),
    })
    await q.getByLabel('Question Type', { exact: true }).selectOption(types[i])
    await q.getByLabel('Prompt', { exact: true }).fill(`Question type ${i + 1}`)
    if (i === 2) {
      await q.getByRole('button', { name: 'Add Choice', exact: true }).click()
      await q.getByRole('button', { name: 'Add Choice', exact: true }).click()
      await expect(
        q.getByRole('button', { name: 'Add Choice', exact: true }),
      ).toBeDisabled()
    }
    if (i === 0 || i === 2)
      for (let j = 0; j < (i === 2 ? 6 : 4); j++)
        await q
          .getByLabel(`Choice ${j + 1}`, { exact: true })
          .fill(`Option ${j + 1}`)
    if (i === 2)
      await q
        .getByRole('checkbox', { name: 'Choice 6 is correct for question 3' })
        .check()
    if (i === 3) {
      await q.getByLabel('Allow Partial Credit').check()
      for (let j = 0; j < 4; j++) {
        if (j)
          await q.getByRole('button', { name: 'Add Pair', exact: true }).click()
        await q
          .getByLabel(`Term ${j + 1}`, { exact: true })
          .fill(`Term ${j + 1}`)
        await q
          .getByLabel(`Match ${j + 1}`, { exact: true })
          .fill(['Zebra', 'Apple', 'Orange', 'Banana'][j])
      }
      await expect(
        q.getByRole('button', { name: 'Add Pair', exact: true }),
      ).toBeDisabled()
    }
    if (i >= 4) {
      await q
        .getByLabel('Acceptable Answer 1', { exact: true })
        .fill(i === 4 ? 'solar energy' : 'cat')
      if (i === 4) {
        await q.getByRole('button', { name: 'Add Acceptable Answer' }).click()
        await q
          .getByLabel('Acceptable Answer 2', { exact: true })
          .fill('sunlight')
      }
    }
  }
  await page.getByRole('button', { name: 'Save Quiz', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Saved ✓' })).toBeVisible()
  await page.reload()
  await expect(
    page.getByLabel('Question Type', { exact: true }).nth(3),
  ).toHaveValue('matching')
  await expect(page.getByLabel('Acceptable Answer 2')).toHaveValue('sunlight')
  await page.getByRole('link', { name: 'Back to Quizzes' }).click()
  await page
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: 'Mixed types' }) })
    .getByRole('button', { name: 'Host', exact: true })
    .click()
  await expect(page.getByRole('heading', { name: 'Game Lobby' })).toBeVisible()
  const pin = await page.locator('.game-pin').innerText()
  const ctx = await browser.newContext()
  const student = await ctx.newPage()
  try {
    await student.goto('/join')
    await student.getByLabel('Game PIN').fill(pin)
    await student.getByLabel('Your Nickname').fill('Learner')
    await student
      .getByRole('button', { name: 'Join Game', exact: true })
      .click()
    await expect(
      student.getByRole('heading', { name: 'Game Lobby' }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Start Game', exact: true }).click()
    for (let i = 0; i < 6; i++) {
      await expect(
        student.getByRole('heading', {
          name: `Question type ${i + 1}`,
          exact: true,
        }),
      ).toBeVisible()
      if (i < 2)
        await student
          .getByRole('button', { name: i === 0 ? /A\s*Option 1/ : /A\s*True/ })
          .click()
      else {
        if (i === 2) {
          await student.getByLabel('Option 1', { exact: true }).check()
          await student.getByLabel('Option 6', { exact: true }).check()
        }
        if (i === 3)
          for (let j = 0; j < 4; j++)
            await student
              .getByLabel(`Term ${j + 1}`, { exact: true })
              .selectOption(['Zebra', 'Apple', 'Banana', 'Orange'][j])
        if (i >= 4)
          await student
            .getByLabel('Your Answer', { exact: true })
            .fill(i === 4 ? 'It uses SOLAR, ENERGY!' : 'kitten')
        await student
          .getByRole('button', { name: 'Submit Answer', exact: true })
          .click()
      }
      await expect(
        page.getByRole('status').filter({ hasText: '1 of 1 answered' }),
      ).toBeVisible()
      if (i === 3 || i >= 4) {
        await expect(
          page.getByRole('progressbar', { name: 'Students answered' }),
        ).toHaveAttribute('value', '1')
        await expect(page.locator('.host-answer-options')).toHaveCount(0)
      } else {
        const bars = page.locator('.host-answer-options progress')
        await expect(bars).toHaveCount(i === 0 ? 4 : i === 1 ? 2 : 6)
        await expect(bars.first()).toHaveAttribute('value', '1')
        if (i === 2) await expect(bars.nth(5)).toHaveAttribute('value', '1')
      }
      await expect(student.getByText(/Answer saved/)).toBeVisible()
      await student.reload()
      await expect(student.getByText(/Answer saved/)).toBeVisible()
      if (i === 5)
        await expect(
          page.getByRole('region', { name: 'Short answer review' }),
        ).toContainText('kitten')
      await page.getByRole('button', { name: 'Lock Answers & Reveal' }).click()
      await expect(
        student.getByRole('heading', {
          name:
            i === 5 ? 'Incorrect' : i === 3 ? 'Partial Credit' : '✓ Correct',
          exact: true,
        }),
      ).toBeVisible()
      if (i === 5) {
        await page
          .getByRole('button', { name: 'Approve Answer for Learner' })
          .click()
        await expect(
          student.getByRole('heading', { name: '✓ Correct', exact: true }),
        ).toBeVisible()
        await expect(
          student.getByText('Your teacher approved this answer.'),
        ).toBeVisible()
        await expect(
          page.getByRole('button', { name: 'Approve Answer for Learner' }),
        ).toHaveCount(0)
      }
      await page
        .getByRole('button', {
          name: i === 5 ? 'Finish Game' : 'Next Question',
          exact: true,
        })
        .click()
    }
    await expect(
      student.getByRole('heading', { name: 'Game Results' }),
    ).toBeVisible()
    await expect(student.locator('.scoreboard')).toContainText('5,500 pts')
  } finally {
    await ctx.close()
  }
})
