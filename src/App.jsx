import { useEffect, useMemo, useState } from 'react'
import {
  Activity, Bell, BookOpen, Bot, Check, ChevronRight, CircleAlert, Clock3,
  Database, ExternalLink, FileBarChart, Filter, Fingerprint, Globe2, LayoutDashboard,
  ListFilter, LoaderCircle, Menu, RefreshCw, Search, ServerCog, ShieldCheck,
  ShieldHalf, Tag, Target, UsersRound, X, Zap,
} from 'lucide-react'

const nav = [
  ['Overview', LayoutDashboard], ['Intelligence queue', ListFilter],
  ['Actors & malware', Fingerprint], ['Sources', Database], ['Reports', FileBarChart],
]

const statusTone = {
  Priority: 'red', Monitoring: 'amber', 'Needs review': 'violet', Context: 'blue',
}

function formatDate(value) {
  return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(value))
}

function ScoreRing({ value, size = 48 }) {
  const color = value >= 80 ? '#ff6b6b' : value >= 60 ? '#f5b83b' : '#55a4ff'
  return (
    <div className="score-ring" style={{ '--value': value, '--ring': color, width: size, height: size }}>
      <span>{value}</span>
    </div>
  )
}

function Pill({ children, tone = 'slate' }) {
  return <span className={`pill pill-${tone}`}>{children}</span>
}

function MetricCard({ label, value, note, icon: Icon, tone }) {
  return (
    <article className="metric-card">
      <div className={`metric-icon ${tone}`}><Icon size={18} /></div>
      <div><p>{label}</p><strong>{value}</strong><small>{note}</small></div>
    </article>
  )
}

function IntelligenceCard({ item, onOpen }) {
  return (
    <button className="intel-card" onClick={() => onOpen(item)}>
      <ScoreRing value={item.relevanceScore} />
      <div className="intel-body">
        <div className="intel-meta">
          <Pill tone={statusTone[item.status] || 'slate'}>{item.status}</Pill>
          <span>{item.source}</span><i>•</i><span>{formatDate(item.publishedAt)}</span>
        </div>
        <h3>{item.title}</h3>
        <p>{item.summary}</p>
        <div className="tag-row">
          {item.countries.slice(0, 2).map((tag) => <span key={tag}><Globe2 size={12} />{tag}</span>)}
          {item.malware.slice(0, 2).map((tag) => <span key={tag}><Bot size={12} />{tag}</span>)}
          {item.actors.slice(0, 1).map((tag) => <span key={tag}><UsersRound size={12} />{tag}</span>)}
        </div>
      </div>
      <ChevronRight className="card-chevron" size={20} />
    </button>
  )
}

function DetailDrawer({ item, onClose, onStatusChange }) {
  const [note, setNote] = useState(item?.analystNote || '')
  useEffect(() => setNote(item?.analystNote || ''), [item])
  if (!item) return null
  const totalIocs = Object.values(item.iocs || {}).reduce((a, b) => a + b, 0)
  return (
    <div className="drawer-layer" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <aside className="drawer">
        <div className="drawer-head">
          <div><Pill tone={statusTone[item.status]}>{item.status}</Pill><span className="tier">Source tier {item.sourceTier}</span></div>
          <button className="icon-button" onClick={onClose}><X size={19} /></button>
        </div>
        <div className="drawer-score"><ScoreRing value={item.relevanceScore} size={62} /><div><small>RELEVANCE SCORE</small><strong>{item.title}</strong></div></div>
        <p className="drawer-summary">{item.summary}</p>
        <a className="source-link" href={item.url} target="_blank" rel="noreferrer">Open original research <ExternalLink size={15} /></a>

        <section className="evidence-grid">
          {Object.entries(item.scoreBreakdown).map(([key, value]) => (
            <div key={key}><span>{key}</span><b>{value}</b><div><i style={{ width: `${Math.min(100, value / (key === 'recency' || key === 'threat' ? 15 : 35) * 100)}%` }} /></div></div>
          ))}
        </section>

        <section className="drawer-section"><h4>Intelligence entities</h4>
          <div className="entity-list">
            <div><Globe2 size={16} /><span>Geography</span><b>{item.countries.join(', ') || 'Unconfirmed'}</b></div>
            <div><ShieldHalf size={16} /><span>Sector</span><b>{item.sectors.join(', ') || 'Unconfirmed'}</b></div>
            <div><UsersRound size={16} /><span>Actor</span><b>{item.actors.join(', ') || 'Unattributed'}</b></div>
            <div><Bot size={16} /><span>Malware</span><b>{item.malware.join(', ') || 'None named'}</b></div>
            <div><Fingerprint size={16} /><span>IOCs</span><b>{totalIocs} extracted</b></div>
          </div>
        </section>

        <section className="drawer-section"><h4>Analyst assessment</h4>
          <textarea value={note} onChange={(event) => setNote(event.target.value)} />
          <div className="drawer-actions">
            <select value={item.status} onChange={(event) => onStatusChange(item.id, event.target.value, note)}>
              <option>Priority</option><option>Monitoring</option><option>Needs review</option><option>Context</option>
            </select>
            <button className="primary-button" onClick={() => onStatusChange(item.id, item.status, note)}><Check size={15} />Save assessment</button>
          </div>
        </section>
      </aside>
    </div>
  )
}

