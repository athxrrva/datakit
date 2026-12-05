import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, Bookmark, Clock3, Database, Grid2X2, History, Info, List, LockKeyhole, MessageSquare, Moon, PanelLeftClose, PanelLeftOpen, Search, ShieldCheck, SlidersHorizontal, Star, Sun, Unplug, X } from 'lucide-react'
import { categories, featuredIds, registry, type Tool, type ToolId } from './registry'

const ToolPage = lazy(registry[0].component)
const version = '0.1.1'
const searchShortcut = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'
const benefits = [
  { title: 'No repetitive prompting', description: 'Open a dedicated utility without restating the requirements.', icon: MessageSquare },
  { title: 'No cluttered conversations', description: 'Find the right tool without searching old chats.', icon: History },
  { title: 'Consistent results', description: 'Get the same output from the same inputs and settings.', icon: SlidersHorizontal },
  { title: 'Privacy by design', description: 'Files, schemas and datasets stay in your browser.', icon: ShieldCheck },
  { title: 'Always accessible', description: 'Bookmark DataKit and open it on any computer with a supported browser.', icon: Bookmark },
  { title: 'No AI dependency', description: 'Supported tasks run without API keys, subscriptions, token limits or model variability.', icon: Unplug },
]
const readRoute = () => window.location.hash.slice(1) || '/'
const routeTo = (path: string) => { window.location.hash = path }
function usePreference<T,>(key: string, initial: T) {
  const [value, set] = useState<T>(() => {
    try { const stored = localStorage.getItem('datakit:' + key); return stored ? JSON.parse(stored) as T : initial }
    catch { return initial }
  })
  useEffect(() => { try { localStorage.setItem('datakit:' + key, JSON.stringify(value)) } catch { /* Storage is optional. */ } }, [key, value])
  return [value, set] as const
}
const matches = (tool: Tool, query: string) => {
  const searchable = [tool.name, tool.description, tool.keywords, ...tool.formats].join(' ').toLowerCase()
  return query.toLowerCase().trim().split(/\s+/).every(word => searchable.includes(word))
}

