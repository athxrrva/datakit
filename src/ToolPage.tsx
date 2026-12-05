import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, ChevronDown, Clipboard, Download, FileUp, FlaskConical, LockKeyhole, Play, RotateCcw, Star } from 'lucide-react'
import type { Tool } from './registry'
import type { Input, Options } from './engines/files'
import type { Result } from './engines/process'
import type { MappingReport } from './engines/matching'

const empty: Input = { text:'' }
const dialects = [['snowflake','Snowflake'],['tsql','SQL Server (T-SQL)'],['spark','Databricks SQL']]
const binary = [['no','No'],['yes','Yes']]
const defaults: Options = { headers:'1', delimiter:'', blanks:'skip', case:'upper', naming:'snake', dialect:'snowflake', indent:'2', literal:'text', threshold:'70', trim:'yes', nulls:'distinct', dates:'no', types:'no', tolerance:'0', markers:'null', separator:'.', separators:'_- .' }
const datasetTools = new Set(['row-counter','column-counter','dataset-comparison','duplicate-finder','null-analyzer','csv-to-json'])
const sheetTools = new Set(['schema-mapper','schema-comparison','sql-create'])

function processingWorker() {
  return new Worker(new URL('./processing.worker.ts', import.meta.url), { type:'module' })
}

function InputPanel({ label, input, onChange, formats }: { label: string; input: Input; onChange: (value:Input) => void; formats: readonly string[] }) {
  const [sheets, setSheets] = useState<string[]>([])
  const [fileError, setFileError] = useState('')
  const picker = useRef<HTMLInputElement>(null)
  const file = input.file
  useEffect(() => {
    setSheets([])
    setFileError('')
    if (!file || !/\.xlsx$/i.test(file.name)) return
    const worker = processingWorker()
    worker.onmessage = ({ data }) => {
      if (data.error) setFileError(data.error)
      else setSheets(data.sheets)
      worker.terminate()
    }
    worker.onerror = () => { setFileError('Unable to read worksheets.'); worker.terminate() }
    worker.postMessage({ sheetInput:{ text:'', file } })
    return () => worker.terminate()
  }, [file])
  return <section className="work-panel">
    <div className="panel-heading"><h2>{label}</h2><span>{formats.join(' · ')}</span></div>
    {file ? <div className="selected-file"><FileUp size={22}/><strong>{file.name}</strong><span>{(file.size / 1024).toLocaleString(undefined,{ maximumFractionDigits:1 })} KiB</span>
      {sheets.length > 0 && <label>Worksheet <select value={input.sheet ?? sheets[0]} onChange={event => onChange({ ...input,sheet:event.target.value })}>{sheets.map(sheet => <option key={sheet}>{sheet}</option>)}</select></label>}
      {fileError && <p role="alert">{fileError}</p>}
      <button className="button" onClick={() => onChange(empty)}>Remove file</button>
    </div> : <textarea className="editor" aria-label={label} value={input.text} placeholder="Paste your data here…" spellCheck={false} onChange={event => onChange({ text:event.target.value })}/>}
    <div className="panel-footer"><input ref={picker} type="file" hidden accept={formats.map(format => '.' + format.toLowerCase()).join(',')} onChange={event => {
      const selected = event.target.files?.[0]
      if (selected) onChange({ text:'', file:selected })
      event.target.value = ''
    }}/><button className="button" onClick={() => picker.current?.click()}><FileUp size={15}/> Choose file</button><span>{file ? 'Read locally' : `${input.text.length.toLocaleString()} characters`}</span></div>
  </section>
}

function exportFile(name: string, data: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}

function mappingRows(report: MappingReport) {
  return report.rows.map(({ source,target,status,score }) => ({ source,target,status,score }))
}
const mappingJSON = (report: MappingReport) => JSON.stringify({ mappings:mappingRows(report), unmatchedTargets:report.targets.filter(target => !report.rows.some(row => row.target === target)) }, null, 2)
const safeCell = (value: unknown) => {
  const text = String(value ?? '')
  return /^[\s\u0000-\u001f]*[=+\-@]|^[\t\r\n]/u.test(text) ? "'" + text : text
}

