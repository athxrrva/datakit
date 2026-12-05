import { dataset, inputText, schema, type Input, type Options } from './files'
import { mapColumns, words, type MappingReport } from './matching'
import { findDuplicates, reconcile } from './reconcile'
import type { ToolId } from '../registry'

export type Result = { text: string; ext: string; stats: [string, string | number][]; mapping?: MappingReport }
export type Job = { id: ToolId; source: Input; target: Input; options: Options }
const result = (text: string, ext: string, stats: Result['stats'] = []): Result => ({ text, ext, stats })
const jsonResult = (value: unknown, stats?: Result['stats']) => result(JSON.stringify(value, null, 2), 'json', stats)

export function quoteIdentifier(value: string, dialect = 'snowflake') {
  if (!value.trim() || /[\u0000-\u001f]/.test(value)) throw new Error('SQL identifiers must be non-empty and cannot contain control characters.')
  if (dialect === 'tsql') return '[' + value.replaceAll(']', ']]') + ']'
  const quote = dialect === 'spark' ? '`' : '"'
  return quote + value.replaceAll(quote, quote + quote) + quote
}

function sqlType(type: string, dialect: string) {
  const requested = type.toUpperCase().replace(/\s+/g, '')
  if (!requested || /^(STRING|TEXT)$/.test(requested)) return dialect === 'tsql' ? 'NVARCHAR(255)' : dialect === 'spark' ? 'STRING' : 'VARCHAR'
  if (requested === 'BOOLEAN') return dialect === 'tsql' ? 'BIT' : 'BOOLEAN'
  if (requested === 'TIMESTAMP') return dialect === 'tsql' ? 'DATETIME2' : dialect === 'spark' ? 'TIMESTAMP' : 'TIMESTAMP_NTZ'
  if (requested === 'INTEGER') return 'INT'
  if (/^(INT|BIGINT|SMALLINT|DATE|FLOAT|DOUBLE|REAL|BINARY)$/.test(requested)) {
    if (requested === 'DOUBLE') return dialect === 'tsql' ? 'FLOAT' : 'DOUBLE'
    if (requested === 'BINARY' && dialect === 'tsql') return 'VARBINARY(MAX)'
    return requested
  }
  if (requested === 'DECIMAL' || requested === 'NUMERIC') return 'DECIMAL(18, 4)'
  const decimal = /^(DECIMAL|NUMERIC)\((\d+)(?:,(\d+))?\)$/.exec(requested)
  if (decimal) {
    const precision = Number(decimal[2])
    const scale = Number(decimal[3] ?? 0)
    if (precision < 1 || precision > 38 || scale > precision) throw new Error('Decimal precision must be 1–38 and scale must not exceed precision.')
    return `DECIMAL(${precision}, ${scale})`
  }
  const sized = /^(VARCHAR|NVARCHAR|CHAR|NCHAR)\((\d+)\)$/.exec(requested)
  if (sized && Number(sized[2]) > 0) {
    if (dialect === 'spark') return 'STRING'
    if (dialect === 'tsql' && Number(sized[2]) > (sized[1].startsWith('N') ? 4000 : 8000)) throw new Error('The declared string length exceeds the SQL Server limit.')
    return `${dialect === 'snowflake' ? sized[1].replace(/^N/, '') : sized[1]}(${Number(sized[2])})`
  }
  throw new Error(`Unsupported column type: ${type}.`)
}

function flatten(value: unknown, separator: string) {
  if (!separator || /[\[\]\\]/.test(separator)) throw new Error('Use a non-empty separator without brackets or backslashes.')
  const output: Record<string, unknown> = Object.create(null)
  const pathSegment = (key: string) => key.replaceAll('\\', '\\\\').replaceAll(separator, '\\' + separator).replaceAll('[', '\\[').replaceAll(']', '\\]')
  function visit(node: unknown, path: string, depth: number) {
    if (depth > 200) throw new Error('JSON nesting exceeds 200 levels.')
    if (node !== null && typeof node === 'object' && Object.keys(node).length) {
      for (const [key, child] of Object.entries(node)) {
        const next = Array.isArray(node) ? `${path}[${key}]` : `${depth ? path + separator : ''}${pathSegment(key)}`
        visit(child, next, depth + 1)
      }
      return
    }
    output[depth ? path : '$'] = node
  }
  visit(value, '', 0)
  return output
}

