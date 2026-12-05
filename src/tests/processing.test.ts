import { describe, expect, it } from 'vitest'
import { tools } from '../registry'
import { dataset } from '../engines/files'
import { mapColumns } from '../engines/matching'
import { processJob, quoteIdentifier } from '../engines/process'
import { reconcile } from '../engines/reconcile'

describe('tool registry', () => {
  it.each(tools.map(tool => [tool.name, tool] as const))('runs the synthetic sample for %s', async (_, tool) => {
    const output = await processJob({ id:tool.id,source:{ text:tool.sample },target:{ text:'secondary' in tool ? tool.secondary : '' },options:{} })
    expect(output.text.length).toBeGreaterThan(0)
    expect(output.ext).toMatch(/^(json|txt|sql)$/)
  })
})

describe('tabular inputs', () => {
  it('reads BOMs, embedded newlines, short records and duplicate column names', async () => {
    const data = await dataset({ text:'\uFEFFid,name,name\r\n1,"a\r\nb",c\r\n\r\n2,d' }, {})
    expect(data.headers).toEqual(['id','name','name_2'])
    expect(data.rows).toEqual([['1','a\r\nb','c'],['2','d']])
    expect(data.skipped).toBe(1)
  })
  it('supports headerless data, empty text and multiple header rows', async () => {
    expect((await dataset({ text:'' }, {})).count).toBe(0)
    expect((await dataset({ text:'1;2\n3;4' }, { headers:'0',delimiter:';' })).headers).toEqual(['column_1','column_2'])
    const data = await dataset({ text:'title\nname\nA' }, { headers:'2' })
    expect([data.count,data.headerRows]).toEqual([1,2])
  })
  it('rejects quoted-field errors and unexpected extra columns', async () => {
    await expect(dataset({ text:'a,b\n1,"two' }, {})).rejects.toThrow()
    await expect(dataset({ text:'a,b\n1,2,3' }, { delimiter:',' })).rejects.toThrow(/row 1/i)
  })
})

describe('mapping and reconciliation', () => {
  const columns = (...names: string[]) => names.map(name => ({ name,type:'' }))
  it('normalizes acronyms and abbreviations and reserves exact targets', () => {
    const report = mapColumns(columns('vendor_identifier','created_dt','vendor_id','material_cd'), columns('CreatedDate','vendor_id','MaterialCode'),{})
    expect(report.rows.map(row => [row.target,row.status])).toEqual([['','Review'],['CreatedDate','Suggested'],['vendor_id','Exact'],['MaterialCode','Suggested']])
  })
  it('flags ambiguous scores and enables custom synonyms', () => {
    expect(mapColumns(columns('vendor_id'), columns('SupplierID','supplier_id'), { synonyms:'vendor=supplier' }).rows[0].status).toBe('Review')
  })
  it('reports missing and invalid keys and compares eligible rows using tolerances', async () => {
    const a = await dataset({ text:'id,region,amount,name\n1,US,2.000,A\n1,CA,3.000,B\n2,US,4,C\n2,US,5,C\n,US,1,D\n3,US,1,E' }, {})
    const b = await dataset({ text:'id,region,amount,name\n1,US,2.005,a\n1,CA,4,B\n2,US,4,C\n4,US,1,E' }, {})
    const report = reconcile(a,b,{ keys:'id, region', tolerance:'0.01',case:'ignore' })
    expect(report).toMatchObject({ matched:2, identical:1, changed:1, nullSourceKeyRows:[5], missingInTarget:[{key:['3','us'],rows:[6]}],missingInSource:[{key:['4','us'],rows:[4]}],duplicateSourceKeys:[{key:['2','us'],rows:[3,4]}] })
  })
})

describe('exports', () => {
  it('quotes SQL identifiers for each dialect', () => {
    expect(quoteIdentifier('a]b','tsql')).toBe('[a]]b]')
    expect(quoteIdentifier('a"b')).toBe('"a""b"')
    expect(quoteIdentifier('a`b','spark')).toBe('`a``b`')
  })
  it('validates JSON and retains keys with special meanings as data', async () => {
    await expect(processJob({ id:'json-formatter',source:{text:'{'},target:{text:''},options:{} })).rejects.toThrow()
    const value = await processJob({ id:'json-flattener',source:{text:'{"__proto__":{"ok":true},"a.b":1,"a":{"b":2}}'},target:{text:''},options:{} })
    expect(JSON.parse(value.text)).toEqual({ '__proto__.ok':true,'a.b':2,'a\\.b':1 })
  })
})
