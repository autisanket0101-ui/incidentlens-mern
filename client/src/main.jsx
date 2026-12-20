import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { request } from './api.js';
import './style.css';

const services = ['Checkout API', 'Login API', 'Search API', 'Database'];
const severities = ['Critical', 'High', 'Medium', 'Low'];
const statuses = ['Reported', 'Investigating', 'Resolved'];
const blank = { title: '', description: '', service: services[0], severity: 'Medium', owner: '' };
const icons = {
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  alert: 'M12 3 2 20h20L12 3z M12 9v4 M12 16h.01',
  layers: 'm12 3 10 5-10 5L2 8l10-5z M2 12l10 5 10-5 M2 16l10 5 10-5',
  pulse: 'M2 12h5l3-8 4 16 3-8h5',
  search: 'M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M15 15l6 6',
  plus: 'M12 5v14 M5 12h14',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 6v6l4 3',
  check: 'M4 12l5 5L20 6',
  bolt: 'M13 2 4 14h7l-1 8 10-13h-7l0-7z',
  close: 'M6 6l12 12 M18 6 6 18',
  arrow: 'M4 12h16 M14 6l6 6-6 6',
  refresh: 'M20 7v5h-5 M4 17v-5h5 M5 9a7 7 0 0 1 12-3l3 3 M4 15l3 3a7 7 0 0 0 12-3',
  server: 'M4 4h16v6H4z M4 14h16v6H4z M8 7h.01 M8 17h.01',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21a8 8 0 0 1 16 0',
  cart: 'M3 4h3l2 11h10l3-8H7 M9 20h.01 M17 20h.01'
};
function Icon({ name, size = 20 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[name]}/></svg>;
}
function Badge({ value, kind = 'severity' }) {
  return <span className={'badge ' + kind + '-' + value.toLowerCase()}><i/>{value}</span>;
}
function time(value) {
  return new Date(value).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}