export async function processJob({ id, source, target, options }: Job, progress?: (message: string) => void): Promise<Result> {
  if (!source.file && !source.text) throw new Error('Paste input or select a file to get started.')
  if (['schema-mapper','schema-comparison','sql-create'].some(tool => tool === id)) {
    const left = await schema(source, options)
    if (id === 'sql-create') {
      const dialect = options.dialect || 'snowflake'
      const table = (options.table || 'suppliers').split('.').map(name => quoteIdentifier(name.trim(), dialect)).join('.')
      return result(`CREATE TABLE ${table} (\n${left.map(column => `  ${quoteIdentifier(column.name, dialect)} ${sqlType(column.type, dialect)}`).join(',\n')}\n);`, 'sql', [['Columns',left.length]])
    }
    const right = await schema(target, options)
    if (id === 'schema-mapper') {
      const mapping = mapColumns(left, right, options)
      const rows = mapping.rows.map(({ alternatives, ...row }) => row)
      return { ...jsonResult(rows, [['Source columns',left.length],['Target columns',right.length],['Needs review',rows.filter(row => row.status === 'Review').length]]), mapping }
    }
    const rightNames = new Map(right.map(column => [column.name, column.type]))
    const leftNames = new Map(left.map(column => [column.name, column.type]))
    return jsonResult({
      removed:left.filter(column => !rightNames.has(column.name)),
      added:right.filter(column => !leftNames.has(column.name)),
      changed:left.filter(column => rightNames.has(column.name) && column.type.toLowerCase() !== rightNames.get(column.name)?.toLowerCase()).map(column => ({ name:column.name, source:column.type, target:rightNames.get(column.name) })),
    }, [['Source columns',left.length],['Target columns',right.length]])
  }
  if (['row-counter','column-counter','dataset-comparison','duplicate-finder','null-analyzer','csv-to-json'].some(tool => tool === id)) {
    const data = await dataset(source, options, id === 'row-counter' || id === 'column-counter', progress)
    if (id === 'row-counter') return jsonResult({ dataRows:data.count, headerRows:data.headerRows, skippedBlankRows:data.skipped, columns:data.headers.length }, [['Data rows',data.count],['Header rows',data.headerRows],['Blank rows skipped',data.skipped]])
    if (id === 'column-counter') return jsonResult({ columnCount:data.headers.length, columns:data.headers }, [['Columns',data.headers.length]])
    if (id === 'dataset-comparison') {
      if (!target.file && !target.text) throw new Error('Provide a target dataset to compare.')
      const report = reconcile(data, await dataset(target, options, false, progress), options)
      return jsonResult(report, [['Source rows',report.sourceRows],['Target rows',report.targetRows],['Matched by key',report.matched],['Changed',report.changed]])
    }
    if (id === 'duplicate-finder') {
      const groups = findDuplicates(data, options)
      return jsonResult(groups, [['Rows',data.count],['Duplicate groups',groups.length],['Repeated occurrences',groups.reduce((count, group) => count + group.rows.length - 1,0)]])
    }
    if (id === 'null-analyzer') {
      const markers = new Set((options.markers ?? 'null').split(',').map(value => value.trim().toLowerCase()))
      const total = data.count
      const profile = data.headers.map((column, index) => {
        const missing = data.rows.reduce((count, row) => {
          const value = row[index]?.trim().toLowerCase()
          return count + Number(!value || markers.has(value))
        },0)
        return { column, missing, present:total-missing, completenessPercent:total ? Math.round((total-missing)/total*10000)/100 : null }
      })
      return jsonResult(profile, [['Rows',total],['Columns',profile.length],['Missing cells',profile.reduce((count,column) => count+column.missing,0)]])
    }
    return jsonResult(data.rows.map(row => Object.fromEntries(data.headers.map((column,index) => [column,row[index] ?? null]))), [['Records',data.count],['Columns',data.headers.length]])
  }
  const text = await inputText(source)
  if (id === 'text-case') return result(options.case === 'lower' ? text.toLowerCase() : text.toUpperCase(), 'txt', [['Input characters',[...text].length]])
  if (id === 'naming-converter') {
    const lines = text.split(/\r?\n/)
    const capitalize = (word: string) => word.charAt(0).toUpperCase() + word.slice(1)
    return result(lines.map(line => {
      const parts = words(line)
      if (options.naming === 'camel') return (parts[0] || '') + parts.slice(1).map(capitalize).join('')
      if (options.naming === 'pascal') return parts.map(capitalize).join('')
      if (options.naming === 'kebab') return parts.join('-')
      if (options.naming === 'title') return parts.map(capitalize).join(' ')
      return parts.join('_')
    }).join('\n'), 'txt', [['Lines',lines.length]])
  }
  if (id === 'sql-formatter') {
    const { format } = await import('sql-formatter')
    const language = options.dialect === 'tsql' ? 'transactsql' : options.dialect === 'spark' ? 'spark' : 'snowflake'
    return result(format(text, { language, keywordCase: 'upper', tabWidth:Number(options.indent || 2) }), 'sql')
  }
  if (id === 'sql-in') {
    const values = [...new Set(text.split(/\r?\n/).map(value => value.trim()).filter(Boolean))]
    if (!values.length) throw new Error('Enter at least one value, one per line.')
    if (options.literal === 'number' && values.some(value => !/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(value))) throw new Error('Numeric mode accepts only numeric literals.')
    const literals = values.map(value => {
      if (options.literal === 'number') return value
      const escaped = (options.dialect === 'spark' || options.dialect !== 'tsql' ? value.replaceAll('\\', '\\\\') : value)
      return options.dialect === 'spark' ? "'" + escaped.replaceAll("'", "\\'") + "'" : (options.dialect === 'tsql' ? "N'" : "'") + escaped.replaceAll("'", "''") + "'"
    })
    return result(`IN (${literals.join(', ')})`, 'sql', [['Unique values',values.length]])
  }
  const value: unknown = JSON.parse(text)
  if (id === 'json-formatter') return result(JSON.stringify(value, null, Number(options.indent ?? 2)), 'json', [['Validation','Valid JSON']])
  if (id === 'json-flattener') return jsonResult(Array.isArray(value) ? value.map(record => flatten(record, options.separator ?? '.')) : flatten(value, options.separator ?? '.'), [['Records',Array.isArray(value) ? value.length : 1]])
  throw new Error('Unknown utility.')
}