async function exportMapping(report: MappingReport, format: string, dialect: string) {
  const rows = mappingRows(report)
  const unmatched = report.targets.filter(target => !rows.some(row => row.target === target))
  if (format === 'json') return exportFile('column-mapping.json', mappingJSON(report), 'application/json')
  const table: (string|number|null)[][] = [['source','target','status','similarity'], ...rows.map(row => [row.source,row.target,row.status,row.score]), ...unmatched.map(target => ['',target,'Unmatched target',null])]
  if (format === 'csv') {
    const { default: Papa } = await import('papaparse')
    return exportFile('column-mapping.csv', Papa.unparse(table.map(row => row.map(safeCell))), 'text/csv;charset=utf-8')
  }
  if (format === 'xlsx') {
    const data = await new Promise<ArrayBuffer>((resolve, reject) => {
      const worker = processingWorker()
      worker.onmessage = ({ data }) => {
        worker.terminate()
        if (data.error) reject(new Error(data.error))
        else resolve(data.buffer)
      }
      worker.onerror = () => { worker.terminate(); reject(new Error('Excel export failed.')) }
      worker.postMessage({ exportRows:table })
    })
    return exportFile('column-mapping.xlsx', data, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  }
  const accepted = rows.filter(row => row.target)
  if (!accepted.length) throw new Error('Assign at least one target column before generating code.')
  if (rows.some(row => row.status === 'Review' || row.status === 'Suggested')) throw new Error('Confirm or skip suggested and ambiguous mappings before generating code.')
  if (format === 'sql') {
    const { quoteIdentifier } = await import('./engines/process')
    return exportFile('column-mapping.sql', 'SELECT\n' + accepted.map(row => `  ${quoteIdentifier(row.source,dialect)} AS ${quoteIdentifier(row.target,dialect)}`).join(',\n') + '\nFROM ' + quoteIdentifier('source_table',dialect) + ';\n', 'text/plain')
  }
  const quote = (value: string) => JSON.stringify(value).replace(/[\u2028\u2029]/g, char => char === '\u2028' ? '\\u2028' : '\\u2029')
  return exportFile('column-mapping.py', 'from pyspark.sql import functions as F\n\nmapped = source.select(\n' + accepted.map(row => '    F.col(' + quote('`' + row.source.replaceAll('`','``') + '`') + ').alias(' + quote(row.target) + ')').join(',\n') + '\n)\n', 'text/plain')
}

export default function ToolPage({ tool, starred, onFavorite }: { tool:Tool; starred:boolean; onFavorite:() => void }) {
  const [source, setSource] = useState<Input>(empty)
  const [target, setTarget] = useState<Input>(empty)
  const [options, setOptions] = useState(defaults)
  const [output, setOutput] = useState<Result>()
  const [duration, setDuration] = useState(0)
  const [pending, setPending] = useState(false)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [format, setFormat] = useState('json')
  const worker = useRef<Worker>(null)
  const twoInputs = 'secondary' in tool
  const id = tool.id
  const mapping = output?.mapping
  useEffect(() => () => worker.current?.terminate(), [])

  function invalidate() {
    worker.current?.terminate(); worker.current = null
    setPending(false); setProgress(''); setOutput(undefined); setError(''); setNotice('')
  }
  function run() {
    invalidate()
    const process = processingWorker()
    worker.current = process
    setPending(true)
    setProgress('Processing in your browser…')
    process.onmessage = ({ data }) => {
      if (data.progress) { setProgress(data.progress); return }
      if (data.error) setError(data.error)
      if (data.result) { setOutput(data.result); setDuration(data.duration) }
      setPending(false)
      process.terminate()
      worker.current = null
    }
    process.onerror = () => { setError('The processing worker stopped. Try a smaller input.'); setPending(false); process.terminate(); worker.current = null }
    process.postMessage({ job:{ id, source, target, options } })
  }
  const change = (key:string,value:string) => { invalidate(); setOptions(previous => ({ ...previous, [key]:value })) }
  const select = (name:string,key:string,values:string[][]) => <label key={key}>{name}<select value={options[key] ?? ''} onChange={event => change(key,event.target.value)}>{values.map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label>
  const field = (name:string,key:string,placeholder = '', type = 'text') => <label key={key}>{name}<input type={type} value={options[key] ?? ''} placeholder={placeholder} onChange={event => change(key,event.target.value)}/></label>
  const config: ReactNode[] = []
  if (datasetTools.has(id) || sheetTools.has(id)) config.push(field('Header rows','headers','','number'),select('Delimiter','delimiter',[['','Auto-detect'],[',','Comma'],['tab','Tab'],[';','Semicolon'],['|','Pipe']]),select('Blank rows','blanks',[['skip','Skip'],['keep','Keep']]))
  if (id === 'text-case') config.push(select('Convert to','case',[['upper','UPPERCASE'],['lower','lowercase']]))
  if (id === 'naming-converter') config.push(select('Naming convention','naming',[['snake','snake_case'],['camel','camelCase'],['pascal','PascalCase'],['kebab','kebab-case'],['title','Title Case']]))
  if (id === 'schema-mapper') config.push(field('Similarity threshold (0–100)','threshold','','number'),field('Ignored separators','separators'),field('Synonyms','synonyms','vendor=supplier'),select('Consider data types','types',binary),select('SQL export dialect','dialect',dialects))
  if (id === 'dataset-comparison' || id === 'duplicate-finder') config.push(field('Key columns','keys',id === 'dataset-comparison' ? 'Defaults to first column' : 'Defaults to all columns'),select('Whitespace','trim',[['yes','Trim edges'],['no','Preserve']]),select('Case sensitivity','case',[['upper','Case-sensitive'],['ignore','Ignore case']]),select('Missing values','nulls',[['distinct','Keep distinct'],['empty','Treat as blank']]))
  if (id === 'dataset-comparison') config.push(field('Excluded columns','exclude','Columns separated by commas'),field('Numeric tolerance','tolerance','','number'),select('Normalize ISO dates','dates',binary))
  if (id === 'null-analyzer') config.push(field('Additional null markers','markers','null, N/A'))
  if (id === 'sql-formatter' || id === 'sql-create' || id === 'sql-in') config.push(select('SQL dialect','dialect',dialects))
  if (id === 'sql-formatter' || id === 'json-formatter') config.push(select('Indentation','indent',[['2','2 spaces'],['4','4 spaces'],...(id === 'json-formatter' ? [['0','Compact']] : [])]))
  if (id === 'sql-in') config.push(select('Value type','literal',[['text','Text'],['number','Numeric']]))
  if (id === 'sql-create') config.push(field('Table name','table','suppliers'))
  if (id === 'json-flattener') config.push(field('Path separator','separator'))

  function updateMapping(index:number, target:string) {
    if (!output || !mapping) return
    setOutput({ ...output,mapping:{ ...mapping,rows:mapping.rows.map((row,i) => i === index ? { ...row,target,score:target === row.target ? row.score : null,status:target ? 'Manual' : 'Unmatched' } : row) } })
    setNotice(''); setError('')
  }
  const outputText = mapping ? mappingJSON(mapping) : output?.text ?? ''
  async function copy() {
    try { await navigator.clipboard.writeText(outputText); setNotice('Copied to clipboard.') }
    catch { setError('Clipboard access was unavailable. Select the result or download it instead.') }
  }
  async function download() {
    if (!output) return
    try {
      if (mapping) await exportMapping(mapping,format,options.dialect)
      else exportFile(`${tool.id}.${output.ext}`, output.text, output.ext === 'json' ? 'application/json' : 'text/plain;charset=utf-8')
    } catch (issue) { setError(issue instanceof Error ? issue.message : 'The export failed.') }
  }

  return <div className="tool-page">
    <a className="back-link" href="#/"><ArrowLeft size={15}/> All tools</a>
    <div className={`tool-title tone-${tool.category}`}><span className="tool-icon"><tool.icon size={22}/></span><div><h1>{tool.name}</h1><p>{tool.description}</p></div><button className={'icon-button title-star' + (starred ? ' starred' : '')} aria-label="Favourite tool" aria-pressed={starred} onClick={onFavorite}><Star size={19}/></button></div>
    <div className="tool-actions">
      <button className="button" onClick={() => { invalidate(); setSource({ text:tool.sample }); setTarget({ text:twoInputs ? tool.secondary : '' }); setOptions(defaults) }}><FlaskConical size={16}/> Load sample data</button>
      <button className="button" onClick={() => { invalidate(); setSource(empty); setTarget(empty); setOptions(defaults) }}><RotateCcw size={15}/> Clear</button>
      <span className="action-spacer"/>
      {pending ? <button className="button" onClick={invalidate}>Cancel</button> : <button className="button primary" onClick={run}><Play size={15}/> Run tool</button>}
    </div>
    {config.length > 0 && <details className="tool-options" open><summary>Configuration <ChevronDown size={16}/></summary><div className="options-grid">{config}</div></details>}
    <div className="work-grid">
      <InputPanel label={twoInputs ? 'Source input' : 'Input'} input={source} formats={tool.formats} onChange={value => { invalidate(); setSource(value) }}/>
      {twoInputs && <InputPanel label="Target input" input={target} formats={tool.formats} onChange={value => { invalidate(); setTarget(value) }}/>}
      {!twoInputs && <section className="work-panel"><div className="panel-heading"><h2>Output</h2><span>{output?.ext.toUpperCase()}</span></div>{output ? <pre className="editor result-editor">{outputText.length > 160_000 ? outputText.slice(0,160_000) + '\n\n[Preview truncated. Download for the full result.]' : outputText}</pre> : <div className="output-empty">{pending ? progress : 'Your results will appear here.'}</div>}<div className="panel-footer"><button className="button" disabled={!output} onClick={copy}><Clipboard size={15}/> Copy</button><button className="button" disabled={!output} onClick={download}><Download size={15}/> Download</button></div></section>}
    </div>
    {pending && <p role="status" className="status"><span className="spinner"/>{progress}</p>}
    {error && <p role="alert" className="error">{error}</p>}
    {output && <div className="stats" aria-label="Processing statistics">{(mapping ? output.stats.filter(([label]) => label !== 'Needs review').concat([['Needs review',mapping.rows.filter(row => row.status === 'Review' || row.status === 'Suggested').length]]) : output.stats).map(([label,value]) => <div key={label}><span>{label}</span><strong>{typeof value === 'number' ? value.toLocaleString() : value}</strong></div>)}<div><span>Processing time</span><strong>{duration.toFixed(1)} ms</strong></div></div>}
    {twoInputs && output && <section className="work-panel wide-result"><div className="panel-heading"><h2>Results</h2><span>{mapping ? 'Column mapping' : 'Reconciliation report'}</span></div>
      {mapping ? <><p className="mapping-help">Similarity measures how closely names match. Review suggestions and confirm or skip ambiguous assignments before exporting code.</p><div className="table-scroll"><table><thead><tr><th>Source column</th><th>Target column</th><th>Similarity</th><th>Status</th></tr></thead><tbody>{mapping.rows.map((row,index) => <tr key={row.source}><td>{row.source}</td><td><select aria-label={'Target for '+row.source} value={row.target} onChange={event => updateMapping(index,event.target.value)}><option value="">Unassigned</option>{mapping.targets.map(target => <option key={target} disabled={mapping.rows.some((item,i) => i !== index && item.target === target)}>{target}</option>)}</select>{row.status === 'Suggested' && <button className="button compact-button" onClick={() => updateMapping(index,row.target)}>Confirm</button>}{row.status === 'Review' && <button className="button compact-button" onClick={() => updateMapping(index,'')}>Skip</button>}{row.status === 'Review' && row.alternatives.length > 0 && <small className="candidate-list">Candidates: {row.alternatives.join(', ')}</small>}</td><td>{row.score ?? '—'}</td><td>{row.status}</td></tr>)}</tbody></table></div><p className="mapping-help">Unmatched targets: {mapping.targets.filter(target => !mapping.rows.some(row => row.target === target)).join(', ') || 'None'}</p></> : <pre className="editor result-editor">{outputText.length > 160_000 ? outputText.slice(0,160_000) + '\n\n[Preview truncated. Download for the full report.]' : outputText}</pre>}
      <div className="panel-footer"><button className="button" onClick={copy}><Clipboard size={15}/> Copy JSON</button>{mapping && <select aria-label="Export format" value={format} onChange={event => setFormat(event.target.value)}><option value="json">JSON</option><option value="csv">CSV</option><option value="xlsx">Excel</option><option value="sql">SQL SELECT</option><option value="py">PySpark</option></select>}<button className="button" onClick={download}><Download size={15}/> Download</button></div>
    </section>}
    {notice && <p className="status" role="status">{notice}</p>}
    <details className="tool-options help"><summary>Help & examples <ChevronDown size={16}/></summary><p>Use Load sample data to try this tool with synthetic input. Supported files: {tool.formats.join(', ')}.</p>
      {sheetTools.has(id) && <p>Paste one name or <code>name: type</code> per line, or upload a spreadsheet or JSON schema. For a workbook, choose the worksheet containing the column headers.</p>}
      {datasetTools.has(id) && <p>The last configured header row supplies the column names. Blank rows are skipped by default. Short rows keep missing fields separate from empty text.</p>}
      {(id === 'dataset-comparison' || id === 'duplicate-finder') && <p>Use comma-separated names such as <code>supplier_id,material_code</code> for a composite key. Reconciliation lists duplicate keys and rows with missing keys separately.</p>}
      {id === 'sql-create' && <p>Use logical types such as <code>integer</code>, <code>string</code>, <code>decimal(12,2)</code>, or <code>timestamp</code>. Check the generated statement before using it in your environment.</p>}
    </details>
    <a className="tool-privacy" href="#/privacy"><LockKeyhole size={13}/> Processed locally in your browser</a>
  </div>
}
