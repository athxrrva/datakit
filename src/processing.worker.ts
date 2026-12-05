import { isExcel, workbook, type Input } from './engines/files'
import { processJob, type Job } from './engines/process'

self.addEventListener('message', async ({ data }: MessageEvent<{ job: Job } | { sheetInput: Input } | { exportRows: (string | number | null)[][] }>) => {
  try {
    if ('exportRows' in data) {
      const { default: ExcelJS } = await import('exceljs/dist/exceljs.min.js')
      const book = new ExcelJS.Workbook()
      book.addWorksheet('Mapping').addRows(data.exportRows)
      const buffer = await book.xlsx.writeBuffer()
      self.postMessage({ buffer })
    } else if ('sheetInput' in data) {
      const sheets = isExcel(data.sheetInput) ? (await workbook(data.sheetInput)).worksheets.map(sheet => sheet.name) : []
      self.postMessage({ sheets })
    } else {
      const start = performance.now()
      const result = await processJob(data.job, progress => self.postMessage({ progress }))
      self.postMessage({ result, duration:performance.now()-start })
    }
  } catch (error) {
    self.postMessage({ error:error instanceof Error ? error.message : 'Processing failed.' })
  }
})
