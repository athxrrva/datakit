import { Binary, Braces, CalendarDays, Columns3, Database, FileCode2, FileJson, FileSpreadsheet, Files, GitCompareArrows, Layers, ListFilter, ListTree, Rows3, ScanLine, ShieldCheck, Table2, Terminal, Type, Workflow } from 'lucide-react'

export const categories = [
  { id: 'file', name: 'File utilities', icon: Files },
  { id: 'text', name: 'Text utilities', icon: Type },
  { id: 'compare', name: 'Data comparison', icon: GitCompareArrows },
  { id: 'sql', name: 'SQL utilities', icon: Database },
  { id: 'json', name: 'JSON & API', icon: Braces },
  { id: 'quality', name: 'Data quality', icon: ShieldCheck },
  { id: 'transform', name: 'Data transformation', icon: Workflow },
  { id: 'date', name: 'Date & time', icon: CalendarDays },
  { id: 'developer', name: 'Developer utilities', icon: Terminal },
  { id: 'cloud', name: 'Cloud & ETL', icon: Layers },
] as const

const csv = 'supplier_id,supplier_name,material_code,created_date\n101,Lakewood Supply,M-104,2026-01-12\n102,Northline Parts,,2026-01-13\n103,Evergreen Metals,M-218,2026-01-14'
const schema = 'supplier_id: integer\nsupplier_name: string\nmaterial_code: string\ncreated_date: date\npurchase_order_id: integer'
const targetSchema = 'CreatedDate: date\nPurchaseOrderID: integer\nMaterialCode: string\nSupplierID: integer\nSupplierName: string'
const json = '[{"id":101,"supplier":{"name":"Lakewood Supply","country":"US"}},{"id":102,"supplier":{"name":"Northline Parts","country":"CA"}}]'
export const tools = [
  { id:'row-counter', name:'Row Counter', description:'Count data rows in CSV and Excel files, with or without headers.', category:'file', icon:Rows3, formats:['CSV','TSV','TXT','XLSX'], sample:csv, keywords:'record count spreadsheet' },
  { id:'column-counter', name:'Column Counter', description:'Count columns and inspect their names in a dataset.', category:'file', icon:Columns3, formats:['CSV','TSV','TXT','XLSX'], sample:csv, keywords:'fields headers width' },
  { id:'text-case', name:'Text Case Converter', description:'Convert text to uppercase or lowercase in one step.', category:'text', icon:Type, formats:['TXT'], sample:'Supplier Name\nMaterial Code\nPurchase Order ID', keywords:'upper lower capitalization' },
  { id:'naming-converter', name:'Naming Convention Converter', description:'Convert column names between snake_case, camelCase and more.', category:'text', icon:Binary, formats:['TXT'], sample:'supplier_id\nMaterialCode\nPurchase Order ID', keywords:'pascal kebab column case' },
  { id:'schema-mapper', name:'Source-to-Target Mapper', description:'Match columns across schemas using configurable similarity rules.', category:'compare', icon:Workflow, formats:['CSV','TSV','TXT','XLSX','JSON'], sample:schema, secondary:targetSchema, keywords:'fuzzy mapping aliases pyspark' },
  { id:'schema-comparison', name:'Schema Comparison', description:'Spot added, removed and changed columns between schemas.', category:'compare', icon:Table2, formats:['CSV','TSV','TXT','XLSX','JSON'], sample:schema, secondary:schema.replace('integer','string')+'\nlast_updated: date', keywords:'schema diff types' },
  { id:'dataset-comparison', name:'Dataset Comparison', description:'Reconcile two datasets by key and inspect field-level differences.', category:'compare', icon:GitCompareArrows, formats:['CSV','TSV','TXT','XLSX'], sample:csv, secondary:csv.replace('Northline Parts','Northline Components').replace('103,Evergreen Metals,M-218,2026-01-14','104,Juniper Trading,M-230,2026-01-15'), keywords:'reconciliation composite key diff' },
  { id:'duplicate-finder', name:'Duplicate Record Finder', description:'Find repeated records or duplicate values across selected keys.', category:'compare', icon:ScanLine, formats:['CSV','TSV','TXT','XLSX'], sample:csv+'\n101,Lakewood Supply,M-104,2026-01-12', keywords:'duplicate dedup primary key' },
  { id:'null-analyzer', name:'Null Value Analyzer', description:'Profile missing values and completeness across columns.', category:'quality', icon:ListFilter, formats:['CSV','TSV','TXT','XLSX'], sample:csv, keywords:'null blank empty quality' },
  { id:'sql-formatter', name:'SQL Formatter', description:'Format SQL for Snowflake, Databricks and SQL Server.', category:'sql', icon:FileCode2, formats:['SQL','TXT'], sample:"select supplier_id,supplier_name from suppliers where status='active' order by supplier_id", keywords:'pretty print tsql dialect' },
  { id:'sql-in', name:'SQL IN Clause Generator', description:'Turn a list of values into a SQL-ready IN clause.', category:'sql', icon:Database, formats:['TXT'], sample:"Lakewood Supply\nNorthline Parts\nO'Brien Metals", keywords:'filter unique literals' },
  { id:'sql-create', name:'SQL CREATE TABLE Generator', description:'Generate a CREATE TABLE statement from a column schema.', category:'sql', icon:ListTree, formats:['TXT','CSV','TSV','XLSX','JSON'], sample:schema, keywords:'ddl types snowflake databricks tsql' },
  { id:'json-formatter', name:'JSON Formatter & Validator', description:'Validate JSON and format it with consistent indentation.', category:'json', icon:Braces, formats:['JSON','TXT'], sample:json, keywords:'pretty print parse minify' },
  { id:'json-flattener', name:'JSON Flattener', description:'Flatten nested objects and arrays into path-keyed records.', category:'json', icon:FileJson, formats:['JSON','TXT'], sample:json, keywords:'nested json path objects arrays' },
  { id:'csv-to-json', name:'CSV to JSON Converter', description:'Convert tabular records into structured JSON objects.', category:'json', icon:FileSpreadsheet, formats:['CSV','TSV','TXT','XLSX'], sample:csv, keywords:'transform convert spreadsheet records' },
] as const

export type Tool = typeof tools[number]
export type ToolId = Tool['id']
export const registry = tools.map(tool => ({ ...tool, route: '#/tool/' + tool.id, status: 'available' as const, component: () => import('./ToolPage') }))
export const featuredIds: ToolId[] = ['schema-mapper','dataset-comparison','sql-formatter','json-formatter']
