import { test, expect } from '@playwright/test'

test('a mixed quiz saves, reloads, duplicates, plays and restores text answers', async ({
  page,
  browser,
}) => {
  test.setTimeout(120000)
  await page.goto('/teacher')
  await page.getByLabel('Email', { exact: true }).fill('teacher@example.test')
  await page.getByLabel('Password', { exact: true }).fill('fixture-password')
  await page.getByRole('button', { name: 'Sign In', exact: true }).click()
  await page.getByRole('link', { name: 'Create Quiz +' }).click()
  await page
    .getByLabel('Quiz Title', { exact: true })
    .fill('Mixed question formats')
  await expect(page.getByLabel('Question Type')).toHaveValue('multiple_choice')
  await page.getByRole('textbox', { name: 'Prompt', exact: true }).fill('Pick two')
  for (let i = 0; i < 4; i++)
    await page
      .getByLabel(`Choice ${i + 1}`, { exact: true })
      .fill(['One', 'Two', 'Three', 'Four'][i])
  await page.getByLabel('Choice 2 is correct for question 1').check()
  await page.getByRole('button', { name: 'Add Question +' }).click()
  await page.getByLabel('Question Type').nth(1).selectOption('true_false')
  await page
    .getByRole('textbox', { name: 'Prompt', exact: true })
    .nth(1)
    .fill('The Earth is flat.')
  await page.getByLabel('Choice 2 is correct for question 2').check()
  await page.getByRole('button', { name: 'Add Question +' }).click()
  await page.getByLabel('Question Type').nth(2).selectOption('fill_in_blank')
  await page
    .getByRole('textbox', { name: 'Prompt', exact: true })
    .nth(2)
    .fill('The city is ___.')
  await page.getByLabel('Correct Answer', { exact: true }).fill('New York')
  await page.getByRole('button', { name: 'Save Quiz', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Saved ✓' })).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('Question Type').nth(1)).toHaveValue(
    'true_false',
  )
  await expect(page.getByLabel('Correct Answer', { exact: true })).toHaveValue(
    'New York',
  )
  await page.getByRole('link', { name: 'Back to Quizzes' }).click()
  const card = page
    .getByRole('article')
    .filter({
      has: page.getByRole('heading', {
        name: 'Mixed question formats',
        exact: true,
      }),
    })
  await card.getByRole('button', { name: 'Duplicate', exact: true }).click()
  await expect(page.getByLabel('Quiz Title', { exact: true })).toHaveValue(
    'Mixed question formats (copy)',
  )
  await expect(page.getByLabel('Correct Answer', { exact: true })).toHaveValue(
    'New York',
  )
  await page.getByRole('link', { name: 'Back to Quizzes' }).click()
  await card.getByRole('button', { name: 'Host', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Game Lobby' })).toBeVisible()
  const pin = await page.locator('.game-pin').innerText()
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  })
  try {
    const student = await context.newPage()
    await student.goto('/join')
    await student.getByLabel('Game PIN').fill(pin)
    await student.getByLabel('Your Nickname').fill('Mixed learner')
    await student.getByRole('button', { name: 'Join Game' }).click()
    await expect(
      student.getByRole('heading', { name: 'Game Lobby' }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Start Game' }).click()
    await expect(student.locator('.answer-option')).toHaveCount(4)
    await student.locator('.answer-option').nth(1).click()
    await expect(
      student.getByText('Answer saved.', { exact: false }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Lock Answers & Reveal' }).click()
    await expect(
      student.getByRole('heading', { name: '✓ Correct', exact: true }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Next Question' }).click()
    await expect(student.locator('.answer-option')).toHaveCount(2)
    await student.getByRole('button', { name: 'B False' }).click()
    await expect(
      student.getByText('Answer saved.', { exact: false }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Lock Answers & Reveal' }).click()
    await expect(
      student.getByRole('heading', { name: '✓ Correct', exact: true }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Next Question' }).click()
    await expect(student.getByLabel('Your Answer')).toBeVisible()
    await expect(student.getByText('New York', { exact: true })).toHaveCount(0)
    await student.getByLabel('Your Answer').fill('  new   YORK  ')
    await student.getByRole('button', { name: 'Submit Answer' }).click()
    await expect(
      student.getByRole('button', { name: 'Answer Saved' }),
    ).toBeDisabled()
    await student.reload()
    await expect(student.getByLabel('Your Answer')).toHaveValue(
      '  new   YORK  ',
    )
    await expect(student.getByLabel('Your Answer')).toBeDisabled()
    await page.getByRole('button', { name: 'Lock Answers & Reveal' }).click()
    await expect(
      student.getByRole('heading', { name: '✓ Correct', exact: true }),
    ).toBeVisible()
    await expect(student.locator('.feedback')).toContainText('New York')
    await page.getByRole('button', { name: 'Finish Game' }).click()
    await expect(
      student.getByRole('heading', { name: 'Game Results' }),
    ).toBeVisible()
    await expect(student.locator('tbody tr')).toHaveCount(3)
    await expect(student.locator('tbody tr').nth(2)).toContainText('new YORK')
    await expect(student.locator('tbody tr').nth(2)).toContainText('New York')
    await expect(student.locator('.scoreboard')).toContainText('3,000 pts')
  } finally {
    await context.close()
  }
})
