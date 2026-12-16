import { useCallback, useEffect, useMemo, useState } from 'react'
import Sidebar from './Sidebar.jsx'
import Topbar from './Topbar.jsx'
import { StatCard, TH } from './ui.jsx'
import { PlusIcon } from './Icons.jsx'
import { adminApi, contentApi } from '../../lib/api.js'
import { timeAgo } from '../../lib/format.jsx'
import { useRealtimeRefresh } from '../../lib/useRealtimeRefresh.js'

const AD_LABEL = {
  PendingApproval: 'In review',
  Draft: 'In review',
  Published: 'Live',
  Archived: 'Deactivated',
  Rejected: 'Rejected',
}

const FILTERS = ['All', 'In review', 'Live', 'Deactivated', 'Rejected']
const categories = ['Training', 'Job', 'Scholarship', 'Internship', 'Sponsored content', 'Other']
const inputClass = 'h-10 w-full rounded-lg border border-[#D1D5DC] bg-white px-3 text-sm text-[#344054] outline-none focus:border-[#4F46E5]'
const fieldClass = 'flex min-w-0 flex-col gap-1.5 text-xs font-medium text-[#374151]'

const dateValue = (value) => value ? new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'
const fieldValue = (ad, ...keys) => keys.map((key) => ad?.[key]).find((value) => value !== undefined && value !== null && value !== '') || '—'

function AdStatus({ status }) {
  const label = AD_LABEL[status] || status || 'In review'
  const styles = {
    'In review': 'bg-[#EEEDFD] text-[#4F46E5]',
    Live: 'bg-[rgba(16,158,117,0.1)] text-[#109E75]',
    Deactivated: 'bg-[#FEF0C7] text-[#B54708]',
    Rejected: 'bg-[#FEE4E2] text-[#D92D20]',
  }
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${styles[label] || styles['In review']}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {label}
    </span>
  )
}

function Modal({ title, description, onClose, children, width = 'max-w-xl' }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <section className={`max-h-[92vh] w-full ${width} overflow-y-auto rounded-2xl bg-white p-6 shadow-xl`}>
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-[#111827]">{title}</h2>
            {description && <p className="mt-1 text-xs leading-5 text-[#6B7280]">{description}</p>}
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="text-xl leading-5 text-[#6B7280] hover:text-black">×</button>
        </div>
        {children}
      </section>
    </div>
  )
}

