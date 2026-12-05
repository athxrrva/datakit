import type { Dataset, Options } from './files'

export function infer(values: string[]) {
  const present = values.filter(value => value.trim())
  if (!present.length) return 'empty'
  if (present.every(value => /^(true|false)$/i.test(value))) return 'boolean'
  if (present.every(value => /^[-+]?(0|[1-9]\d*)$/.test(value))) return 'integer'
  if (present.every(value => /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(value))) return 'decimal'
  if (present.every(value => /^\d{4}-\d{2}-\d{2}(T.*)?$/.test(value) && Number.isFinite(Date.parse(value)))) return 'date'
  return 'string'
}

export function selectColumns(headers: string[], requested: string) {
  const names = requested.split(',').map(name => name.trim()).filter(Boolean)
  const missing = names.filter(name => !headers.includes(name))
  if (missing.length) throw new Error(`Unknown columns: ${missing.join(', ')}.`)
  return names.length ? [...new Set(names)] : headers
}

export function normalize(value: string | undefined, options: Options): string | null {
  if (value === undefined) return options.nulls === 'empty' ? '' : null
  const trimmed = options.trim !== 'no' ? value.trim() : value
  if (options.nulls === 'empty' && /^null$/i.test(trimmed)) return ''
  if (options.dates === 'yes' && /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}.*(?:Z|[+-]\d\d:\d\d))?$/.test(trimmed) && Number.isFinite(Date.parse(trimmed))) return new Date(trimmed).toISOString()
  return options.case === 'ignore' ? trimmed.toLowerCase() : trimmed
}

function group(data: Dataset, columns: string[], options: Options, rejectNull: boolean) {
  const indexes = columns.map(name => data.headers.indexOf(name))
  const groups = new Map<string, number[]>()
  const nullRows: number[] = []
  data.rows.forEach((row, index) => {
    const values = indexes.map(column => normalize(row[column], options))
    if (rejectNull && values.some(value => value === null || value.trim() === '' || /^null$/i.test(value))) {
      nullRows.push(index + 1)
      return
    }
    const key = JSON.stringify(values)
    const group = groups.get(key)
    if (group) group.push(index + 1)
    else groups.set(key, [index + 1])
  })
  return { groups, nullRows }
}

function duplicates(groups: Map<string, number[]>) {
  return [...groups].filter(([, rows]) => rows.length > 1).map(([key, rows]) => ({ key:JSON.parse(key) as unknown[], rows }))
}
export function findDuplicates(data: Dataset, options: Options) {
  return duplicates(group(data, selectColumns(data.headers, options.keys ?? ''), options, false).groups)
}

export function reconcile(source: Dataset, target: Dataset, options: Options) {
  if (source.headers.length === 0 || target.headers.length === 0) throw new Error('Provide headers for both datasets.')
  const keys = selectColumns(source.headers, options.keys?.trim() || source.headers[0])
  selectColumns(target.headers, keys.join(','))
  const excluded = new Set((options.exclude ?? '').split(',').map(value => value.trim()).filter(Boolean))
  const columns = source.headers.filter(name => target.headers.includes(name) && !excluded.has(name) && !keys.includes(name))
  const tolerance = Number(options.tolerance ?? 0)
  if (!Number.isFinite(tolerance) || tolerance < 0) throw new Error('Numeric tolerance must be a non-negative number.')
  const left = group(source, keys, options, true)
  const right = group(target, keys, options, true)
  const missingInTarget = []
  const missingInSource = []
  const differences = []
  let matched = 0
  let identical = 0
  const comparisons = columns.map(column => ({ column, left:source.headers.indexOf(column), right:target.headers.indexOf(column) }))
  for (const [key, rows] of left.groups) {
    const other = right.groups.get(key)
    if (!other) { missingInTarget.push({ key:JSON.parse(key) as unknown[], rows }); continue }
    if (rows.length !== 1 || other.length !== 1) continue
    matched++
    const fields = []
    for (const column of comparisons) {
      const rawA = source.rows[rows[0]-1][column.left]
      const rawB = target.rows[other[0]-1][column.right]
      const a = normalize(rawA, options)
      const b = normalize(rawB, options)
      const numeric = (value: string | null) => value !== null && /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(value) && Number.isFinite(Number(value))
      if (a === b || (tolerance > 0 && numeric(a) && numeric(b) && Math.abs(Number(a)-Number(b)) <= tolerance)) continue
      fields.push({ column:column.column, source:rawA ?? null, target:rawB ?? null })
    }
    if (fields.length) differences.push({ key:JSON.parse(key) as unknown[], sourceRow:rows[0], targetRow:other[0], fields })
    else identical++
  }
  for (const [key, rows] of right.groups) if (!left.groups.has(key)) missingInSource.push({ key:JSON.parse(key) as unknown[], rows })
  const typeDifferences = comparisons.map(column => ({
    column:column.column, source:infer(source.rows.map(row => row[column.left] ?? '')), target:infer(target.rows.map(row => row[column.right] ?? '')),
  })).filter(row => row.source !== row.target)
  return {
    keys, sourceRows:source.rows.length, targetRows:target.rows.length, matched, identical, changed:differences.length,
    missingInSource, missingInTarget, differences, typeDifferences,
    sourceOnlyColumns:source.headers.filter(name => !target.headers.includes(name) && !excluded.has(name)),
    targetOnlyColumns:target.headers.filter(name => !source.headers.includes(name) && !excluded.has(name)),
    duplicateSourceKeys:duplicates(left.groups), duplicateTargetKeys:duplicates(right.groups), nullSourceKeyRows:left.nullRows, nullTargetKeyRows:right.nullRows,
  }
}
