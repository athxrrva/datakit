import { chromium } from '@playwright/test'
import { platform, arch, cpus } from 'node:os'

const url = process.env.DATAKIT_BENCH_URL || 'http://127.0.0.1:4173'
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  await page.goto(url + '/#/tool/row-counter')
  const run = page.getByRole('button',{ name:'Run tool' })
  const result = page.locator('.result-editor')
  console.log(`Chromium ${browser.version()}, ${platform()} ${arch()}, ${cpus()[0]?.model}`)
  for (const count of [10000,100000,400000,1000000]) {
    const buffer = Buffer.from('id,warehouse,batch,quantity\n' + '1000,wh-north,batch-a,12\n'.repeat(count))
    const durations = []
    for (let attempt = 0; attempt < 3; attempt++) {
      await page.locator('input[type=file]').setInputFiles({ name:'synthetic.csv', mimeType:'text/csv', buffer })
      await run.click()
      await result.waitFor({ timeout:60_000 })
      const report = JSON.parse(await result.textContent())
      if (report.dataRows !== count || report.headerRows !== 1 || report.skippedBlankRows !== 0) throw new Error(`Unexpected count for ${count}: ${JSON.stringify(report)}`)
      const duration = await page.locator('.stats > div').filter({ hasText:'Processing time' }).locator('strong').textContent()
      durations.push(Number.parseFloat(duration))
    }
    console.log(JSON.stringify({ count, bytes:buffer.length, durations, median:durations.sort((a,b) => a-b)[1] }))
  }
} finally {
  await browser.close()
}