export default function App() {
  const [route, setRoute] = useState(readRoute)
  const [dark, setDark] = usePreference('dark', false)
  const [favorites, setFavorites] = usePreference<ToolId[]>('favorites', [])
  const [recent, setRecent] = usePreference<ToolId[]>('recent', [])
  const [collapsed, setCollapsed] = useState(() => window.innerWidth < 760)
  const [list, setList] = useState(false)
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const searchInput = useRef<HTMLInputElement>(null)
  const selected = registry.find(tool => tool.route === '#' + route)
  const filter = route.startsWith('/category/') ? route.split('/')[2] : 'all'
  const category = categories.find(item => item.id === filter)
  const favoritesView = route === '/favorites'
  const recentView = route === '/recent'
  const home = route === '/'
  const privacy = route === '/privacy'
  const shown = registry.filter(tool => (!category || tool.category === category.id) && (!favoritesView || favorites.includes(tool.id)) && (!recentView || recent.includes(tool.id)) && matches(tool, query))
  if (recentView) shown.sort((a,b) => recent.indexOf(a.id)-recent.indexOf(b.id))
  const featured = featuredIds.map(id => registry.find(tool => tool.id === id)!)
  const recentTools = recent.slice(0,4).flatMap(id => registry.filter(tool => tool.id === id))
  const searchResults = registry.filter(tool => matches(tool, search))
  const toggleFavorite = (id: ToolId) => setFavorites(previous => previous.includes(id) ? previous.filter(item => item !== id) : [...previous,id])
  function openSearch() {
    setSearch('')
    dialog.current?.showModal()
    searchInput.current?.focus()
  }
  useEffect(() => {
    const navigate = (event: HashChangeEvent) => {
      const from = new URL(event.oldURL).hash.slice(1) || '/'
      const to = readRoute()
      const directoryPath = (path: string) => path === '/' || path.startsWith('/category/')
      setRoute(to)
      if (!directoryPath(from) || !directoryPath(to)) setQuery('')
      window.scrollTo(0,0)
    }
    const shortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); openSearch() }
    }
    window.addEventListener('hashchange', navigate)
    window.addEventListener('keydown', shortcut)
    return () => { window.removeEventListener('hashchange', navigate); window.removeEventListener('keydown', shortcut) }
  }, [])
  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : 'light' }, [dark])
  useEffect(() => {
    if (selected) setRecent(previous => [selected.id, ...previous.filter(id => id !== selected.id)].slice(0,15))
    document.title = selected ? `${selected.name} | DataKit` : 'DataKit | Data Engineering Toolkit'
  }, [selected, setRecent])
  const nav = [{ name:'All tools', route:'/', icon:Grid2X2, count:registry.length }, { name:'Favourites', route:'/favorites', icon:Star, count:favorites.length }, { name:'Recently used', route:'/recent', icon:Clock3, count:0 }]
  function card(tool: Tool, feature = false) {
    const selectedCategory = categories.find(item => item.id === tool.category)!
    const Icon = tool.icon
    const starred = favorites.includes(tool.id)
    return <article key={tool.id} className={`tool-card tone-${tool.category} ${feature ? 'featured-card' : ''}`}>
      <a className="card-link" href={'#/tool/' + tool.id} aria-label={tool.name}>
        <span className="tool-icon"><Icon size={19}/></span>
        <div className="card-text"><h3>{tool.name}</h3><p>{tool.description}</p></div>
        {!feature && <span className="card-category">{selectedCategory.name}</span>}
        {feature && <ArrowUpRight className="card-arrow" size={16}/>}
      </a>
      <button className={'icon-button card-star' + (starred ? ' starred' : '')} aria-label={(starred ? 'Remove favourite ' : 'Favourite ') + tool.name} aria-pressed={starred} onClick={() => toggleFavorite(tool.id)}><Star size={16}/></button>
    </article>
  }
  return <>
    <header className="topbar">
      <div className="brand-area"><button className="icon-button sidebar-toggle" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setCollapsed(!collapsed)}>{collapsed ? <PanelLeftOpen size={18}/> : <PanelLeftClose size={18}/>}</button><a href="#/" className="brand"><span><Database size={18}/></span>DataKit</a></div>
      <button className="global-search" onClick={openSearch}><Search size={16}/><span>Search tools...</span><kbd>{searchShortcut}</kbd></button>
      <div className="top-actions"><span className="version">v{version}</span><a className="icon-button" href="#/privacy" aria-label="About and privacy"><Info size={18}/></a><button className="icon-button" aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} onClick={() => setDark(!dark)}>{dark ? <Sun size={18}/> : <Moon size={18}/>}</button></div>
    </header>
    <div className={'layout' + (collapsed ? ' collapsed' : '')}>
      <aside className="sidebar" aria-label="Sidebar">
        <nav aria-label="Main navigation">
          <div className="nav-heading">Workspace</div>
          {nav.map(item => <a key={item.route} href={'#' + item.route} title={item.name} aria-current={route === item.route ? 'page' : undefined}><item.icon size={17}/><span>{item.name}</span>{item.count > 0 && <small>{item.count}</small>}</a>)}
          <div className="nav-heading categories-heading">Categories</div>
          {categories.map(item => {
            const available = registry.some(tool => tool.category === item.id)
            return <a key={item.id} href={'#/category/' + item.id} title={item.name} className={available ? undefined : 'planned-nav'} aria-current={filter === item.id ? 'page' : undefined}><item.icon size={17}/><span>{item.name}</span></a>
          })}
        </nav>
        <a className="sidebar-privacy" href="#/privacy" title="Private by design"><span className="privacy-icon"><ShieldCheck size={17}/></span><span><strong>Private by design</strong><small>All processing stays local.</small></span></a>
      </aside>
      <main id="main" className="main">
        {selected ? <Suspense fallback={<p role="status">Loading tool…</p>}><ToolPage key={selected.id} tool={selected} starred={favorites.includes(selected.id)} onFavorite={() => toggleFavorite(selected.id)}/></Suspense> : privacy ? <section className="privacy-page">
          <a className="back-link" href="#/">← All tools</a>
          <div className="eyebrow"><ShieldCheck size={16}/> ABOUT & PRIVACY</div>
          <h1>Private by design.</h1><p>DataKit v{version} processes files and pasted text in your browser. The utilities use local parsers and a browser worker. DataKit does not send inputs to servers or AI services and includes no analytics or tracking.</p>
          <h2>What DataKit stores</h2><p>Browser storage contains your theme preference, favourite tool IDs and recently used tool IDs. The offline cache stores application assets. Input files, queries and results stay in memory while you work. Use Clear to reset a tool, or download a result to save it explicitly.</p>
          <h2>SQL and offline use</h2><p>SQL utilities format or generate text. The production build can run offline once the browser has cached its assets. No account or API key is required.</p>
        </section> : <>
          <div className="page-intro">
            <div className="intro-meta"><span className="eyebrow"><Grid2X2 size={14}/> TOOL DIRECTORY</span><a href="#/privacy" className="local-badge"><LockKeyhole size={13}/> Local processing</a></div>
            <h1>{home ? 'Everyday tools for data engineers.' : category?.name ?? (favoritesView ? 'Favourites' : 'Recently used')}</h1>
            <p>{home ? 'A collection of privacy-first utilities for data engineering, transformation, validation and reconciliation. Everything runs locally in your browser.' : favoritesView ? 'Keep your go-to utilities in one place.' : recentView ? 'Pick up where you left off with tools you opened recently.' : 'Browse the tools available in this category.'}</p>
          </div>
          {home && !query && <section className="featured"><div className="section-heading"><div><h2>Frequently used</h2></div></div><div className="featured-grid">{featured.map(tool => card(tool, true))}</div></section>}
          {home && !query && recentTools.length > 0 && <section className="recent-strip"><h2>Recently used</h2><div>{recentTools.map(tool => <a key={tool.id} href={tool.route}><tool.icon size={14}/>{tool.name}</a>)}</div></section>}
          <section className="directory">
            <div className="section-heading"><div><h2>{home ? 'All tools' : 'Tool directory'} <span className="count-pill">{shown.length}</span></h2></div><div className="view-switch" aria-label="Directory layout"><button className="icon-button" aria-label="Grid view" aria-pressed={!list} onClick={() => setList(false)}><Grid2X2 size={16}/></button><button className="icon-button" aria-label="List view" aria-pressed={list} onClick={() => setList(true)}><List size={17}/></button></div></div>
            <div className="directory-controls"><label className="directory-search"><Search size={16}/><input placeholder="Filter tools..." aria-label="Filter tools" value={query} onChange={event => setQuery(event.target.value)}/>{query && <button className="icon-button" aria-label="Clear filter" onClick={() => setQuery('')}><X size={15}/></button>}</label>
              {!favoritesView && !recentView && <div className="category-filters"><button aria-pressed={filter === 'all'} onClick={() => routeTo('/')}>All categories</button>{categories.filter(item => registry.some(tool => tool.category === item.id)).map(item => <button key={item.id} aria-pressed={filter === item.id} onClick={() => routeTo('/category/' + item.id)}>{item.name}</button>)}</div>}
            </div>
            {shown.length ? <div className={'tool-grid' + (list ? ' list-view' : '')}>{shown.map(tool => card(tool))}</div> : <div className="empty-directory"><Search size={24}/><h3>{query ? 'No tools match your filter' : favoritesView ? 'No favourites yet' : recentView ? 'No recently used tools' : 'This category is planned'}</h3><a href="#/">Browse all tools <ArrowRight size={15}/></a></div>}
          </section>
          {home && !query && <section className="why-datakit" aria-labelledby="why-datakit-title">
            <header>
              <h2 id="why-datakit-title">Less prompting. More engineering.</h2>
              <p>AI assistants are useful when a task needs exploration. For repeatable work, DataKit gives you dedicated tools for counting, mapping, validating and transforming data. Choose a tool, provide your input and get structured results without writing a prompt.</p>
            </header>
            <ul className="benefits">
              {benefits.map(({ title, description, icon: Icon }) => <li key={title}>
                <Icon aria-hidden="true" size={16}/>
                <div><h3>{title}</h3><p>{description}</p></div>
              </li>)}
            </ul>
          </section>}
          <footer className="main-footer"><span>DataKit <span>·</span> v{version}</span><a href="#/privacy">About & privacy <ArrowUpRight size={13}/></a></footer>
        </>}
      </main>
    </div>
    <dialog ref={dialog} className="search-dialog" aria-label="Search tools" onClick={event => { if (event.target === dialog.current) dialog.current?.close() }}>
      <form method="dialog" className="dialog-search" onSubmit={event => { event.preventDefault(); if (searchResults[0]) { routeTo(searchResults[0].route.slice(1)); dialog.current?.close() } }}>
        <Search size={19}/><input ref={searchInput} aria-label="Search all tools" placeholder="Search all tools..." value={search} onChange={event => setSearch(event.target.value)}/><button type="button" className="icon-button" aria-label="Close search" onClick={() => dialog.current?.close()}><X size={17}/></button>
      </form>
      <div className="search-results">{searchResults.length ? searchResults.map(tool => <a key={tool.id} href={tool.route} onClick={() => dialog.current?.close()}><tool.icon size={17}/><span>{tool.name}</span><ArrowRight size={15}/></a>) : <p>No tools found.</p>}</div>
    </dialog>
  </>
}
