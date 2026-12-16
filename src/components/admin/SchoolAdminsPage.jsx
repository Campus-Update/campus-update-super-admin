import { useEffect, useState } from 'react'
import Sidebar from './Sidebar.jsx'
import Topbar from './Topbar.jsx'
import { StatCard, StatusBadge, AvatarChip, PageCountFooter, TH, FilterSelect, SearchInput, DotsMenu } from './ui.jsx'
import { AdminFormModal, SuccessModal, ConfirmActionModal } from './modals.jsx'
import { usersApi, adminApi, adminsApi } from '../../lib/api.js'
import { getSavedSchools, mergeSchools } from '../../lib/schoolStorage.js'
import { timeAgo } from '../../lib/format.jsx'
import { PlusIcon, ViewSmIcon, EditSmIcon, PowerOffIcon, TrashIcon } from './Icons.jsx'
import { useRealtimeRefresh } from '../../lib/useRealtimeRefresh.js'

const ROLE_LABEL = { LeadSchoolAdmin: 'Institution administrator', CollegeAdmin: 'College administrator', CourseRep: 'Course representative', FacultyAdmin: 'Faculty administrator', DepartmentAdmin: 'Department administrator', NewsAdmin: 'News administrator', CalendarAdmin: 'Calendar administrator', SchoolAdmin: 'Institution administrator', InstitutionAdmin: 'Institution administrator', SuperAdmin: 'Platform administrator' }
const pad = (n) => String(n).padStart(2, '0')

// The lead-admin endpoint requires names and a password. Names are derived from the
// email and a throwaway password is generated so the invite can still be a link.
function namesFromEmail(email) {
  const local = String(email || '').split('@')[0].replace(/[^a-zA-Z0-9]+/g, ' ').trim();
  const words = local.split(/\s+/).filter(Boolean).map((w) => w.charAt(0).toUpperCase() + w.slice(1));
  return { firstName: words[0] || 'New', lastName: words.slice(1).join(' ') || 'Administrator' };
}

function tempPassword() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = new Uint8Array(10);
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  const body = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
  return `Cu${body}1#`;
}

