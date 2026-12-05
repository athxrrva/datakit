import { expect, test } from '@playwright/test'
import { tools } from '../src/registry'

test('homepage explains the benefits and keeps the existing light palette', async ({ page }) => {
  await page.goto('./')
  const benefits = page.getByRole('region', { name:'Less prompting. More engineering.' })
  await expect(benefits.getByRole('listitem')).toHaveCount(6)
  await expect(page.locator('html')).toHaveCSS('background-color','rgb(248, 249, 252)')
  await expect(page.locator('.tool-card').first()).toHaveCSS('background-color','rgb(255, 255, 255)')
  await expect(page.locator('.version')).toHaveText('v0.1.1')
})

test('all tool pages share the neutral dark palette and restore light mode', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name:'Switch to dark mode' }).click()
  await expect(page.locator('html')).toHaveCSS('background-color','rgb(13, 13, 13)')
  for (const tool of tools) {
    await page.goto('./#/tool/' + tool.id)
    await expect(page.getByRole('heading', { name:tool.name, exact:true })).toBeVisible()
    const panel = page.locator('.work-panel').first()
    await expect(panel).toHaveCSS('background-color','rgb(22, 22, 22)')
    await expect(panel).toHaveCSS('border-top-color','rgb(42, 42, 42)')
    await expect(panel.locator('textarea')).toHaveCSS('background-color','rgb(28, 28, 28)')
    await expect(page.locator('h1')).toHaveCSS('color','rgb(240, 240, 240)')
    await expect(page.locator('.tool-title p')).toHaveCSS('color','rgb(160, 160, 160)')
  }
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark')
  await page.getByRole('button', { name:'Switch to light mode' }).click()
  await expect(page.locator('.work-panel').first()).toHaveCSS('background-color','rgb(255, 255, 255)')
})