function OverviewBanner({ active, critical, onSimulate }) {
  return <section className="overview-banner">
    <div className="banner-copy">
      <p className="banner-kicker"><span/> OPERATIONS WORKSPACE</p>
      <h1>Operations overview</h1>
      <p>Keep an eye on service health and move incidents toward resolution.</p>
      <button className="banner-button" onClick={onSimulate}><Icon name="bolt" size={16}/> Simulate incident <Icon name="arrow" size={15}/></button>
    </div>
    <div className="banner-art" aria-hidden="true">
      <svg viewBox="0 0 310 170" fill="none">
        <defs><linearGradient id="trace" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#82e4c6"/><stop offset="1" stopColor="#57b4b7"/></linearGradient></defs>
        <g stroke="#8ddbc8" strokeOpacity=".18">
          <circle cx="194" cy="86" r="69"/><circle cx="194" cy="86" r="53"/><circle cx="194" cy="86" r="36"/>
          <path d="M106 86h178 M194 4v164 M134 28l120 116 M133 144L255 27"/>
        </g>
        <path d="M15 102h42l15-20 15 37 17-58 18 41h23l12-16h26l14-31 18 60 13-28h57" stroke="url(#trace)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
        <g fill="#8ce6cc" stroke="#1d474a" strokeWidth="3"><circle cx="57" cy="102" r="5"/><circle cx="122" cy="102" r="5"/><circle cx="197" cy="55" r="6"/><circle cx="228" cy="87" r="5"/><circle cx="269" cy="87" r="5"/></g>
        <g fill="#b8f4df" fillOpacity=".8"><circle cx="135" cy="28" r="3"/><circle cx="254" cy="144" r="3"/><circle cx="194" cy="17" r="3"/></g>
      </svg>
      <div className="art-label"><span/> {active} active · {critical} critical</div>
    </div>
  </section>;
}
function Modal({ title, subtitle, onClose, children }) {
  useEffect(() => {
    const listener = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, [onClose]);
  return <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <section className="modal" role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal-head"><div><p className="eyebrow">INCIDENT WORKSPACE</p><h2>{title}</h2>{subtitle && <p className="muted">{subtitle}</p>}</div>
        <button className="icon-button" onClick={onClose} aria-label="Close dialog"><Icon name="close"/></button></div>
      {children}
    </section>
  </div>;
}
function CreateForm({ onClose, onCreate, busy }) {
  const [form, setForm] = useState(blank);
  const change = e => setForm({ ...form, [e.target.name]: e.target.value });
  return <Modal title="Report an incident" subtitle="Capture the issue and assign an owner if known." onClose={onClose}>
    <form onSubmit={e => { e.preventDefault(); onCreate(form); }} className="form">
      <label>Incident title<input autoFocus name="title" value={form.title} onChange={change} minLength={3} maxLength={120} required placeholder="e.g. Checkout requests failing"/></label>
      <div className="two"><label>Service<select name="service" value={form.service} onChange={change}>{services.map(s => <option key={s}>{s}</option>)}</select></label>
      <label>Severity<select name="severity" value={form.severity} onChange={change}>{severities.map(s => <option key={s}>{s}</option>)}</select></label></div>
      <label>Owner<input name="owner" value={form.owner} onChange={change} maxLength={80} placeholder="Developer name (optional)"/></label>
      <label>Description<textarea name="description" value={form.description} onChange={change} maxLength={2000} rows={4} placeholder="What is happening and who is affected?"/></label>
      <div className="modal-actions"><button type="button" onClick={onClose}>Cancel</button><button className="primary" disabled={busy}>{busy ? 'Reporting…' : 'Report incident'}</button></div>
    </form>
  </Modal>;
}
function Detail({ incident, onClose, onUpdate, busy }) {
  const [note, setNote] = useState('');
  const [author, setAuthor] = useState(incident.owner || '');
  const [owner, setOwner] = useState(incident.owner || '');
  const [severity, setSeverity] = useState(incident.severity);
  const [status, setStatus] = useState(incident.status);
  const [resolution, setResolution] = useState('');
  const [mode, setMode] = useState('');
  const path = '/incidents/' + incident._id;
  const closed = incident.status === 'Resolved';
  function toggleEdit() {
    // A note can advance the status while this dialog stays open.
    setOwner(incident.owner);
    setSeverity(incident.severity);
    setStatus(incident.status);
    setMode(mode === 'owner' ? '' : 'owner');
  }
  return <Modal title={incident.title} subtitle={incident.service + ' · Reported ' + time(incident.createdAt)} onClose={onClose}>
    <div className="detail">
      <div className="badge-row"><Badge value={incident.severity}/><Badge value={incident.status} kind="status"/></div>
      <p className="description">{incident.description || 'No description provided.'}</p>
      <div className="owner-box"><span>Incident owner</span><strong>{incident.owner || 'Unassigned'}</strong>
        {!closed && <button onClick={toggleEdit} disabled={busy}>Edit details</button>}</div>
      {mode === 'owner' && <form className="form" onSubmit={async e => { e.preventDefault(); if (await onUpdate(path, 'PATCH', { owner, severity, status })) setMode(''); }}>
        <label>Owner<input value={owner} onChange={e => setOwner(e.target.value)} maxLength={80}/></label>
        <div className="two"><label>Severity<select value={severity} onChange={e => setSeverity(e.target.value)}>{severities.map(s => <option key={s}>{s}</option>)}</select></label>
        <label>Status<select value={status} onChange={e => setStatus(e.target.value)}>{statuses.filter(s => s !== 'Resolved').map(s => <option key={s}>{s}</option>)}</select></label></div>
        <button disabled={busy}>Save details</button></form>}
      <h3>Investigation timeline</h3>
      <div className="timeline">{[...incident.timeline].reverse().map((t, i) => <div className="event" key={t._id || i}><i/><div><strong>{t.message}</strong><small>{t.author} · {time(t.at)}</small></div></div>)}</div>
      {closed ? <div className="resolution"><strong>Resolution</strong><p>{incident.rootCause}</p></div> : <>
        <div className="detail-buttons"><button onClick={() => setMode(mode === 'note' ? '' : 'note')}>Add update</button>
          <button className="primary" onClick={() => setMode(mode === 'resolve' ? '' : 'resolve')}>Resolve incident</button></div>
        {mode === 'note' && <form className="form" onSubmit={async e => { e.preventDefault(); if (await onUpdate(path + '/notes', 'POST', { message: note, author })) { setNote(''); setMode(''); } }}>
          <label>Author<input value={author} onChange={e => setAuthor(e.target.value)} maxLength={80}/></label>
          <label>Investigation update<textarea value={note} onChange={e => setNote(e.target.value)} required maxLength={1000}/></label><button className="primary" disabled={busy}>Save update</button></form>}
        {mode === 'resolve' && <form className="form" onSubmit={async e => { e.preventDefault(); if (await onUpdate(path + '/resolve', 'POST', { rootCause: resolution })) setMode(''); }}>
          <label>Root cause and resolution<textarea value={resolution} onChange={e => setResolution(e.target.value)} required maxLength={2000} placeholder="What caused the issue and how was it fixed?"/></label>
          <button className="primary" disabled={busy}>Confirm resolution</button></form>}
      </>}
    </div>
  </Modal>;
}
function Trend({ days, onInspect }) {
  const [selected, setSelected] = useState(null);
  const max = Math.max(4, ...days.map(d => d.count));
  return <section className="card trend"><div className="card-head"><div><p className="eyebrow">ACTIVITY</p><h2>Incident volume</h2></div><span className="period">Last 7 days</span></div>
    <div className="chart" aria-label="Incidents reported per day">
      <div className="gridlines">{[1, .75, .5, .25, 0].map(n => <span key={n}>{Math.round(max * n)}</span>)}</div>
      <div className="bars">{days.map((d, i) => <button key={d.date} className={'bar-col ' + (selected === i ? 'selected' : '')} onClick={() => setSelected(selected === i ? null : i)} aria-pressed={selected === i} aria-label={d.date + ': ' + d.count + ' incidents'}>
        <span className="bar-space"><span className="bar" style={{ height: Math.max(2, d.count / max * 100) + '%' }}><b>{d.count}</b></span></span>
        <small>{new Date(d.date + 'T12:00:00Z').toLocaleDateString(undefined, { weekday: 'short', timeZone: 'UTC' })}</small>
      </button>)}</div>
    </div><div className="chart-footer"><p className="chart-caption">{selected === null ? 'Select a day to inspect activity' : days[selected].date + ' · ' + days[selected].count + ' reported'}</p>
      {selected !== null && <button className="link" onClick={() => onInspect(days[selected].date)}>View incidents <Icon name="arrow" size={14}/></button>}</div>
  </section>;
}
function SeverityChart({ values }) {
  const total = values.reduce((n, v) => n + v.count, 0);
  const colors = ['#e35b69', '#f09b45', '#e6c34f', '#607be0'];
  let pos = 0;
  const segments = values.map((v, i) => { const start = pos; pos += total ? v.count / total * 100 : 0; return colors[i] + ' ' + start + '% ' + pos + '%'; });
  return <section className="card severity-card"><div className="card-head"><div><p className="eyebrow">PRIORITY</p><h2>Active severity</h2></div></div>
    <div className="severity-content"><div className="donut" style={{ background: total ? 'conic-gradient(' + segments.join(',') + ')' : '#e5e9f2' }}><div><strong>{total}</strong><small>Active</small></div></div>
      <div className="legend">{values.map((v, i) => <div key={v.name}><i style={{ background: colors[i] }}/><span>{v.name}</span><strong>{v.count}</strong></div>)}</div></div>
  </section>;
}
function ServiceCards({ health, onSelect }) {
  return <div className="service-grid">{health.map(s => <button className="service-card" key={s.name} onClick={() => onSelect(s.name)}>
    <div className="service-top"><span className="service-icon"><Icon name={({'Checkout API':'cart','Login API':'user','Search API':'search','Database':'server'})[s.name] || 'layers'}/></span><Badge value={s.health} kind="health"/></div>
    <strong>{s.name}</strong><small>{s.active} active {s.active === 1 ? 'incident' : 'incidents'}</small>
    <div className="service-line"><span className={s.health.toLowerCase()}/></div>
  </button>)}</div>;
}
function IncidentTable({ incidents, onOpen, compact }) {
  return <div className="table-wrap"><table><thead><tr><th>Incident</th><th>Severity</th><th>Status</th><th>Owner</th>{!compact && <th>Reported</th>}<th/></tr></thead>
    <tbody>{incidents.map(i => <tr key={i._id} onClick={() => onOpen(i)}>
      <td><button className="table-title" onClick={e => { e.stopPropagation(); onOpen(i); }}>{i.title}</button><small>{i.service}</small></td>
      <td><Badge value={i.severity}/></td><td><Badge value={i.status} kind="status"/></td><td><span className="owner-cell"><span className="avatar">{i.owner ? i.owner.trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase() : '–'}</span>{i.owner || 'Unassigned'}</span></td>
      {!compact && <td>{time(i.createdAt)}</td>}<td><Icon name="arrow" size={16}/></td>
    </tr>)}</tbody></table>{!incidents.length && <div className="empty">No incidents to show. Report an incident or load sample data.</div>}</div>;
}
function App() {
  const [page, setPage] = useState('Overview');
  const [summary, setSummary] = useState(null);
  const [incidents, setIncidents] = useState([]);
  const [search, setSearch] = useState('');
  const [severity, setSeverity] = useState('All');
  const [status, setStatus] = useState('All');
  const [service, setService] = useState('All');
  const [day, setDay] = useState('');
  const [modal, setModal] = useState('');
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  async function refresh() {
    const [s, list] = await Promise.all([request('/summary'), request('/incidents')]);
    setSummary(s); setIncidents(list);
  }
  useEffect(() => { refresh().catch(e => setError(e.message)).finally(() => setLoading(false)); }, []);
  useEffect(() => {
    const handleKey = e => {
      if (e.key.toLowerCase() === 'n' && !e.ctrlKey && !e.metaKey && !e.altKey && !modal && !selected &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) && !e.target.isContentEditable) {
        e.preventDefault(); setModal('create');
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [modal, selected]);
  async function refreshWorkspace() {
    setRefreshing(true); setError('');
    try { await refresh(); setNotice('Workspace refreshed'); }
    catch (e) { setError(e.message); }
    finally { setRefreshing(false); }
  }
  useEffect(() => { if (!notice) return; const timer = setTimeout(() => setNotice(''), 3500); return () => clearTimeout(timer); }, [notice]);
  async function action(path, method, body, message) {
    setBusy(true); setError('');
    try {
      const result = await request(path, method, body);
      if (selected && result._id === selected._id) setSelected(result);
      // The write succeeded. A failed reload should never invite a second POST.
      try {
        await refresh();
        setNotice(message);
      } catch {
        setError(message + '. The dashboard could not refresh. Retry to reload the latest data.');
      }
      return result;
    } catch (e) { setError(e.message); return null; } finally { setBusy(false); }
  }
  async function create(body) {
    if (await action('/incidents', 'POST', body, 'Incident reported')) setModal('');
  }
  function navigate(next) { setPage(next); setSearch(''); setSeverity('All'); setStatus('All'); setService('All'); setDay(''); setError(''); }
  function selectService(name) { navigate('Incidents'); setService(name); }
  const filtered = useMemo(() => incidents.filter(i =>
    (severity === 'All' || i.severity === severity) && (status === 'All' || i.status === status) &&
    (service === 'All' || i.service === service) &&
    (!day || i.createdAt.slice(0, 10) === day) &&
    [i.title, i.service, i.owner, i.description].join(' ').toLowerCase().includes(search.toLowerCase().trim())
  ), [incidents, severity, status, service, search, day]);
  const healthy = summary?.health.filter(s => s.health === 'Healthy').length || 0;
  return <div className="shell">
    <aside className="sidebar"><div className="brand"><span className="brand-mark"><Icon name="pulse" size={25}/></span><div>IncidentLens<small>Operations console</small></div></div>
      <p className="nav-label">WORKSPACE</p><nav>{[['Overview', 'grid'], ['Incidents', 'alert'], ['Services', 'layers']].map(([n, icon]) =>
        <button key={n} className={page === n ? 'nav-active' : ''} aria-current={page === n ? 'page' : undefined} onClick={() => navigate(n)}><Icon name={icon}/>{n}{n === 'Incidents' && summary && <span className="nav-count">{summary.active}</span>}</button>)}</nav>
      <div className="side-bottom"><span className="live-dot"/><div>Local workspace<small>Simulated monitoring</small></div></div>
    </aside>
    <main className="main"><header className="topbar"><div className="breadcrumb">Workspace <span>/</span> <strong>{page}</strong></div>
      <div className="top-actions"><span className="demo-pill"><i/>Demo environment</span>
        <button className={'refresh-button ' + (refreshing ? 'refreshing' : '')} title="Refresh workspace" aria-label="Refresh workspace" disabled={refreshing} onClick={refreshWorkspace}><Icon name="refresh" size={18}/></button>
        <button className="primary" title="Report incident (N)" onClick={() => setModal('create')}><Icon name="plus" size={17}/>Report incident</button></div></header>
      <div className="content">
      {error && <div className="error" role="alert">{error} <button onClick={() => { setLoading(true); refresh().then(() => setError('')).catch(e => setError(e.message)).finally(() => setLoading(false)); }}>Retry</button></div>}
      {notice && <div className="toast" role="status"><Icon name="check" size={16}/>{notice}</div>}
      {page === 'Overview' ? <OverviewBanner active={summary?.active || 0} critical={summary?.critical || 0} onSimulate={() => setModal('simulate')}/> :
        <div className="page-heading"><div><p className="eyebrow">OPERATIONS / {page.toUpperCase()}</p>
          <h1>{page === 'Incidents' ? 'Incident register' : 'Service health'}</h1>
          <p className="subtitle">{page === 'Incidents' ? 'Investigate, assign and resolve reported issues.' : 'Health is calculated from active incidents for each service.'}</p></div></div>}
      {loading ? <div className="empty">Loading workspace…</div> : !summary ? <div className="empty">Unable to load workspace. Check the API connection.</div> : <>
        {page === 'Overview' && <>
          {summary.total === 0 && <div className="onboard"><div><strong>Explore the workspace</strong><p>Load sample incidents to populate the dashboard.</p></div><button className="primary" disabled={busy} onClick={() => action('/demo/seed', 'POST', {}, 'Sample data loaded')}>Load sample data</button></div>}
          <div className="metrics">
            {[
              ['Active incidents', summary.active, 'Awaiting resolution', 'alert', 'blue'],
              ['Critical incidents', summary.critical, 'Active critical issues', 'bolt', 'red'],
              ['Healthy services', healthy + ' / ' + summary.health.length, 'No active incidents', 'pulse', 'green'],
              ['Avg. resolution', summary.avgMinutes === null ? '—' : summary.avgMinutes + 'm', 'Across resolved incidents', 'clock', 'purple']
            ].map(([label, value, caption, icon, color]) => <div className="metric" key={label}><span className={'metric-icon ' + color}><Icon name={icon}/></span>
              <span className="metric-label">{label}</span><strong>{value}</strong><small>{caption}</small></div>)}
          </div>
          <div className="charts"><Trend days={summary.days} onInspect={date => { navigate('Incidents'); setDay(date); }}/><SeverityChart values={summary.severity}/></div>
          <div className="section-heading"><div><p className="eyebrow">SYSTEMS</p><h2>Service health</h2></div><button className="link" onClick={() => navigate('Services')}>View services <Icon name="arrow" size={16}/></button></div>
          <ServiceCards health={summary.health} onSelect={selectService}/>
          <section className="card register"><div className="card-head"><div><p className="eyebrow">LATEST ACTIVITY</p><h2>Recent incidents</h2></div>
            <button className="link" onClick={() => navigate('Incidents')}>View all <Icon name="arrow" size={16}/></button></div>
            <IncidentTable incidents={incidents.slice(0, 5)} onOpen={setSelected} compact/></section>
        </>}
        {page === 'Services' && <><ServiceCards health={summary.health} onSelect={selectService}/>
          <p className="explanation">Healthy means no active incidents. Degraded means at least one active incident. Down means a critical incident is active. Select a service to inspect its incidents.</p></>}
        {page === 'Incidents' && <section className="card register"><div className="filters">
          <label className="search-field"><Icon name="search" size={18}/><input aria-label="Search incidents" placeholder="Search incidents…" value={search} onChange={e => setSearch(e.target.value)}/></label>
          <select aria-label="Filter severity" value={severity} onChange={e => setSeverity(e.target.value)}>{['All', ...severities].map(s => <option key={s} value={s}>{s === 'All' ? 'All severities' : s}</option>)}</select>
          <select aria-label="Filter status" value={status} onChange={e => setStatus(e.target.value)}>{['All', ...statuses].map(s => <option key={s} value={s}>{s === 'All' ? 'All statuses' : s}</option>)}</select>
          <select aria-label="Filter service" value={service} onChange={e => setService(e.target.value)}>{['All', ...services].map(s => <option key={s} value={s}>{s === 'All' ? 'All services' : s}</option>)}</select>
        </div><div className="result-count">{filtered.length} incidents {day && <button className="date-chip" onClick={() => setDay('')}>{day} <Icon name="close" size={12}/></button>}
          {(day || search || severity !== 'All' || status !== 'All' || service !== 'All') && <button className="link" onClick={() => { setDay(''); setSearch(''); setSeverity('All'); setStatus('All'); setService('All'); }}>Clear filters</button>}</div>
          <IncidentTable incidents={filtered} onOpen={setSelected}/></section>}
      </>}
      </div>
    </main>
    {error && (modal || selected) && <div className="floating-error" role="alert">{error}</div>}
    {modal === 'create' && <CreateForm onClose={() => { setModal(''); setError(''); }} onCreate={create} busy={busy}/>}
    {modal === 'simulate' && <Modal title="Simulate a service failure" subtitle="Create a sample critical incident for a service." onClose={() => setModal('')}>
      <Simulation busy={busy} onCancel={() => setModal('')} onSubmit={async name => {
        if (await action('/incidents', 'POST', { title: name + ' is unavailable', service: name, severity: 'Critical', owner: '', description: 'Simulated service outage for demonstration.' }, 'Simulated incident created')) setModal('');
      }}/></Modal>}
    {selected && <Detail key={selected._id} incident={selected} onClose={() => { setSelected(null); setError(''); }} busy={busy}
      onUpdate={(path, method, body) => action(path, method, body, 'Incident updated')}/>}
  </div>;
}
function Simulation({ busy, onCancel, onSubmit }) {
  const [service, setService] = useState(services[0]);
  return <form className="form" onSubmit={e => { e.preventDefault(); onSubmit(service); }}>
    <label>Service<select value={service} onChange={e => setService(e.target.value)}>{services.map(s => <option key={s}>{s}</option>)}</select></label>
    <div className="modal-actions"><button type="button" onClick={onCancel}>Cancel</button><button className="primary" disabled={busy}>Create simulation</button></div>
  </form>;
}
createRoot(document.getElementById('root')).render(<App/>);

