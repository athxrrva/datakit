import type { Column, Options } from './files'

export function words(value: string) {
  return value.replace(/(\p{Lu}+)(\p{Lu}\p{Ll})/gu, '$1 $2').replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, '$1 $2').split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(part => part.toLowerCase())
}

function distance(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 0; i < a.length; i++) {
    const next = [i + 1]
    for (let j = 0; j < b.length; j++) next.push(Math.min(next[j] + 1, row[j + 1] + 1, row[j] + Number(a[i] !== b[j])))
    row = next
  }
  return row[b.length]
}

export type Mapping = { source: string; target: string; score: number | null; status: 'Exact'|'Suggested'|'Review'|'Unmatched'|'Manual'; alternatives: string[] }
export type MappingReport = { rows: Mapping[]; targets: string[] }

export function mapColumns(source: Column[], target: Column[], options: Options): MappingReport {
  if (source.length * target.length > 250_000) throw new Error('Mapping supports up to 250,000 source–target column pairs.')
  const threshold = Number(options.threshold ?? 70)
  if (!Number.isFinite(threshold) || threshold < 0 || threshold > 100) throw new Error('Enter a similarity threshold from 0 to 100.')
  const synonyms = new Map(Object.entries({ identifier:'id', dt:'date', cd:'code', nm:'name', desc:'description', qty:'quantity', amt:'amount', num:'number', ts:'timestamp' }))
  for (const entry of (options.synonyms ?? '').split(/[,\n]/).filter(item => item.trim())) {
    const [from, to, extra] = entry.toLowerCase().split('=').map(part => part.trim())
    if (!from || !to || extra !== undefined) throw new Error('Enter synonyms as token=replacement.')
    synonyms.set(from, to)
  }
  const separators = options.separators ?? '_- .'
  const normalize = (value: string) => value.replace(/(\p{Lu}+)(\p{Lu}\p{Ll})/gu, '$1 $2').replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, '$1 $2')
    .split('').map(char => separators.includes(char) ? ' ' : char).join('').toLowerCase().split(/\s+/).filter(Boolean).map(token => synonyms.get(token) ?? token)
  const prepared = target.map(column => ({ ...column, tokens: normalize(column.name) }))
  const proposals: Mapping[] = source.map(column => {
    const tokens = normalize(column.name)
    const normalized = tokens.join('')
    const candidates = prepared.map(candidate => {
      const exact = column.name.toLowerCase() === candidate.name.toLowerCase()
      const other = candidate.tokens.join('')
      const edit = 1 - distance(normalized, other) / Math.max(normalized.length, other.length, 1)
      const union = new Set([...tokens, ...candidate.tokens])
      const overlap = [...new Set(tokens)].filter(token => candidate.tokens.includes(token)).length / Math.max(1, union.size)
      const score = exact ? 100 : normalized === other ? 99 : 100 * (edit * 0.7 + overlap * 0.3)
      const penalty = !exact && options.types === 'yes' && column.type && candidate.type && column.type.toLowerCase() !== candidate.type.toLowerCase() ? 15 : 0
      return { name:candidate.name, exact, score:Math.round(Math.max(0, score - penalty)) }
    }).filter(candidate => candidate.score >= threshold).sort((a,b) => b.score - a.score)
    const best = candidates[0]
    const ambiguous = best && candidates[1] && best.score - candidates[1].score <= (best.exact ? 0 : 4)
    return { source:column.name, target:best && !ambiguous ? best.name : '', score:best?.score ?? null, status:ambiguous ? 'Review' : best?.exact ? 'Exact' : best ? 'Suggested' : 'Unmatched', alternatives:candidates.slice(0, 4).map(candidate => candidate.name) }
  })
  const claims = new Map<string, Mapping[]>()
  for (const row of proposals) if (row.target) claims.set(row.target, [...(claims.get(row.target) ?? []), row])
  for (const group of claims.values()) {
    if (group.length <= 1) continue
    const exact = group.filter(row => row.status === 'Exact')
    for (const row of group) if (exact.length !== 1 || row !== exact[0]) { row.target = ''; row.status = 'Review' }
  }
  return { rows:proposals, targets:target.map(column => column.name) }
}
