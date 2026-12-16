import { useCallback, useEffect, useState } from 'react'
import Sidebar from './Sidebar.jsx'
import Topbar from './Topbar.jsx'
import { StatCard, PageCountFooter, TH, FilterSelect, SearchInput, DotsMenu } from './ui.jsx'
import { contentApi, adminApi, calendarApi } from '../../lib/api.js'
import { timeAgo, StatusCell, UrgencyPill, menuItemsFor } from '../../lib/format.jsx'
import { useRealtimeRefresh } from '../../lib/useRealtimeRefresh.js'

const TABS = [
  { id: 'all', label: 'All', type: '' },
  { id: 'news', label: 'News', type: 'News' },
  { id: 'announcements', label: 'Announcements', type: 'Announcement' },
  { id: 'events', label: 'Events', type: 'Event' },
  { id: 'calendar', label: 'Calendar', type: 'Calendar' },
]

const SourcePill = ({ name }) => (
  <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#E5E7EB] bg-white px-3 py-[5px] text-[13px] font-medium leading-4 text-[#4B5563]">
    <svg viewBox="0 0 12 12" className="h-3 w-3" stroke="#667085" strokeWidth="1.2" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 1 2 2.5v3C2 8.5 3.7 10.4 6 11c2.3-.6 4-2.5 4-5.5v-3L6 1Z" />
    </svg>
    {name || 'Official'}
  </span>
)