function AdForm({ mode, initial, schools, busy, error, onCancel, onSubmit }) {
  const [values, setValues] = useState(() => ({
    title: initial?.title || '',
    body: initial?.body || '',
    category: initial?.category || '',
    advertiser: initial?.sourceName || initial?.advertiser || '',
    email: initial?.advertiserEmail || initial?.contactEmail || initial?.email || '',
    phone: initial?.advertiserPhone || initial?.phoneNumber || initial?.phone || '',
    startsAt: (initial?.startsAt || initial?.startDate || initial?.starts || '').slice(0, 10),
    endsAt: (initial?.endsAt || initial?.endDate || initial?.ends || '').slice(0, 10),
    institutionIds: initial?.institutionIds || (initial?.institutionId ? [String(initial.institutionId)] : []),
  }))

  const set = (key) => (event) => setValues((current) => ({ ...current, [key]: event.target.value }))
  const toggleSchool = (id) => setValues((current) => ({
    ...current,
    institutionIds: current.institutionIds.includes(String(id))
      ? current.institutionIds.filter((value) => value !== String(id))
      : [...current.institutionIds, String(id)],
  }))

  return (
    <form className="flex flex-col gap-4" onSubmit={(event) => { event.preventDefault(); onSubmit(values) }}>
      <label className={fieldClass}>Headline *
        <input required className={inputClass} value={values.title} onChange={set('title')} placeholder="What will students see first" />
      </label>
      <label className={fieldClass}>Message *
        <textarea required rows={3} className="w-full resize-y rounded-lg border border-[#D1D5DC] px-3 py-2 text-sm outline-none focus:border-[#4F46E5]" value={values.body} onChange={set('body')} placeholder="Short description shown to students" />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={fieldClass}>Category *
          <select required className={inputClass} value={values.category} onChange={set('category')}>
            <option value="">Select a category</option>
            {[...categories, ...(values.category && !categories.includes(values.category) ? [values.category] : [])].map((category) => <option key={category}>{category}</option>)}
          </select>
        </label>
        <label className={fieldClass}>Advertiser *
          <input required className={inputClass} value={values.advertiser} onChange={set('advertiser')} />
        </label>
        <label className={fieldClass}>Advertiser email *
          <input required type="email" className={inputClass} value={values.email} onChange={set('email')} placeholder="Email" />
        </label>
        <label className={fieldClass}>Advertiser phone no. *
          <input required className={inputClass} value={values.phone} onChange={set('phone')} placeholder="Phone" />
        </label>
        <label className={fieldClass}>Starts *
          <input required type="date" className={inputClass} value={values.startsAt} onChange={set('startsAt')} />
        </label>
        <label className={fieldClass}>Ends *
          <input required type="date" min={values.startsAt || undefined} className={inputClass} value={values.endsAt} onChange={set('endsAt')} />
        </label>
      </div>
      <fieldset className="rounded-lg border border-[#E5E7EB] p-3">
        <legend className="px-1 text-xs font-medium text-[#374151]">Show at *</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {schools.map((school) => (
            <label key={school.id} className="flex cursor-pointer items-center gap-2 rounded-md border border-[#E5E7EB] px-3 py-2 text-xs text-[#344054]">
              <input type="checkbox" checked={values.institutionIds.includes(String(school.id))} onChange={() => toggleSchool(school.id)} />
              <span className="truncate">{school.name}</span>
            </label>
          ))}
          {!schools.length && <span className="text-xs text-[#6B7280]">No institutions loaded.</span>}
        </div>
      </fieldset>
      {error && <p role="alert" className="rounded-lg bg-[#FEE4E2] px-3 py-2 text-sm text-[#D92D20]">{error}</p>}
      <div className="flex items-center justify-between border-t border-[#F3F4F6] pt-4">
        <button type="button" onClick={onCancel} className="h-10 rounded-lg px-4 text-sm text-[#374151]">Cancel</button>
        <button type="submit" disabled={busy || !values.institutionIds.length} className="h-10 rounded-lg bg-[#4F46E5] px-5 text-sm font-semibold text-white hover:bg-[#4338CA] disabled:opacity-50">
          {busy ? 'Saving…' : mode === 'edit' ? 'Save Changes' : 'Submit for review'}
        </button>
      </div>
    </form>
  )
}

function AdSummary({ ad }) {
  const institutions = Array.isArray(ad.institutions) ? ad.institutions.map((item) => item.name || item).join(', ')
    : Array.isArray(ad.institutionNames) ? ad.institutionNames.join(', ')
      : fieldValue(ad, 'institutionName', 'schoolName')
  const rows = [
    ['Category', fieldValue(ad, 'category')],
    ['Email Address', fieldValue(ad, 'advertiserEmail', 'email')],
    ['Phone Number', fieldValue(ad, 'advertiserPhone', 'phone')],
    ['Institutions', institutions],
    ['Runs', `${dateValue(ad.startsAt || ad.startDate)} → ${dateValue(ad.endsAt || ad.endDate)}`],
    ['Impressions', fieldValue(ad, 'impressions', 'impressionCount')],
  ]
  return (
    <div className="rounded-lg border border-[#E5E7EB] px-4">
      {rows.map(([label, value]) => (
        <div key={label} className="flex min-h-10 items-center justify-between gap-4 border-b border-[#F3F4F6] py-2 last:border-b-0">
          <span className="text-xs text-[#6B7280]">{label}</span>
          <span className="text-right text-xs font-medium text-[#344054]">{value}</span>
        </div>
      ))}
    </div>
  )
}