export default function App() {
  const [items, setItems] = useState([])
  const [activeNav, setActiveNav] = useState('Overview')
  const [filter, setFilter] = useState('All')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(null)
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [toast, setToast] = useState('')
  const [mobileOpen, setMobileOpen] = useState(false)
  const now = new Date()
  const coverageStart = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const monthRange = `${coverageStart.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}–${now.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}`
  const dayRange = `${coverageStart.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })} — ${now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}`

  async function load() {
    setLoading(true)
    try {
      const response = await fetch('/api/intelligence')
      const data = await response.json()
      setItems(data.items || [])
    } catch {
      setToast('Could not reach the intelligence API')
    } finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])
  useEffect(() => { if (toast) { const t = setTimeout(() => setToast(''), 3500); return () => clearTimeout(t) } }, [toast])

  const visible = useMemo(() => {
    const q = query.toLowerCase().trim()
    return items.filter((item) => {
      const text = `${item.title} ${item.summary} ${item.source} ${item.countries.join(' ')} ${item.actors.join(' ')} ${item.malware.join(' ')}`.toLowerCase()
      const matchQuery = !q || text.includes(q)
      const matchFilter = filter === 'All'
        || (filter === 'High relevance' && item.relevanceScore >= 70)
        || (filter === 'Needs review' && item.status === 'Needs review')
        || (filter === 'Finance confirmed' && item.sectors.includes('Financial Services'))
      return matchQuery && matchFilter
    })
  }, [items, query, filter])

  const metrics = useMemo(() => {
    const entities = new Set(items.flatMap((x) => [...x.actors, ...x.malware]).filter(Boolean))
    const iocs = items.reduce((sum, x) => sum + Object.values(x.iocs || {}).reduce((a, b) => a + b, 0), 0)
    const sources = new Set(items.map((x) => x.source)).size
    return { priority: items.filter((x) => x.relevanceScore >= 70).length, entities: entities.size, iocs, sources }
  }, [items])

  const hero = items[0]

  async function syncFeeds() {
    setSyncing(true)
    try {
      const response = await fetch('/api/ingest', { method: 'POST' })
      const data = await response.json()
      setToast(`${data.added || 0} new relevant item${data.added === 1 ? '' : 's'} added to review queue`)
      await load()
    } catch { setToast('Feed sync failed; review source connectivity') }
    finally { setSyncing(false) }
  }

  async function updateStatus(id, status, analystNote) {
    const response = await fetch(`/api/intelligence/${id}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status, analystNote }),
    })
    const updated = await response.json()
    setItems((current) => current.map((item) => item.id === id ? updated : item))
    setSelected(updated)
    setToast('Assessment saved')
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="brand"><div><ShieldCheck size={22} /></div><span><b>FININTEL</b><small>ASIA</small></span><button onClick={() => setMobileOpen(false)}><X size={18} /></button></div>
        <div className="workspace"><small>WORKSPACE</small><button><span>FS Threat Monitoring</span><ChevronRight size={15} /></button></div>
        <nav>{nav.map(([name, Icon]) => (
          <button key={name} className={activeNav === name ? 'active' : ''} onClick={() => { setActiveNav(name); setMobileOpen(false) }}><Icon size={18} /><span>{name}</span>{name === 'Intelligence queue' && <em>{items.filter((x) => x.status === 'Needs review').length}</em>}</button>
        ))}</nav>
        <div className="coverage-card"><div><Activity size={16} /><span>Collection status</span><i /></div><strong>3 / 3 sources online</strong><p>Monitoring current + previous calendar month.</p></div>
        <div className="analyst"><div>MI</div><span><b>Mike</b><small>CTI Analyst</small></span><button><ServerCog size={17} /></button></div>
      </aside>

      <main>
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setMobileOpen(true)}><Menu size={20} /></button>
          <div className="global-search"><Search size={17} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search actors, malware, countries, or sources…" /><kbd>⌘ K</kbd></div>
          <button className="icon-button"><Bell size={18} /><i /></button>
          <button className="sync-button" onClick={syncFeeds} disabled={syncing}>{syncing ? <LoaderCircle className="spin" size={16} /> : <RefreshCw size={16} />}Sync sources</button>
        </header>

        <div className="content">
          <div className="page-title"><div><p><Zap size={14} /> FINANCIAL THREAT INTELLIGENCE</p><h1>{activeNav}</h1><span>Asia-focused actor and malware activity · {monthRange}</span></div><div className="window-badge"><Clock3 size={15} /><span>Coverage window</span><b>{dayRange}</b></div></div>

          {activeNav === 'Sources' ? (
            <SourcesView onSync={syncFeeds} syncing={syncing} />
          ) : activeNav === 'Actors & malware' ? (
            <EntityView items={items} onOpen={setSelected} />
          ) : activeNav === 'Reports' ? (
            <ReportsView items={items} />
          ) : <>
            <section className="metrics-grid">
              <MetricCard label="High-relevance signals" value={metrics.priority} note="Asia + finance evidence" icon={Target} tone="red" />
              <MetricCard label="Tracked entities" value={metrics.entities} note="Actors and malware" icon={Fingerprint} tone="violet" />
              <MetricCard label="Extracted IOCs" value={metrics.iocs} note="Awaiting normalization" icon={Tag} tone="blue" />
              <MetricCard label="Reporting sources" value={metrics.sources} note="Tier A and B coverage" icon={BookOpen} tone="green" />
            </section>

            {hero && <section className="hero-grid">
              <article className="priority-hero">
                <div className="hero-top"><Pill tone="red"><CircleAlert size={12} /> TOP SIGNAL</Pill><span>{formatDate(hero.publishedAt)}</span></div>
                <div className="hero-content"><div><small>{hero.source} · TIER {hero.sourceTier}</small><h2>{hero.title}</h2><p>{hero.analystNote}</p><div className="tag-row light">{[...hero.countries, ...hero.malware].slice(0, 4).map((x) => <span key={x}>{x}</span>)}</div></div><ScoreRing value={hero.relevanceScore} size={84} /></div>
                <button onClick={() => setSelected(hero)}>Open analyst view <ChevronRight size={16} /></button>
              </article>
              <article className="signal-chart"><div className="section-head"><div><p>Signal distribution</p><span>Relevance by intelligence item</span></div><Activity size={19} /></div><MiniChart items={items} /><div className="legend"><span><i className="high" />High</span><span><i className="medium" />Medium</span><span><i className="context" />Context</span></div></article>
            </section>}

            <section className="queue-section">
              <div className="section-head"><div><p>{activeNav === 'Intelligence queue' ? 'Analyst review queue' : 'Latest intelligence'}</p><span>{visible.length} signals in the selected coverage window</span></div><button className="filter-button"><Filter size={15} />Evidence-ranked</button></div>
              <div className="filter-row">{['All', 'High relevance', 'Finance confirmed', 'Needs review'].map((name) => <button key={name} className={filter === name ? 'active' : ''} onClick={() => setFilter(name)}>{name}</button>)}</div>
              <div className="intel-list">{loading ? <LoadingState /> : visible.length ? visible.map((item) => <IntelligenceCard item={item} key={item.id} onOpen={setSelected} />) : <EmptyState />}</div>
            </section>
          </>}
        </div>
      </main>

      <DetailDrawer item={selected} onClose={() => setSelected(null)} onStatusChange={updateStatus} />
      {toast && <div className="toast"><Check size={16} />{toast}</div>}
    </div>
  )
}

function MiniChart({ items }) {
  const values = items.slice(0, 8).map((x) => x.relevanceScore)
  return <div className="mini-chart">{values.map((value, index) => <div key={index}><i style={{ height: `${Math.max(18, value)}%` }} className={value >= 70 ? 'high' : value >= 50 ? 'medium' : 'context'} /><span>{index + 1}</span></div>)}</div>
}

function SourcesView({ onSync, syncing }) {
  const sources = [
    ['Unit 42', 'Tier A', 'RSS', 'Online'], ['Kaspersky Securelist', 'Tier A', 'RSS', 'Online'], ['The Hacker News', 'Tier B', 'RSS', 'Online'],
  ]
  return <section className="standalone-panel"><div className="section-head"><div><p>Collection sources</p><span>Public reporting feeds used for candidate discovery</span></div><button className="sync-button" onClick={onSync} disabled={syncing}><RefreshCw size={15} />Run collection</button></div><div className="source-table">{sources.map((row) => <div key={row[0]}><span><Database size={17} />{row[0]}</span><b>{row[1]}</b><em>{row[2]}</em><small><i />{row[3]}</small></div>)}</div><div className="method-note"><ShieldCheck size={19} /><div><b>Human-in-the-loop by design</b><p>Feed items enter “Needs review” with low confidence. An analyst must validate victim geography, financial-sector targeting, attribution, and IOCs before publishing.</p></div></div></section>
}

function EntityView({ items, onOpen }) {
  const entities = new Map()
  items.forEach((item) => [...item.actors.map((x) => [x, 'Actor']), ...item.malware.map((x) => [x, 'Malware'])].forEach(([name, type]) => {
    if (!name || name === 'Unattributed') return
    const old = entities.get(name) || { name, type, count: 0, max: 0, item }
    old.count += 1; if (item.relevanceScore > old.max) { old.max = item.relevanceScore; old.item = item }
    entities.set(name, old)
  }))
  return <section className="standalone-panel"><div className="section-head"><div><p>Actors & malware</p><span>Entities extracted from the current coverage window</span></div><Pill tone="blue">{entities.size} entities</Pill></div><div className="entity-grid">{[...entities.values()].sort((a, b) => b.max - a.max).map((entity) => <button key={entity.name} onClick={() => onOpen(entity.item)}><div className={entity.type === 'Actor' ? 'actor' : 'malware'}>{entity.type === 'Actor' ? <UsersRound size={20} /> : <Bot size={20} />}</div><span><small>{entity.type}</small><b>{entity.name}</b><em>{entity.count} report{entity.count > 1 ? 's' : ''}</em></span><ScoreRing value={entity.max} size={42} /></button>)}</div></section>
}

function ReportsView({ items }) {
  const high = items.filter((x) => x.relevanceScore >= 70)
  return <section className="standalone-panel"><div className="section-head"><div><p>Monthly intelligence brief</p><span>Executive-ready structure generated from validated records</span></div><Pill tone="violet">DRAFT</Pill></div><div className="report-preview"><div><small>FINANCIAL SERVICES · ASIA</small><h2>Monthly threat intelligence brief</h2><p>June–July 2026 coverage window</p></div><div className="report-summary"><strong>{high.length}</strong><span>priority signals</span><strong>{new Set(high.flatMap((x) => x.countries)).size}</strong><span>affected markets</span></div><h3>Key assessment</h3><p>Mobile malware and finance-themed social engineering remain the clearest directly relevant signal in the public reporting set. RedHook and Coretax warrant priority monitoring, while regional espionage reporting should remain contextual unless financial victims are confirmed.</p><button className="primary-button" onClick={() => window.print()}><FileBarChart size={16} />Print analyst brief</button></div></section>
}

function LoadingState() { return <div className="empty-state"><LoaderCircle className="spin" /><b>Loading intelligence…</b></div> }
function EmptyState() { return <div className="empty-state"><Search /><b>No matching intelligence</b><span>Try a wider evidence filter or another search term.</span></div> }