function CalendarApprovals() {
  const [schools, setSchools] = useState([]);
  const [inst, setInst] = useState('');
  const [rows, setRows] = useState(null);
  const [rejectFor, setRejectFor] = useState(null);
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState('');
  useEffect(() => { adminApi.schools().then((r) => setSchools((Array.isArray(r) ? r : r?.items || []).map((x) => ({ id: x.id, name: x.name })))).catch(() => setSchools([])); }, []);
  const load = (id) => { if (!id) { setRows(null); return Promise.resolve(); } return calendarApi.manage(id).then((r) => setRows((Array.isArray(r) ? r : r?.items || []).filter((c) => c.status === 'PendingApproval'))).catch(() => setRows([])); };
  useRealtimeRefresh(() => load(inst), { enabled: Boolean(inst) })
  const decide = async (id, ok, why) => {
    try {
      if (ok) await calendarApi.publish(id); else await calendarApi.reject(id, why);
      setMsg(ok ? 'Calendar published for that institution.' : 'Calendar rejected with reason.');
      setRejectFor(null); setReason(''); load(inst);
    } catch (e) { setMsg(`Action failed: ${e.message}`); }
  };
  return (
    <div className="flex flex-col overflow-hidden rounded-[10px] border border-[#DBDBDB] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-4">
        <div>
          <h2 className="text-sm font-semibold text-[#344054]">Calendar approvals</h2>
          <p className="text-xs text-[#6B7280]">Review pending academic calendars.</p>
        </div>
        <select className="h-9 rounded-lg border border-[#D1D5DC] bg-white px-3 text-sm" value={inst} onChange={(e) => { setInst(e.target.value); load(e.target.value); }}>
          <option value="">Choose institution…</option>
          {schools.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
      </div>
      {msg && <p role="status" className="mx-4 mb-3 rounded-lg bg-[#F9FAFB] px-3 py-2 text-xs text-[#6B7280]">{msg}</p>}
      <div className="overflow-x-auto px-4">
        <table className="w-full min-w-[700px] table-fixed border-collapse" data-cards="true">
          <thead>
            <tr className="h-10">
              <TH sort className="w-[36%]">CALENDAR</TH>
              <TH sort className="w-[18%]">ACADEMIC SESSION</TH>
              <TH sort className="w-[16%]">STATUS</TH>
              <TH sort className="w-[16%]">SUBMITTED</TH>
              <TH className="w-[14%]">ACTION</TH>
            </tr>
          </thead>
          <tbody>
            {rows === null ? (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-sm text-[#6B7280]">Choose an institution to view calendar approvals.</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-sm text-[#6B7280]">No pending calendars for this institution.</td></tr>
            ) : rows.map((c, i) => (
              <tr key={c.id} className={`h-[58px] ${i % 2 === 0 ? 'bg-white' : 'bg-[#FAFAFA]'}`}>
                <td className="px-4 py-2.5 text-sm font-medium text-[#344054]" data-label="CALENDAR">{c.title}</td>
                <td className="px-4 py-2.5 text-[13px] text-[#6B7280]" data-label="ACADEMIC SESSION">{c.academicSession}</td>
                <td className="px-4 py-2.5" data-label="STATUS"><StatusCell status={c.status} /></td>
                <td className="px-4 py-2.5 text-[13px] text-[#6B7280]" data-label="SUBMITTED">{timeAgo(c.submittedAt || c.createdAt || c.publishedAt) || '—'}</td>
                <td className="px-4 py-2.5" data-label="ACTION">
                  <div className="flex gap-2">
                    <button type="button" className="h-8 rounded-lg bg-[#4F46E5] px-3 text-xs font-semibold text-white" onClick={() => decide(c.id, true)}>Approve</button>
                    <button type="button" className="h-8 rounded-lg border border-[#D1D5DC] px-3 text-xs" onClick={() => { setRejectFor(rejectFor === c.id ? null : c.id); setReason(''); }}>Reject</button>
                  </div>
                  {rejectFor === c.id && (
                    <div className="mt-2 flex gap-2">
                      <input className="h-9 min-w-0 flex-1 rounded-lg border border-[#D1D5DC] px-3 text-sm" placeholder="Reason (required)" value={reason} onChange={(e) => setReason(e.target.value)} />
                      <button type="button" className="h-9 shrink-0 rounded-lg bg-[#D92D20] px-3 text-xs font-semibold text-white" disabled={reason.trim().length < 3} onClick={() => decide(c.id, false, reason.trim())}>Confirm</button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows && <PageCountFooter left={`Showing ${rows.length} pending calendars`} />}
    </div>
  );
}

export default function ContentMonitoringPage({ onNavigate, initialTab = 'all', initialCompose = '' }) {
  const [tab, setTab] = useState(initialTab)
  const [composeType, setComposeType] = useState(initialCompose)
  const [composeTitle, setComposeTitle] = useState('')
  const [composeBody, setComposeBody] = useState('')
  const [eventDate, setEventDate] = useState('')
  const [eventTime, setEventTime] = useState('')
  const [eventVenue, setEventVenue] = useState('')
  const [composeBusy, setComposeBusy] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')
  const [q, setQ] = useState('')
  const [statusFilter, setStatusFilter] = useState('All Statuses')
  const [institutionFilter, setInstitutionFilter] = useState('All Institutions')
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [totalViews, setTotalViews] = useState(null)
  const [analyticsError, setAnalyticsError] = useState('')
  const [menu, setMenu] = useState(null)
  const [navOpen, setNavOpen] = useState(false)

  useEffect(() => {
    if (initialTab) setTab(initialTab)
  }, [initialTab])

  useEffect(() => {
    setComposeType(initialCompose)
  }, [initialCompose])

  useEffect(() => {
    adminApi.analytics()
      .then((data) => {
        const rawValue = data?.totals?.uniqueContentViews
        const value = Number(rawValue)
        if (rawValue == null || !Number.isFinite(value)) {
          setAnalyticsError('The analytics response did not include total view data.')
          return
        }
        setTotalViews(value)
      })
      .catch((e) => setAnalyticsError(e.message))
  }, [])

  const load = useCallback((silent = false) => {
    if (!silent) setLoading(true)
    if (!silent) setError('')
    if (tab === 'calendar') {
      setRows([])
      if (!silent) setLoading(false)
      return
    }
    const type = TABS.find((t) => t.id === tab)?.type || ''
    return Promise.all([
      contentApi.list({ type, search: q.trim(), page: 1, pageSize: 20 }),
      adminApi.pending({ page: 1, pageSize: 20 }).catch(() => ({ items: [] })),
    ])
      .then(([pub, pend]) => {
        const published = Array.isArray(pub) ? pub : []
        let pending = (pend?.items || []).map((r) => ({ ...r, status: r.status || 'PendingApproval' }))
        if (type) pending = pending.filter((r) => r.type === type)
        if (q.trim()) {
          const needle = q.trim().toLowerCase()
          pending = pending.filter((r) => `${r.title} ${r.body} ${r.sourceName}`.toLowerCase().includes(needle))
        }
        setRows([...pending, ...published])
      })
      .catch((e) => {
        setRows([])
        setError(e.message)
      })
      .finally(() => { if (!silent) setLoading(false) })
  }, [tab, q])

  useEffect(() => {
    const t = setTimeout(load, 250)
    return () => clearTimeout(t)
  }, [load])

  useEffect(() => {
    const reload = () => load()
    window.addEventListener('cu-content-changed', reload)
    return () => window.removeEventListener('cu-content-changed', reload)
  }, [load])
  useRealtimeRefresh(() => load(true))

  const live = rows.filter((r) => r.status === 'Published').length
  const institutionOptions = ['All Institutions', ...new Set(rows.map((r) => r.institutionName || r.schoolName).filter(Boolean))]
  const shown = rows.filter((r) => {
    const statusMatches = statusFilter === 'All Statuses' || r.status === statusFilter
    const institutionMatches = institutionFilter === 'All Institutions' || (r.institutionName || r.schoolName) === institutionFilter
    return statusMatches && institutionMatches
  })
  const drafts = rows.filter((r) => r.status === 'Draft').length
  const down = rows.filter((r) => r.status === 'Archived').length
  const urgent = rows.filter((r) => r.urgency === 'Urgent').length

  const submitContent = async (event) => {
    event.preventDefault()
    setComposeBusy(true)
    setError('')
    setSuccessMessage('')
    const type = ({ news: 'News', event: 'Event', announcement: 'Announcement' })[composeType]
    try {
      await contentApi.create({
        title: composeTitle.trim(),
        body: composeBody.trim(),
        type,
        ...(composeType === 'event' ? {
          startsAt: new Date(`${eventDate}T${eventTime}`).toISOString(),
          venue: eventVenue.trim(),
        } : {}),
      })
      setComposeType('')
      setComposeTitle('')
      setComposeBody('')
      setEventDate('')
      setEventTime('')
      setEventVenue('')
      setSuccessMessage(composeType === 'event' ? 'Event submitted for review.' : 'Content submitted successfully.')
      window.dispatchEvent(new CustomEvent('cu-content-changed'))
    } catch (e) {
      setError(e.message)
    } finally {
      setComposeBusy(false)
    }
  }

  const STATS = [
    { title: 'Content items', value: String(rows.length).padStart(2, '0'), sub: 'Loaded from API' },
    { title: 'Live', value: String(live).padStart(2, '0'), sub: `${drafts} drafts · ${down} taken down` },
    { title: 'Urgent announcements', value: String(urgent).padStart(2, '0'), sub: 'Live right now' },
    { title: 'Total views', value: totalViews === null ? '—' : totalViews.toLocaleString(), sub: 'Across all content' },
  ]

  return (
    <div className="min-h-screen w-full bg-[#E9E9EA] p-3 md:p-[27px]">
      <div className="flex gap-4 md:gap-6">
        <Sidebar active="content" publishingAs="Campus Update" onNavigate={onNavigate} open={navOpen} onClose={() => setNavOpen(false)} />

        <main className="flex min-w-0 flex-1 flex-col gap-4 md:gap-6">
          <Topbar title="Content monitoring" subtitle="Everything schools publish" onMenu={() => setNavOpen(true)} />
          {successMessage && <p role="status" className="rounded-lg bg-[rgba(16,158,117,0.1)] px-4 py-3 text-sm text-[#109E75]">{successMessage}</p>}

          <div className="flex justify-end">
            <button type="button" onClick={() => setComposeType(tab === 'announcements' ? 'announcement' : tab === 'events' ? 'event' : 'news')} className="h-10 rounded-lg bg-[#4F46E5] px-4 text-sm font-semibold text-white hover:bg-[#4338CA]">
              Create {composeType === 'event' || tab === 'events' ? 'event' : composeType === 'announcement' || tab === 'announcements' ? 'announcement' : 'article'}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-6 xl:grid-cols-4">
            {STATS.map((s) => (
              <StatCard key={s.title} {...s} />
            ))}
          </div>

          {/* A role without analytics access is normal, not an error worth shouting about. */}
          {analyticsError && !/40[13]/.test(analyticsError) && !/failed \(40[13]\)/i.test(analyticsError) && (
            <p className="rounded-lg bg-[#FEF0C7] px-4 py-3 text-sm text-[#B54708]">View totals are unavailable right now.</p>
          )}

          <div className="flex flex-wrap gap-3">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex h-10 items-center gap-2 rounded-lg px-4 text-sm leading-[15.2px] ${
                  tab === t.id ? 'bg-[#4F46E5] font-medium text-white' : 'border border-[#E5E7EB] bg-white text-[#344054]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'calendar' ? (
            <CalendarApprovals />
          ) : (
            <div className="flex flex-col overflow-hidden rounded-[10px] border border-[#DBDBDB] bg-white">
              <div className="flex flex-wrap items-center justify-between gap-4 px-4 pt-6">
                <div className="flex flex-wrap items-center gap-4">
                  <SearchInput placeholder="Search contents, author or audience.." value={q} onChange={(e) => setQ(e.target.value)} />
                  <FilterSelect value={institutionFilter} onChange={setInstitutionFilter} options={institutionOptions} />
                  <FilterSelect value={statusFilter} onChange={setStatusFilter} options={['All Statuses', 'Published', 'PendingApproval', 'Draft', 'Rejected', 'Archived']} />
                </div>
                <button
                  type="button"
                  className="text-sm font-medium leading-[15.2px] text-[#4F46E5]"
                  onClick={() => { setQ(''); setStatusFilter('All Statuses'); setInstitutionFilter('All Institutions'); }}
                >
                  Clear filters
                </button>
              </div>

              {error && (
                <p className="mx-4 mt-4 rounded-lg bg-[#FEE4E2] px-4 py-3 text-sm leading-5 text-[#D92D20]">{error}</p>
              )}

              <div className="flex flex-wrap gap-3 px-4 pt-6">
                {[
                  { label: 'Total:', value: rows.length, filter: 'All Statuses' },
                  { label: 'Live', value: live, filter: 'Published', dot: '#109E75' },
                  { label: 'Draft', value: drafts, filter: 'Draft', dot: '#D85A30' },
                  { label: 'Taken down', value: down, filter: 'Archived', dot: '#D83030' },
                ].map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => setStatusFilter(chip.filter)}
                    className="flex h-11 items-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-5 text-sm leading-[15.2px] text-[#344054]"
                  >
                    {chip.dot && <span className="h-2 w-2 rounded-full" style={{ backgroundColor: chip.dot }} />}
                    <span>{chip.label}</span>
                    <span className="font-semibold">{String(chip.value).padStart(2, '0')}</span>
                  </button>
                ))}
              </div>

              <div className="overflow-x-auto px-4 pt-6">
                <table className="w-full min-w-[1000px] table-fixed border-collapse" data-cards="true">
                  <thead>
                    <tr className="h-10">
                      <TH sort className="w-[24%]">CONTENT</TH>
                      <TH sort className="w-[9%]">TYPE</TH>
                      <TH sort className="w-[12%]">SOURCE</TH>
                      <TH sort className="w-[14%]">INSTITUTION</TH>
                      <TH sort className="w-[15%]">AUDIENCE</TH>
                      <TH sort className="w-[10%]">STATUS</TH>
                      <TH sort className="w-[10%]">REACH · OPENED</TH>
                      <TH className="w-[6%]">ACTION</TH>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-10 text-center text-sm text-[#6B7280]">Loading content…</td>
                      </tr>
                    ) : shown.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-10 text-center text-sm text-[#6B7280]">No content found.</td>
                      </tr>
                    ) : (
                      shown.map((r, i) => (
                        <tr key={r.id} className={`h-[58px] ${i % 2 === 0 ? 'bg-white' : 'bg-[#FAFAFA]'}`}>
                          <td className="px-4 py-2.5" data-label="CONTENT">
                            <div className="flex flex-col gap-1">
                              <span className="truncate text-[15px] font-semibold leading-4 text-[#344054]">{r.title}</span>
                              <span className="truncate text-[13px] leading-[14px] text-[#6B7280]">{r.sourceName || 'Official School'} · {timeAgo(r.publishedAt) || '—'}</span>
                            </div>
                          </td>
                          <td className="px-4 py-2.5" data-label="TYPE"><UrgencyPill urgency={r.urgency} type={r.type} /></td>
                          <td className="px-4 py-2.5" data-label="SOURCE"><SourcePill name={r.sourceName} /></td>
                          <td className="truncate px-4 py-2.5 text-[13px] leading-[14px] text-[#6B7280]" data-label="INSTITUTION">{r.institutionName || r.schoolName || '—'}</td>
                          <td className="truncate px-4 py-2.5 text-[13px] leading-[14px] text-[#6B7280]" data-label="AUDIENCE">{r.audience || r.sourceType || '—'}</td>
                          <td className="px-4 py-2.5" data-label="STATUS"><StatusCell status={r.status} /></td>
                          <td className="whitespace-nowrap px-4 py-2.5 text-[13px] leading-[14px] text-[#6B7280]" data-label="REACH · OPENED">{r.reach ?? '—'} · {r.openRate == null ? '—' : `${r.openRate}%`}</td>
                          <td className="px-4 py-2.5" data-label="ACTION">
                            <DotsMenu
                              open={menu === i}
                              onToggle={() => setMenu(menu === i ? null : i)}
                              items={menuItemsFor(r, () => setMenu(null), (m) => setError(m))}
                            />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <PageCountFooter left={`Showing ${shown.length} results`} />
            </div>
          )}
        </main>
      </div>
      {composeType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={submitContent} className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-5 flex items-start justify-between">
              <div>
                <h2 className="text-lg font-semibold text-[#111827]">
                  {composeType === 'event' ? 'Schedule an event' : composeType === 'announcement' ? 'New announcement' : 'New article'}
                </h2>
                <p className="mt-1 text-sm text-[#6B7280]">Create content for the selected type.</p>
              </div>
              <button type="button" aria-label="Close" onClick={() => setComposeType('')} className="text-xl text-[#6B7280]">×</button>
            </div>
            <label className="mb-4 flex flex-col gap-2 text-sm font-medium text-[#374151]">
              Title
              <input required value={composeTitle} onChange={(e) => setComposeTitle(e.target.value)} className="h-11 rounded-lg border border-[#D1D5DC] px-3 outline-none focus:border-[#4F46E5]" />
            </label>
            <label className="mb-4 flex flex-col gap-2 text-sm font-medium text-[#374151]">
              {composeType === 'event' ? 'Event details' : 'Message'}
              <textarea required rows={5} value={composeBody} onChange={(e) => setComposeBody(e.target.value)} className="resize-y rounded-lg border border-[#D1D5DC] p-3 outline-none focus:border-[#4F46E5]" />
            </label>
            {composeType === 'event' && (
              <div className="mb-4 grid gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-2 text-sm font-medium text-[#374151]">Event date
                  <input required type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} className="h-10 rounded-lg border border-[#D1D5DC] px-3 outline-none focus:border-[#4F46E5]" />
                </label>
                <label className="flex flex-col gap-2 text-sm font-medium text-[#374151]">Start time
                  <input required type="time" value={eventTime} onChange={(e) => setEventTime(e.target.value)} className="h-10 rounded-lg border border-[#D1D5DC] px-3 outline-none focus:border-[#4F46E5]" />
                </label>
                <label className="flex flex-col gap-2 text-sm font-medium text-[#374151] sm:col-span-2">Venue
                  <input required value={eventVenue} onChange={(e) => setEventVenue(e.target.value)} className="h-10 rounded-lg border border-[#D1D5DC] px-3 outline-none focus:border-[#4F46E5]" />
                </label>
              </div>
            )}
            {error && <p role="alert" className="mb-4 rounded-lg bg-[#FEE4E2] px-3 py-2 text-sm text-[#D92D20]">{error}</p>}
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setComposeType('')} className="h-10 rounded-lg border border-[#E5E7EB] px-4 text-sm">Cancel</button>
              <button type="submit" disabled={composeBusy} className="h-10 rounded-lg bg-[#4F46E5] px-4 text-sm font-semibold text-white disabled:opacity-60">
                {composeBusy ? 'Submitting…' : composeType === 'event' ? 'Schedule event' : 'Submit for review'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