export default function AdvertisementsPage({ onNavigate, adId }) {
  const [menu, setMenu] = useState(null)
  const [navOpen, setNavOpen] = useState(false)
  const [rows, setRows] = useState([])
  const [schools, setSchools] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('All')
  const [modal, setModal] = useState(null)
  const [busy, setBusy] = useState(false)
  const [reason, setReason] = useState('')
  const [detail, setDetail] = useState(null)

  const load = useCallback((silent = false) => {
    if (!silent) setLoading(true)
    if (!silent) setError('')
    return contentApi.list({ type: 'Advertisement', page: 1, pageSize: 100 })
      .then((data) => setRows(Array.isArray(data) ? data : data?.items || []))
      .catch((e) => { setRows([]); setError(e.message) })
      .finally(() => { if (!silent) setLoading(false) })
  }, [])

  useEffect(() => {
    load()
    adminApi.schools({ pageSize: 100 })
      .then((data) => setSchools(Array.isArray(data) ? data : data?.items || []))
      .catch((e) => setError(e.message))
    window.addEventListener('cu-content-changed', load)
    return () => window.removeEventListener('cu-content-changed', load)
  }, [load])
  useRealtimeRefresh(() => load(true))

  useEffect(() => {
    if (!adId) {
      setDetail(null)
      return
    }
    const listed = rows.find((item) => String(item.id) === String(adId))
    if (listed) setDetail(listed)
    contentApi.get(adId).then(setDetail).catch((e) => {
      if (!listed) setError(e.message)
    })
  }, [adId, rows])

  const counts = useMemo(() => ({
    All: rows.length,
    'In review': rows.filter((item) => AD_LABEL[item.status] === 'In review').length,
    Live: rows.filter((item) => AD_LABEL[item.status] === 'Live').length,
    Deactivated: rows.filter((item) => AD_LABEL[item.status] === 'Deactivated').length,
    Rejected: rows.filter((item) => AD_LABEL[item.status] === 'Rejected').length,
  }), [rows])
  const visible = rows.filter((item) => filter === 'All' || AD_LABEL[item.status] === filter)
  const liveAds = rows.filter((item) => AD_LABEL[item.status] === 'Live')
  const stats = [
    { title: 'In review', value: String(counts['In review']).padStart(2, '0'), sub: 'Awaiting approval' },
    { title: 'Live', value: String(counts.Live).padStart(2, '0'), sub: 'Visible to students' },
    { title: 'Deactivated', value: String(counts.Deactivated).padStart(2, '0'), sub: 'No longer displayed' },
    { title: 'Rejected', value: String(counts.Rejected).padStart(2, '0'), sub: 'Never published' },
  ]

  const action = async (item, status, extra = {}) => {
    setBusy(true)
    setError('')
    try {
      await contentApi.setStatus(item.id, status, extra)
      setModal(null)
      setReason('')
      window.dispatchEvent(new CustomEvent('cu-content-changed'))
      if (adId) contentApi.get(item.id).then(setDetail).catch(() => {})
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const saveAd = async (values) => {
    setBusy(true)
    setError('')
    const payload = {
      title: values.title.trim(),
      body: values.body.trim(),
      type: 'Advertisement',
      category: values.category,
      sourceName: values.advertiser.trim(),
      advertiserEmail: values.email.trim(),
      advertiserPhone: values.phone.trim(),
      startsAt: values.startsAt,
      endsAt: values.endsAt,
      institutionIds: values.institutionIds,
    }
    try {
      if (modal.type === 'edit') {
        await contentApi.update(modal.ad.id, payload)
        setModal(null)
        load()
      } else {
        const created = await contentApi.create(payload)
        setModal({ type: 'success', ad: { ...payload, ...created } })
        load()
      }
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const statusActionItems = (item) => {
    const items = [{ label: 'View Details', onClick: () => { window.location.hash = `/ads/${item.id}` } }]
    if (AD_LABEL[item.status] === 'In review') {
      items.push({ label: 'Edit', onClick: () => setModal({ type: 'edit', ad: item }) })
      items.push({ label: 'Approve and Publish', onClick: () => action(item, 'Published') })
      items.push({ label: 'Reject', danger: true, onClick: () => { setReason(''); setModal({ type: 'reject', ad: item }) } })
    }
    if (AD_LABEL[item.status] === 'Live') {
      items.push({ label: 'Edit', onClick: () => setModal({ type: 'edit', ad: item }) })
      items.push({ label: 'Deactivate', danger: true, onClick: () => { setReason(''); setModal({ type: 'deactivate', ad: item }) } })
    }
    if (AD_LABEL[item.status] === 'Deactivated') items.push({ label: 'Reactivate', onClick: () => action(item, 'Published') })
    return items
  }

  const page = (
    <div className="min-h-screen w-full bg-[#E9E9EA] p-3 md:p-[27px]">
      <div className="flex gap-4 md:gap-6">
        <Sidebar active="ads" publishingAs="Campus Update" onNavigate={onNavigate} open={navOpen} onClose={() => setNavOpen(false)} />
        <main className="flex min-w-0 flex-1 flex-col gap-4 md:gap-6">
          <Topbar title="Advertisements" subtitle="Reviewed before anything goes live" onMenu={() => setNavOpen(true)} />
          {error && <p role="alert" className="rounded-lg bg-[#FEE4E2] px-4 py-3 text-sm text-[#D92D20]">{error}</p>}
          {adId && detail ? (
            <>
              <nav className="flex items-center gap-2 text-xs text-[#6B7280]">
                <button type="button" onClick={() => { window.location.hash = '/ads' }} className="hover:text-[#4F46E5]">Advertisements</button>
                <span>›</span><span className="font-medium text-[#4F46E5]">{detail.title}</span>
              </nav>
              <section className="rounded-lg border border-[#E5E7EB] bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-semibold text-[#1F2937]">{detail.title}</h2><AdStatus status={detail.status} /></div>
                    <p className="mt-1 text-xs text-[#6B7280]">{detail.sourceName || detail.advertiser || '—'}</p>
                    <span className="mt-2 inline-flex rounded-full bg-[rgba(16,158,117,0.1)] px-2 py-1 text-[10px] font-medium text-[#109E75]">Sponsored</span>
                    <h3 className="mt-3 text-sm font-medium text-[#344054]">{detail.title}</h3>
                    <p className="mt-1 text-xs leading-5 text-[#6B7280]">{detail.body}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => setModal({ type: 'edit', ad: detail })} className="h-9 rounded-lg border border-[#E5E7EB] px-3 text-xs">Edit</button>
                    {AD_LABEL[detail.status] === 'In review' && <button type="button" onClick={() => action(detail, 'Published')} className="h-9 rounded-lg bg-[#4F46E5] px-3 text-xs font-semibold text-white">Approve and Publish</button>}
                    {AD_LABEL[detail.status] === 'In review' && <button type="button" onClick={() => setModal({ type: 'reject', ad: detail })} className="h-9 rounded-lg border border-[#FEE4E2] px-3 text-xs text-[#D92D20]">Reject</button>}
                    {AD_LABEL[detail.status] === 'Live' && <button type="button" onClick={() => setModal({ type: 'deactivate', ad: detail })} className="h-9 rounded-lg border border-[#FEE4E2] px-3 text-xs text-[#D92D20]">Deactivate</button>}
                  </div>
                </div>
              </section>
              <section className="rounded-lg border border-[#E5E7EB] bg-white p-5">
                <h3 className="mb-3 text-sm font-semibold text-[#4F46E5]">Information</h3>
                <AdSummary ad={detail} />
              </section>
              <section className="rounded-lg border border-[#E5E7EB] bg-white p-5">
                <h3 className="mb-3 text-sm font-semibold text-[#4F46E5]">Recent Activity Log</h3>
                {Array.isArray(detail.activityLog) && detail.activityLog.length ? (
                  <div className="divide-y divide-[#F3F4F6]">
                    {detail.activityLog.map((activity, index) => <div key={activity.id || index} className="flex justify-between gap-4 py-3 text-xs"><span>{activity.action}</span><span className="text-[#6B7280]">{activity.details} · {timeAgo(activity.createdAt)}</span></div>)}
                  </div>
                ) : <p className="text-xs text-[#6B7280]">No activity recorded.</p>}
              </section>
            </>
          ) : adId ? (
            <div className="rounded-lg border border-[#E5E7EB] bg-white p-8 text-center text-sm text-[#6B7280]">{loading ? 'Loading advertisement…' : 'Advertisement not found.'}</div>
          ) : (
            <>
              <div className="flex justify-end">
                <button type="button" onClick={() => setModal({ type: 'create' })} className="flex h-11 items-center gap-2 rounded-lg bg-[#4F46E5] px-5 text-sm font-semibold text-white hover:bg-[#4338CA]">
                  <PlusIcon className="h-4 w-4" stroke="#fff" /> Submit advertisement
                </button>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">{stats.map((stat) => <StatCard key={stat.title} {...stat} />)}</div>
              <div className="flex flex-wrap gap-2">
                {FILTERS.map((item) => (
                  <button key={item} type="button" onClick={() => setFilter(item)} className={`flex h-9 items-center gap-2 rounded-lg border px-3 text-xs ${filter === item ? 'border-[#4F46E5] bg-[#4F46E5] text-white' : 'border-[#E5E7EB] bg-white text-[#4B5563]'}`}>
                    {item} <span className="font-semibold">{String(counts[item]).padStart(2, '0')}</span>
                  </button>
                ))}
              </div>
              <div className="overflow-hidden rounded-lg border border-[#DBDBDB] bg-white">
                <div className="overflow-x-auto px-4 pt-3">
                  <table className="w-full min-w-[950px] table-fixed border-collapse" data-cards="true">
                    <thead><tr className="h-9">
                      <TH className="w-[23%]">Placement</TH><TH className="w-[12%]">Category</TH><TH className="w-[16%]">Advertiser</TH><TH className="w-[20%]">Runs</TH><TH className="w-[13%]">Status</TH><TH className="w-[10%]">Impressions</TH><TH className="w-[6%]">Action</TH>
                    </tr></thead>
                    <tbody>
                      {loading ? <tr><td colSpan={7} className="px-4 py-10 text-center text-sm text-[#6B7280]">Loading advertisements…</td></tr>
                        : visible.length === 0 ? <tr><td colSpan={7} className="px-4 py-10 text-center text-sm text-[#6B7280]">No advertisements found.</td></tr>
                          : visible.map((item, index) => (
                            <tr key={item.id} className={`h-[58px] border-t border-[#F3F4F6] ${index % 2 ? 'bg-[#FAFAFA]' : 'bg-white'}`}>
                              <td className="px-3 py-2" data-label="PLACEMENT"><button type="button" onClick={() => { window.location.hash = `/ads/${item.id}` }} className="block truncate text-left text-xs font-semibold text-[#344054] hover:text-[#4F46E5]">{item.title}</button><span className="text-[10px] text-[#6B7280]">{item.institutionName || item.schoolName || 'Campus Update'} · submitted {timeAgo(item.createdAt || item.submittedAt) || 'recently'}</span></td>
                              <td className="px-3 text-xs text-[#4B5563]" data-label="CATEGORY"><span className="rounded-full border border-[#E5E7EB] px-2 py-1">{item.category || '—'}</span></td>
                              <td className="truncate px-3 text-xs text-[#6B7280]" data-label="ADVERTISER">{item.sourceName || item.advertiser || '—'}</td>
                              <td className="px-3 text-xs text-[#6B7280]" data-label="RUNS">{dateValue(item.startsAt || item.startDate)} → {dateValue(item.endsAt || item.endDate)}</td>
                              <td className="px-3" data-label="STATUS"><AdStatus status={item.status} /></td>
                              <td className="px-3 text-xs text-[#6B7280]" data-label="IMPRESSIONS">{fieldValue(item, 'impressions', 'impressionCount')}</td>
                              <td className="relative px-3 text-right" data-label="ACTION">
                                <button type="button" aria-label={`Actions for ${item.title}`} onClick={() => setMenu(menu === item.id ? null : item.id)} className="h-8 w-8 rounded text-lg text-[#6B7280] hover:bg-[#F3F4F6]">···</button>
                                {menu === item.id && <div className="absolute right-3 top-10 z-30 w-48 rounded-lg border border-[#E5E7EB] bg-white p-1 text-left shadow-lg">{statusActionItems(item).map((actionItem) => <button key={actionItem.label} type="button" onClick={() => { setMenu(null); actionItem.onClick() }} className={`block w-full rounded px-3 py-2 text-xs hover:bg-[#F9FAFB] ${actionItem.danger ? 'text-[#D92D20]' : 'text-[#344054]'}`}>{actionItem.label}</button>)}</div>}
                              </td>
                            </tr>
                          ))}
                    </tbody>
                  </table>
                </div>
                <div className="border-t border-[#E5E7EB] px-4 py-3 text-xs text-[#6B7280]">Showing {visible.length} of {rows.length} advertisements</div>
              </div>
              <section className="rounded-lg border border-[#E5E7EB] bg-white p-4">
                <h2 className="mb-3 text-sm font-semibold text-[#4F46E5]">Displayed to students right now</h2>
                {liveAds.length ? (
                  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {liveAds.slice(0, 3).map((item) => (
                      <article key={item.id} className="rounded-lg border border-[#E5E7EB] p-3">
                        <span className="inline-flex rounded-full bg-[#EEEDFD] px-2 py-1 text-[10px] font-medium text-[#4F46E5]">Sponsored</span>
                        <h3 className="mt-2 text-xs font-semibold text-[#344054]">{item.title}</h3>
                        <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-[#6B7280]">{item.body}</p>
                      </article>
                    ))}
                  </div>
                ) : <p className="text-xs text-[#6B7280]">No advertisements are currently live.</p>}
              </section>
            </>
          )}
        </main>
      </div>
    </div>
  )

  return (
    <>
      {page}
      {modal?.type === 'create' && <Modal title="Submit an advertisement for review" description="It is reviewed by Campus Update and enters review. It cannot be shown to students until a platform administrator approves it." onClose={() => { setModal(null); setError('') }}><AdForm mode="create" schools={schools} busy={busy} error={error} onCancel={() => { setModal(null); setError('') }} onSubmit={saveAd} /></Modal>}
      {modal?.type === 'edit' && <Modal title="Edit Advertisement" description="Update administrator details." onClose={() => { setModal(null); setError('') }}><AdForm mode="edit" initial={modal.ad} schools={schools} busy={busy} error={error} onCancel={() => { setModal(null); setError('') }} onSubmit={saveAd} /></Modal>}
      {modal?.type === 'success' && (
        <Modal title="Advertisement Added Successfully" description={`${modal.ad.title} has been successfully added to the system.`} onClose={() => setModal(null)} width="max-w-lg">
          <AdSummary ad={modal.ad} />
          <div className="mt-5 flex justify-between"><button type="button" onClick={() => setModal(null)} className="h-10 rounded-lg border border-[#E5E7EB] px-4 text-sm">Close</button><button type="button" onClick={() => setModal(null)} className="h-10 rounded-lg bg-[#4F46E5] px-4 text-sm font-semibold text-white">Back to Ads Management</button></div>
        </Modal>
      )}
      {(modal?.type === 'deactivate' || modal?.type === 'reject') && (
        <Modal title={modal.type === 'deactivate' ? 'Deactivate this advertisement?' : 'Reject this advertisement?'} description={modal.type === 'deactivate' ? `Are you sure you want to deactivate ${modal.ad.title}? It will be removed from students’ feeds immediately.` : `Reject ${modal.ad.title} and prevent it from being published.`} onClose={() => setModal(null)} width="max-w-md">
          <AdSummary ad={modal.ad} />
          <label className="mt-4 flex flex-col gap-2 text-xs font-medium text-[#374151]">Reason *
            <textarea required minLength={3} rows={3} value={reason} onChange={(event) => setReason(event.target.value)} className="rounded-lg border border-[#D1D5DC] p-3 text-sm outline-none focus:border-[#4F46E5]" placeholder="Enter reason…" />
          </label>
          {error && <p role="alert" className="mt-3 text-sm text-[#D92D20]">{error}</p>}
          <div className="mt-5 flex justify-between"><button type="button" onClick={() => setModal(null)} className="h-10 rounded-lg border border-[#E5E7EB] px-4 text-sm">Cancel</button><button type="button" disabled={busy || reason.trim().length < 3} onClick={() => action(modal.ad, modal.type === 'deactivate' ? 'Archived' : 'Rejected', { reason: reason.trim() })} className={`h-10 rounded-lg px-4 text-sm font-semibold text-white disabled:opacity-50 ${modal.type === 'deactivate' ? 'bg-[#E4582C]' : 'bg-[#D92D20]'}`}>{busy ? 'Saving…' : modal.type === 'deactivate' ? 'Deactivate Advertisement' : 'Reject Advertisement'}</button></div>
        </Modal>
      )}
    </>
  )
}