export default function SchoolAdminsPage({ onNavigate }) {
  const [leadOpen, setLeadOpen] = useState(false)
  const [lf, setLf] = useState({ email: '', institutionId: '' })
  const [leadErr, setLeadErr] = useState('')
  const [leadBusy, setLeadBusy] = useState(false)
  const [leadMsg, setLeadMsg] = useState('')
  const [schoolsList, setSchoolsList] = useState([])
  const createLead = async (e) => {
    e.preventDefault(); setLeadBusy(true); setLeadErr('');
    try { await adminsApi.createLead({ ...lf, ...namesFromEmail(lf.email), password: tempPassword() }); setLeadMsg('Invitation sent. The lead administrator can set up their account from the email.'); setLeadOpen(false); setLf({ email: '', institutionId: '' }); load(); }
    catch (e2) { setLeadErr(e2.message); } finally { setLeadBusy(false); }
  };
  const [menu, setMenu] = useState(null)
  const [modal, setModal] = useState(null)
  const [navOpen, setNavOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')
  const [adminResult, setAdminResult] = useState(null)
  const [admins, setAdmins] = useState([])
  const [roleFilter, setRoleFilter] = useState('All roles')
  const [institutionFilter, setInstitutionFilter] = useState('All Institutions')
  const [statusFilter, setStatusFilter] = useState('All Statuses')
  const [search, setSearch] = useState('')
  const [noAdminSchools, setNoAdminSchools] = useState(0)
  const [confirm, setConfirm] = useState(null)
  const [actionBusy, setActionBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  const [flash, setFlash] = useState('')
  const load = () => {
    return Promise.all([
      adminApi.users({ pageSize: 200 }).then((d) => setAdmins((d?.items || []).filter((u) => !['Student', 'Staff', 'SuperAdmin'].includes(u.role)))).catch(() => setAdmins([])),
      adminApi.schools({ pageSize: 100 }).then((d) => { const items = d?.items || []; setNoAdminSchools(items.filter((s) => (s.adminCount ?? 0) === 0).length); setSchoolsList(mergeSchools(items, getSavedSchools())); }).catch(() => setSchoolsList(getSavedSchools())),
    ])
  }
  useEffect(() => { load() }, [])
  useRealtimeRefresh(load)

  // The API has two separate switches: isActive (account activated) and isSuspended (blocked by an admin).
  const isAdminSuspended = (a) => !!a.isSuspended
  const isAdminActive = (a) => a.isActive !== false && !a.isSuspended
  const statusOf = (a) => (a.isSuspended ? 'Suspended' : a.isActive === false ? 'Pending' : 'Active')
  const active = admins.filter(isAdminActive).length
  const institutionOptions = ['All Institutions', ...new Set([
    ...schoolsList.map((school) => school.name),
    ...admins.map((admin) => admin.institutionName),
  ].filter(Boolean))]
  const visible = admins.filter((r) => {
    const roleMatches = roleFilter === 'All roles' || (ROLE_LABEL[r.role] || r.role) === roleFilter
    const institutionMatches = institutionFilter === 'All Institutions' || r.institutionName === institutionFilter
    const statusMatches = statusFilter === 'All Statuses'
      || (statusFilter === 'Active' && statusOf(r) === 'Active')
      || (statusFilter === 'Pending' && statusOf(r) === 'Pending')
      || (statusFilter === 'Suspended' && statusOf(r) === 'Suspended')
    const haystack = `${r.firstName || ''} ${r.lastName || ''} ${r.email || ''} ${r.institutionName || ''}`.toLowerCase()
    return roleMatches && institutionMatches && statusMatches && (!search.trim() || haystack.includes(search.trim().toLowerCase()))
  })
  const clearFilters = () => {
    setSearch('')
    setRoleFilter('All roles')
    setInstitutionFilter('All Institutions')
    setStatusFilter('All Statuses')
  }
  const stats = [
    { title: 'School administrators', value: pad(admins.length), sub: 'On the platform' },
    { title: 'Active', value: pad(active), sub: 'Can sign in and publish' },
    { title: 'Suspended', value: pad(admins.filter(isAdminSuspended).length), sub: 'Cannot sign in' },
    { title: 'Schools without an admin', value: pad(noAdminSchools), sub: 'Live or onboarding' },
  ]

  const addAdmin = async (f) => {
    setBusy(true)
    setFormError('')
    try {
      await usersApi.createAdmin({
        email: f.email,
        institutionId: f.institutionId,
        role: f.role,
        collegeId: f.collegeId,
        facultyId: f.facultyId,
        departmentId: f.departmentId,
        programmeId: f.programmeId,
        academicLevelId: f.academicLevelId,
      })
      setAdminResult(f)
      load()
      setModal('success')
    } catch (e) {
      setFormError(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen w-full bg-[#E9E9EA] p-3 md:p-[27px]">
      <div className="flex gap-4 md:gap-6">
        <Sidebar active="admins" publishingAs="Campus Update" onNavigate={onNavigate} open={navOpen} onClose={() => setNavOpen(false)} />

        <main className="flex min-w-0 flex-1 flex-col gap-4 md:gap-6">
          <div className="flex flex-col gap-4">
            <Topbar title="School administrators" subtitle="Who can publish, and where" onMenu={() => setNavOpen(true)} />
            {leadMsg && <p role="status" className="rounded-lg bg-[#ECFDF3] px-4 py-3 text-sm text-[#027A48]">{leadMsg}</p>}
            <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setModal('add')}
                className="flex h-[54px] w-full shrink-0 items-center justify-center gap-3 rounded-[10px] bg-[#4F46E5] px-7 text-base font-semibold leading-[22px] text-white hover:bg-[#4338CA] md:h-[66px] md:w-auto"
              >
                <PlusIcon className="h-5 w-5" stroke="#fff" />
                Add New Administrator
              </button>
              <button
                type="button"
                onClick={() => setLeadOpen(true)}
                className="flex h-[54px] w-full shrink-0 items-center justify-center gap-3 rounded-[10px] border border-[#4F46E5] bg-white px-7 text-base font-semibold leading-[22px] text-[#4F46E5] hover:bg-[#EEEDFD] md:h-[66px] md:w-auto"
              >
                Add Lead Admin
              </button>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-6 xl:grid-cols-4">
            {stats.map((s) => (
              <StatCard key={s.title} {...s} />
            ))}
          </div>

          {/* Table card */}
          <div className="flex flex-col overflow-hidden rounded-[10px] border border-[#DBDBDB] bg-white">
            {/* Filter bar */}
            <div className="flex flex-col gap-4 px-4 pt-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex w-full max-w-[640px] flex-wrap items-center gap-4">
                <SearchInput placeholder="Search by name, email or institution" value={search} onChange={(e) => setSearch(e.target.value)} />
                <FilterSelect value={roleFilter} onChange={setRoleFilter} options={['All roles', 'Institution administrator', 'College administrator', 'Faculty administrator', 'Department administrator', 'Course representative', 'News administrator', 'Calendar administrator']} />
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <FilterSelect value={institutionFilter} onChange={setInstitutionFilter} options={institutionOptions} />
                <FilterSelect value={statusFilter} onChange={setStatusFilter} options={['All Statuses', 'Active', 'Pending', 'Suspended']} />
                <button type="button" onClick={clearFilters} className="text-sm font-medium leading-[15.2px] text-[#4F46E5]">
                  Clear filters
                </button>
              </div>
            </div>

            {flash ? (
              <div className="mx-4 mt-4 rounded-lg bg-[#ECFDF3] px-4 py-2.5 text-sm leading-5 text-[#027A48]">{flash}</div>
            ) : null}

            <div className="flex flex-wrap gap-3 px-4 pt-6">
              {[
                { label: 'Total:', value: admins.length, filter: 'All Statuses' },
                { label: 'Active', value: active, filter: 'Active', dot: '#109E75' },
                { label: 'Suspended', value: admins.filter(isAdminSuspended).length, filter: 'Suspended', dot: '#D85A30' },
              ].map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => setStatusFilter(chip.filter)}
                  className="flex h-11 items-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-5 text-sm leading-[15.2px] text-[#344054]"
                >
                  {chip.dot && <span className="h-2 w-2 rounded-full" style={{ backgroundColor: chip.dot }} />}
                  <span>{chip.label}</span>
                  <span className="font-semibold">{pad(chip.value)}</span>
                </button>
              ))}
            </div>

            {/* Table */}
            <div className="overflow-x-auto px-4 pt-6">
              <table className="w-full min-w-[1000px] table-fixed border-collapse" data-cards="true">
                <thead>
                  <tr className="h-10">
                    <TH sort className="w-[22%]">ADMINISTRATOR</TH>
                    <TH className="w-[16%]">ROLE</TH>
                    <TH sort className="w-[14%]">INSTITUTIONS</TH>
                    <TH sort className="w-[19%]">SCOPE</TH>
                    <TH sort className="w-[10%]">STATUS</TH>
                    <TH sort className="w-[12%]">LAST ACTIVE</TH>
                    <TH sort className="w-[7%]">ACTION</TH>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((r, i) => (
                    <tr key={r.id || i} className="h-[58px] bg-white">
                      <td className="whitespace-nowrap px-4 py-2.5" data-label="ADMINISTRATOR">
                        <div className="flex items-center gap-4">
                          <AvatarChip name={`${(r.firstName || '?')[0]}${(r.lastName || '')[0] || ''}`.toUpperCase()} />
                          <div className="flex flex-col gap-1">
                            <span className="text-[15px] font-semibold leading-4 text-[#344054]">{`${r.firstName || ''} ${r.lastName || ''}`.trim() || r.email}</span>
                            <span className="text-[13px] leading-[14px] text-[#6B7280]">{r.email}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-[13px] leading-[14px] text-[#344054]" data-label="ROLE">{ROLE_LABEL[r.role] || r.role}</td>
                      <td className="px-4 py-2.5 text-[13px] leading-[14px] text-[#344054]" data-label="INSTITUTIONS">
                        <span className="block truncate" title={r.institutionName || '—'}>{r.institutionName || '—'}</span>
                      </td>
                      <td className="px-4 py-2.5 text-[13px] leading-[14px] text-[#344054]" data-label="SCOPE">
                        <span className="block truncate" title="Full publishing rights, institution-wide">Full publishing rights, institution-wide</span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5" data-label="STATUS">
                        <StatusBadge label={statusOf(r)} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-[13px] leading-[14px] text-[#344054]" data-label="LAST ACTIVE">{r.lastActiveAt ? timeAgo(r.lastActiveAt) : 'Not signed in yet'}</td>
                      <td className="whitespace-nowrap px-4 py-2.5" data-label="ACTION">
                        <DotsMenu
                          open={menu === i}
                          onToggle={() => setMenu(menu === i ? null : i)}
                          items={[
                            { label: 'View Details', icon: <ViewSmIcon />, onClick: () => setMenu(null) },
                            { label: 'Edit School', icon: <EditSmIcon />, onClick: () => { setMenu(null); setModal('edit') } },
                            {
                              label: isAdminSuspended(r) ? 'Reactivate' : 'Deactivate',
                              icon: <PowerOffIcon />,
                              onClick: () => { setMenu(null); setActionError(''); setConfirm({ admin: r, next: isAdminSuspended(r) }) },
                            },
                            {
                              label: 'Delete administrator',
                              icon: <TrashIcon className="h-4 w-4" stroke="#D92D20" />,
                              danger: true,
                              onClick: () => { setMenu(null); setActionError(''); setConfirm({ admin: r, kind: 'delete' }) },
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  ))}
                  {visible.length === 0 && (
                    <tr className="border-t border-[#EDEDF0]">
                      <td colSpan={7} className="px-4 py-10 text-center text-sm leading-5 text-[#6B7280]">No school administrators yet. Use Add administrator to create one.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <PageCountFooter left={`Showing ${visible.length ? `1–${visible.length}` : 0} of ${visible.length} results`} />
          </div>
        </main>
      {leadOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={createLead} className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <h2 className="text-sm font-semibold">Provision a lead administrator</h2>
            <p className="mb-3 text-xs text-[#6B7280]">An invitation will be sent so the lead administrator can complete their account setup and choose their own password.</p>
            <div className="grid gap-2">
              <input className="h-10 rounded-lg border border-[#D1D5DC] px-3 text-sm" type="email" placeholder="Email" required value={lf.email} onChange={(e) => setLf({ ...lf, email: e.target.value })} />
              <select className="h-10 rounded-lg border border-[#D1D5DC] px-3 text-sm" required value={lf.institutionId} onChange={(e) => setLf({ ...lf, institutionId: e.target.value })}>
                <option value="">Institution…</option>
                {schoolsList.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
              {leadErr && <p className="text-xs text-red-600">{leadErr}</p>}
              <div className="flex justify-end gap-2">
                <button type="button" className="h-9 rounded-lg border border-[#D1D5DC] px-3 text-sm" onClick={() => setLeadOpen(false)}>Cancel</button>
                <button type="submit" className="h-9 rounded-lg bg-[#4F46E5] px-3 text-sm font-semibold text-white" disabled={leadBusy}>{leadBusy ? 'Sending…' : 'Send invite'}</button>
              </div>
            </div>
          </form>
        </div>
      )}
      </div>

      {modal === 'add' && <AdminFormModal mode="add" onClose={() => setModal(null)} onSubmit={addAdmin} error={formError} busy={busy} />}
      {modal === 'success' && <SuccessModal
        onClose={() => setModal(null)}
        email={adminResult?.email}
        role={ROLE_LABEL[adminResult?.role] || adminResult?.role}
        institution={schoolsList.find((school) => String(school.id) === String(adminResult?.institutionId))?.name}
        scope={adminResult?.scope}
      />}
      {modal === 'edit' && <AdminFormModal mode="edit" onClose={() => setModal(null)} />}
      {confirm ? (
        <ConfirmActionModal
          title={confirm.kind === 'delete'
            ? 'Permanently delete this administrator?'
            : confirm.next ? 'Activate this administrator?' : 'Deactivate this administrator?'}
          description={confirm.kind === 'delete'
            ? `This will permanently delete ${`${confirm.admin.firstName || ''} ${confirm.admin.lastName || ''}`.trim() || confirm.admin.email || 'this administrator'} and cannot be undone.`
            : confirm.next
              ? `${confirm.admin.firstName || ''} ${confirm.admin.lastName || ''} will be able to sign in and publish again.`.trim()
              : `${confirm.admin.firstName || ''} ${confirm.admin.lastName || ''} will lose access immediately. Their content is kept.`.trim()}
          confirmLabel={confirm.kind === 'delete'
            ? 'Delete Administrator'
            : confirm.next ? 'Activate Administrator' : 'Deactivate Administrator'}
          tone={confirm.kind === 'delete' ? 'danger' : confirm.next ? 'primary' : 'warning'}
          reason={confirm.kind !== 'delete' && !confirm.next}
          busy={actionBusy}
          error={actionError}
          onCancel={() => { setConfirm(null); setActionError('') }}
          onConfirm={async (reason) => {
            setActionBusy(true); setActionError('')
            try {
              if (confirm.kind === 'delete') {
                await usersApi.delete(confirm.admin.id)
                setFlash('Administrator deleted.')
              } else {
                await usersApi.suspend(confirm.admin.id, !confirm.next, confirm.next ? 'Reactivated by Super Admin' : reason)
                setFlash(confirm.next ? 'Administrator activated.' : 'Administrator deactivated.')
              }
              setConfirm(null)
              load()
            } catch (e) {
              setActionError(e.message || 'That did not work. Try again.')
            } finally {
              setActionBusy(false)
            }
          }}
        />
      ) : null}
    </div>
  )
}
