import Papa from 'papaparse'

export type Dataset = { headers: string[]; rows: string[][]; headerRows: number; skipped: number; delimiter: string }
export type Input = { text: string; file?: File; sheet?: string }
export type Column = { name: string; type: string }
export type Options = Record<string, string>
const maxFileBytes = 64 * 1024 * 1024

export async function workbook(input: Input) {
  if (!input.file) throw new Error('Select an Excel workbook.')
  if (input.file.size > maxFileBytes) throw new Error('Use an Excel workbook of 64 MiB or less.')
  const { default: ExcelJS } = await import('exceljs/dist/exceljs.min.js')
  const book = new ExcelJS.Workbook()
  await book.xlsx.load(await input.file.arrayBuffer())
  return book
}
export const isExcel = (input: Input) => /\.xlsx$/i.test(input.file?.name ?? '')

export async function inputText(input: Input) {
  if (input.file && input.file.size > maxFileBytes) throw new Error('Use a file of 64 MiB or less.')
  return (input.file ? await input.file.text() : input.text).replace(/^\uFEFF/, '')
}

export async function dataset(input: Input, options: Options, countOnly = false, progress?: (message: string) => void): Promise<Dataset & { count: number }> {
  const configured = Number(options.headers ?? '1')
  if (!Number.isInteger(configured) || configured < 0 || configured > 100) throw new Error('Header rows must be an integer from 0 to 100.')
  const rows: string[][] = []
  let headers: string[] = []
  let width = 0
  let headerRows = 0
  let count = 0
  let skipped = 0
  let delimiter = options.delimiter === 'tab' ? '\t' : options.delimiter || ''
  function accept(row: string[]) {
    if (options.blanks !== 'keep' && row.every(value => !value.trim())) { skipped++; return }
    if (headerRows < configured) {
      headerRows++
      headers = row
      width = row.length
      return
    }
    if (!configured) width = Math.max(width, row.length)
    count++
    if (configured && row.length > width) throw new Error(`Data row ${count} has ${row.length} columns, but the header has ${width}.`)
    if (!countOnly) rows.push(row)
  }
  if (isExcel(input)) {
    const book = await workbook(input)
    const sheet = input.sheet ? book.getWorksheet(input.sheet) : book.worksheets[0]
    if (!sheet) throw new Error('The selected worksheet could not be found.')
    sheet.eachRow({ includeEmpty: true }, row => accept(Array.from({ length: row.cellCount }, (_, index) => row.getCell(index + 1).text)))
    delimiter = 'Excel'
  } else {
    if (input.file && !countOnly && input.file.size > maxFileBytes) throw new Error('Use a file of 64 MiB or less for this tool.')
    const source = input.file ?? await inputText(input)
    const tail = typeof source === 'string' ? source.slice(-1) : await source.slice(-1).text()
    if ((typeof source === 'string' ? source.length : source.size) > 0) await new Promise<void>((resolve, reject) => {
      let lastRow: string[] | undefined
      Papa.parse<string[]>(source as File, {
        delimiter,
        skipEmptyLines: false,
        chunkSize: 1024 * 1024,
        chunk(results, parser) {
          try {
            const error = results.errors.find(issue => issue.code !== 'UndetectableDelimiter')
            if (error) throw new Error(error.message)
            delimiter = results.meta.delimiter
            for (const row of results.data) {
              if (lastRow) accept(lastRow)
              lastRow = row
            }
            if (input.file) progress?.(`${count.toLocaleString()} data rows read`)
          } catch (error) { reject(error); parser.abort() }
        },
        complete: () => {
          try {
            if (lastRow && !(/[\r\n]/.test(tail) && lastRow.length === 1 && lastRow[0] === '')) accept(lastRow)
            resolve()
          } catch (error) { reject(error) }
        },
        error: reject,
      })
    })
  }
  const used = new Set<string>()
  headers = Array.from({ length: width }, (_, index) => {
    const base = headers[index]?.trim().replace(/^\uFEFF/, '') || `column_${index + 1}`
    let name = base
    for (let sequence = 2; used.has(name); sequence++) name = `${base}_${sequence}`
    used.add(name)
    return name
  })
  return { headers, rows, headerRows, count, skipped, delimiter }
}

export async function schema(input: Input, options: Options): Promise<Column[]> {
  if (isExcel(input) || /\.(csv|tsv)$/i.test(input.file?.name ?? '')) {
    return (await dataset(input, options, true)).headers.map(name => ({ name, type: '' }))
  }
  const text = (await inputText(input)).trim()
  if (!text) throw new Error('Enter a column list or select a schema file.')
  let columns: Column[]
  if (/^[\[{]/.test(text)) {
    const data = JSON.parse(text) as unknown
    if (Array.isArray(data)) {
      columns = data.map((value: unknown) => {
        if (typeof value === 'string') return { name: value, type: '' }
        if (value && typeof value === 'object' && 'name' in value && typeof value.name === 'string') {
          return { name: value.name, type: 'type' in value && typeof value.type === 'string' ? value.type : '' }
        }
        throw new Error('Use column names or objects with name and optional type properties.')
      })
    } else if (data && typeof data === 'object' && 'properties' in data && data.properties && typeof data.properties === 'object') {
      columns = Object.entries(data.properties).map(([name, value]) => ({ name, type: typeof value?.type === 'string' ? value.type : '' }))
    } else throw new Error('Use a JSON column array or a JSON Schema object with properties.')
  } else if (!text.includes('\n') && /[,\t;]/.test(text) && !text.includes(':')) {
    columns = (await dataset({ text }, { ...options, headers:'1' }, true)).headers.map(name => ({ name, type:'' }))
  } else {
    columns = text.split(/\r?\n/).filter(line => line.trim()).map(line => {
      const [name, ...type] = line.split(':')
      return { name: name.trim(), type: type.join(':').trim() }
    })
  }
  columns = columns.map(column => ({ name: column.name.trim(), type: column.type.trim() }))
  if (!columns.length || columns.some(column => !column.name)) throw new Error('Every schema column needs a name.')
  if (new Set(columns.map(column => column.name)).size !== columns.length) throw new Error('Column names must be unique.')
  return columns
}
