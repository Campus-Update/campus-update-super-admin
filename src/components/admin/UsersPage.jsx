import { useEffect, useMemo, useState } from 'react'
import Sidebar from './Sidebar.jsx'
import Topbar from './Topbar.jsx'
import { StatCard, StatusBadge, AvatarChip, PageCountFooter, TH, FilterSelect, SearchInput, DotsMenu, ModalShell } from './ui.jsx'
import { AdminFormModal, ConfirmActionModal, DeactivateModal, DeleteModal, InstitutionsModal, SuspendModal } from './modals.jsx'
import { ViewSmIcon, AssignIcon, OctagonPauseIcon, PowerOffIcon, TrashIcon } from './Icons.jsx'
import { adminApi, usersApi } from '../../lib/api.js'
import { timeAgo } from '../../lib/format.jsx'
import { useRealtimeRefresh } from '../../lib/useRealtimeRefresh.js'

const ROLE_LABEL = {
  Student: 'Student',
  Staff: 'Staff',
  InstitutionAdmin: 'School admin',
  LeadSchoolAdmin: 'School admin',
  SchoolAdmin: 'School admin',
  CollegeAdmin: 'College administrator',
  FacultyAdmin: 'Faculty administrator',
  DepartmentAdmin: 'Department administrator',
  CourseRep: 'Course representative',
  NewsAdmin: 'School admin',
  CalendarAdmin: 'School admin',
  SuperAdmin: 'Platform admin',
}
const isSchoolAdmin = (user) => ['InstitutionAdmin', 'LeadSchoolAdmin', 'SchoolAdmin', 'CollegeAdmin', 'FacultyAdmin', 'DepartmentAdmin', 'CourseRep', 'NewsAdmin', 'CalendarAdmin'].includes(user.role)
const isSuspended = (user) => user.isSuspended || user.status === 'Suspended'
const isActive = (user) => user.isActive && !isSuspended(user)
const isDeactivated = (user) => !user.isActive && !isSuspended(user)
const pad = (n) => String(n).padStart(2, '0')
const facultyDepartment = (user) => [
  user.facultyName || user.faculty?.name,
  user.departmentName || user.department?.name,
].filter(Boolean).join(' · ') || '—'
const academicLevel = (user) => user.academicLevelName || user.academicLevel?.name || user.level || '—'

const STATS = [
  { title: 'Students', value: '07', sub: 'Across 2 institutions' },
  { title: 'Staff', value: '06', sub: 'Can sign in and publish' },
  { title: 'School administrators', value: '01', sub: '6 active' },
  { title: 'Platform administrators', value: '03', sub: 'Campus Update team' },
]

const ROWS = [
  { code: 'LU', name: 'Dr. O. Eboreime', email: 'o.eboreime@leadcity.example', type: 'Student', inst: 'Lead City University', fac: 'FOCIT · Computer Science', level: '300L', last: '59 min ago' },
  { code: 'UI', name: 'M. Athar', email: 'm.athar@leadcity.example', type: 'Staff', inst: 'Obafemi Awolowo University', fac: 'FOCIT · Information Technology', level: '300L', last: '1 hour ago' },
  { code: 'UL', name: "Registrar's Office", email: 'registrar@leadcity.example', type: 'School admin', inst: 'Lead City University', fac: 'Full publishing rights, institution-wide', level: '—', last: '2 hours ago' },
  { code: 'OU', name: 'Examinations Office', email: 'exams@leadcity.example', type: 'Platform admin', inst: 'Campus Update', fac: 'Campus Update team', level: '—', last: '1 hour ago' },
  { code: 'OU', name: 'Dr. B. Akinola', email: 'b.akinola@ui.example', type: 'Student', inst: 'Lead City University', fac: 'Full publishing rights, institution-wide', level: '300L', last: 'Not signed in yet' },
  { code: 'OU', name: 'Prof. K. Adeyemi', email: 'k.adeyemi@oau.example', type: 'Student', inst: 'Lead City University', fac: 'Full publishing rights, institution-wide', level: '300L', last: '12 days ago' },
  { code: 'OU', name: 'T. Ojo', email: 't.ojo@oau.example', type: 'Staff', inst: 'Lead City University', fac: 'Technology · Electrical Engineering', level: '300L', last: '8 hours ago' },
  { code: 'OU', name: 'T. Ojo', email: 't.ojo@oau.example', type: 'Staff', inst: 'Lead City University', fac: 'Sciences · Chemistry', level: '300L', last: '8 hours ago' },
  { code: 'OU', name: 'T. Ojo', email: 't.ojo@oau.example', type: 'School admin', inst: 'Lead City University', fac: 'Full publishing rights, institution-wide', level: '—', last: '8 hours ago' },
  { code: 'OU', name: 'T. Ojo', email: 't.ojo@oau.example', type: 'School admin', inst: 'Lead City University', fac: 'Full publishing rights, institution-wide', level: '—', last: '8 hours ago' },
]

const CHIPS = [
  { label: 'Total:', value: '24', dot: null },
  { label: 'Active', value: '21', dot: '#109E75' },
  { label: 'Deactivated', value: '03', dot: '#D85A30' },
  { label: 'Suspended', value: '03', dot: '#EAB308' },
]

const USER_DETAIL_KEYS = new Set([
  'id', 'firstName', 'lastName', 'email', 'role', 'status', 'isActive', 'isSuspended',
  'institutionName', 'facultyName', 'departmentName', 'programmeName', 'academicLevelName', 'level',
  'institution', 'faculty', 'department', 'programme', 'academicLevel',
])
const SENSITIVE_USER_KEY = /password|token|secret|credential/i

function displayUserValue(value, key) {
  if (value === null || value === undefined || value === '') return ''
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (typeof value !== 'string' && typeof value !== 'number') return ''
  if (/(At|Date)$/i.test(key)) {
    const date = new Date(value)
    if (!Number.isNaN(date.getTime())) return date.toLocaleString()
  }
  return String(value)
}

function userDetailRows(user) {
  const rows = [
    ['Name', `${user.firstName || ''} ${user.lastName || ''}`.trim()],
    ['Email', user.email],
    ['Role', ROLE_LABEL[user.role] || user.role],
    ['Status', isSuspended(user) ? 'Suspended' : user.isActive ? 'Active' : 'Deactivated'],
    ['Institution', user.institutionName || user.institution?.name],
    ['Faculty', user.facultyName || user.faculty?.name],
    ['Department', user.departmentName || user.department?.name],
    ['Programme', user.programmeName || user.programme?.name],
    ['Academic level', user.academicLevelName || user.academicLevel?.name],
  ].filter(([, value]) => value !== null && value !== undefined && value !== '')

  Object.entries(user).forEach(([key, value]) => {
    if (USER_DETAIL_KEYS.has(key) || SENSITIVE_USER_KEY.test(key)) return
    const display = displayUserValue(value, key)
    if (!display) return
    const label = key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/^./, (letter) => letter.toUpperCase())
    rows.push([label, display])
  })

  return rows
}

export default function UsersPage({ onNavigate }) {
  const [menu, setMenu] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [actionBusy, setActionBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  const [modal, setModal] = useState(null)
  const [selectedUser, setSelectedUser] = useState(null)
  const [navOpen, setNavOpen] = useState(false)
  const [users, setUsers] = useState([])
  const [usersLoading, setUsersLoading] = useState(true)
  const [usersError, setUsersError] = useState('')
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('All user types')
  const [institutionFilter, setInstitutionFilter] = useState('All Institutions')
  const [statusFilter, setStatusFilter] = useState('All Statuses')
  const load = () => adminApi.users({ pageSize: 200 })
    .then((d) => {
      setUsers(d?.items || [])
      setUsersError('')
    })
    .catch((error) => {
      setUsersError(error.message || 'Could not load registration data.')
    })
    .finally(() => setUsersLoading(false))
  useEffect(() => { load() }, [])
  useRealtimeRefresh(load)
  const deptRows = useMemo(() => {
    const registrations = new Map()
    users.forEach((user) => {
      if (user.role !== 'Student') return
      const department = user.departmentName || user.department?.name
      if (department) registrations.set(department, (registrations.get(department) || 0) + 1)
    })
    return [...registrations.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, registered]) => ({ name, registered: registered.toLocaleString() }))
  }, [users])

  const count = (f) => users.filter(f).length
  const stats = [
    { title: 'Students', value: pad(count((u) => u.role === 'Student')), sub: `Across ${new Set(users.filter((u) => u.role === 'Student').map((u) => u.institutionName)).size} institutions` },
    { title: 'Staff', value: pad(count((u) => u.role === 'Staff')), sub: 'Can sign in and publish' },
    { title: 'School administrators', value: pad(count(isSchoolAdmin)), sub: `${pad(count((u) => isSchoolAdmin(u) && u.isActive))} active` },
    { title: 'Platform administrators', value: pad(count((u) => u.role === 'SuperAdmin')), sub: 'Campus Update team' },
  ]
  const chips = [
    { label: 'Total:', value: pad(users.length), dot: null },
    { label: 'Active', value: pad(count(isActive)), dot: '#109E75' },
    { label: 'Deactivated', value: pad(count(isDeactivated)), dot: '#D85A30' },
    { label: 'Suspended', value: pad(count(isSuspended)), dot: '#EAB308' },
  ]
  const institutionOptions = ['All Institutions', ...new Set(users.map((u) => u.institutionName).filter(Boolean))]
  const visibleUsers = users.filter((u) => {
    const roleLabel = ROLE_LABEL[u.role] || u.role
    const typeMatches = typeFilter === 'All user types'
      || (typeFilter === 'Students' && u.role === 'Student')
      || (typeFilter === 'Staff' && u.role === 'Staff')
      || (typeFilter === 'School admins' && roleLabel === 'School admin')
      || (typeFilter === 'Platform admins' && roleLabel === 'Platform admin')
    const statusMatches = statusFilter === 'All Statuses'
      || (statusFilter === 'Active' && isActive(u))
      || (statusFilter === 'Deactivated' && isDeactivated(u))
      || (statusFilter === 'Suspended' && isSuspended(u))
    const haystack = `${u.firstName || ''} ${u.lastName || ''} ${u.email || ''} ${u.institutionName || ''} ${facultyDepartment(u)} ${roleLabel}`.toLowerCase()
    return typeMatches
      && statusMatches
      && (institutionFilter === 'All Institutions' || u.institutionName === institutionFilter)
      && (!search.trim() || haystack.includes(search.trim().toLowerCase()))
  })
  const clearFilters = () => {
    setSearch('')
    setTypeFilter('All user types')
    setInstitutionFilter('All Institutions')
    setStatusFilter('All Statuses')
  }

  return (
    <div className="min-h-screen w-full bg-[#E9E9EA] p-3 md:p-[27px]">
      <div className="flex gap-4 md:gap-6">
        <Sidebar active="users" publishingAs="Campus Update" onNavigate={onNavigate} open={navOpen} onClose={() => setNavOpen(false)} />

        <main className="flex min-w-0 flex-1 flex-col gap-4 md:gap-6">
          <Topbar title="Users" subtitle="Search accounts and manage status" onMenu={() => setNavOpen(true)} />

          {/* Stats */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-6 xl:grid-cols-4">
            {stats.map((s) => (
              <StatCard key={s.title} {...s} />
            ))}
          </div>

          {/* Table card */}
          <div className="flex flex-col overflow-hidden rounded-[10px] border border-[#DBDBDB] bg-white">
            {/* Filter bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 px-4 pt-6">
              <div className="flex flex-wrap items-center gap-4">
                <SearchInput value={search} onChange={(e) => setSearch(e.target.value)} />
                <FilterSelect value={typeFilter} onChange={setTypeFilter} options={['All user types', 'Students', 'Staff', 'School admins', 'Platform admins']} />
                <FilterSelect value={institutionFilter} onChange={setInstitutionFilter} options={institutionOptions} />
                <FilterSelect value={statusFilter} onChange={setStatusFilter} options={['All Statuses', 'Active', 'Suspended', 'Deactivated']} />
              </div>
              <button type="button" onClick={clearFilters} className="text-sm font-medium leading-[15.2px] text-[#4F46E5]">
                Clear filters
              </button>
            </div>

            {/* Status chips */}
            <div className="flex flex-wrap gap-3 px-4 pt-6">
              {chips.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  onClick={() => setStatusFilter(c.label === 'Total:' ? 'All Statuses' : c.label)}
                  className="flex h-11 items-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-5 text-sm leading-[15.2px] text-[#344054]"
                >
                  {c.dot && <span className="h-2 w-2 rounded-full" style={{ backgroundColor: c.dot }} />}
                  <span className="font-normal">{c.label}</span>
                  <span className="font-semibold">{c.value}</span>
                </button>
              ))}
            </div>

            {/* Table */}
            <div className="overflow-x-auto px-4 pt-6">
              <table className="w-full min-w-[1100px] table-fixed border-collapse" data-cards="true">
                <thead>
                  <tr className="h-10">
                    <TH sort className="w-[20%]">USER</TH>
                    <TH className="w-[11%]">TYPE</TH>
                    <TH sort className="w-[14%]">INSTITUTIONS</TH>
                    <TH sort className="w-[19%]">FACULTY - DEPARTMENT</TH>
                    <TH sort className="w-[7%]">LEVEL</TH>
                    <TH sort className="w-[12%]">STATUS</TH>
                    <TH sort className="w-[11%]">LAST ACTIVE</TH>
                    <TH sort className="w-[6%]">ACTION</TH>
                  </tr>
                </thead>
                <tbody>
                  {visibleUsers.map((r, i) => (
                    <tr key={r.id || i} className="h-[58px] bg-white">
                      <td className="min-w-0 px-4 py-2.5" data-label="USER">
                        <div className="flex min-w-0 items-center gap-4">
                          <AvatarChip name={`${(r.firstName || '?')[0]}${(r.lastName || '')[0] || ''}`.toUpperCase()} />
                          <div className="flex min-w-0 flex-col gap-1">
                            <span className="block truncate text-left text-[15px] font-semibold leading-4 text-[#344054]" title={`${r.firstName || ''} ${r.lastName || ''}`.trim() || r.email}>{`${r.firstName || ''} ${r.lastName || ''}`.trim() || r.email}</span>
                            <span className="block truncate text-left text-[13px] leading-[14px] text-[#6B7280]" title={r.email}>{r.email}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-[13px] leading-[14px] text-[#344054]" data-label="TYPE"><span className="block truncate" title={ROLE_LABEL[r.role] || r.role}>{ROLE_LABEL[r.role] || r.role}</span></td>
                      <td className="px-4 py-2.5 text-[13px] leading-[14px] text-[#344054]" data-label="INSTITUTIONS"><span className="block truncate" title={r.institutionName || '—'}>{r.institutionName || '—'}</span></td>
                      <td className="px-4 py-2.5 text-[13px] leading-[14px] text-[#344054]" data-label="FACULTY - DEPARTMENT"><span className="block truncate" title={facultyDepartment(r)}>{facultyDepartment(r)}</span></td>
                      <td className="px-4 py-2.5 text-[13px] leading-[14px] text-[#344054]" data-label="LEVEL"><span className="block truncate" title={academicLevel(r)}>{academicLevel(r)}</span></td>
                      <td className="px-2 py-2.5" data-label="STATUS">
                        <StatusBadge label={isSuspended(r) ? 'Suspended' : r.isActive ? 'Active' : 'Deactivated'} />
                      </td>
                      <td className="px-4 py-2.5 text-[13px] leading-[14px] text-[#344054]" data-label="LAST ACTIVE"><span className="block truncate" title={r.lastActiveAt ? timeAgo(r.lastActiveAt) : 'Not signed in yet'}>{r.lastActiveAt ? timeAgo(r.lastActiveAt) : 'Not signed in yet'}</span></td>
                      <td className="px-2 py-2.5" data-label="ACTION">
                        <DotsMenu
                          open={menu === i}
                          onToggle={() => setMenu(menu === i ? null : i)}
                          items={[
                            { label: 'View Details', icon: <ViewSmIcon />, onClick: () => { setMenu(null); setSelectedUser(r) } },
                            { label: 'Assign Institution', icon: <AssignIcon />, onClick: () => { setMenu(null); setModal('assign') } },
                            { label: 'Suspend account', icon: <OctagonPauseIcon />, onClick: () => { setMenu(null); setModal('suspend') } },
                            { label: r.isActive ? 'Deactivate account' : 'Activate account', icon: <PowerOffIcon />, onClick: () => { setMenu(null); setActionError(''); setConfirm({ user: r, next: !r.isActive }) } },
                            { label: 'Delete user', icon: <TrashIcon className="h-4 w-4" stroke="#D92D20" />, danger: true, onClick: () => { setMenu(null); setActionError(''); setConfirm({ user: r, kind: 'delete' }) } },
                          ]}
                        />
                      </td>
                    </tr>
                  ))}
                  {visibleUsers.length === 0 && (
                    <tr className="border-t border-[#EDEDF0]">
                      <td colSpan={8} className="px-4 py-10 text-center text-sm leading-5 text-[#6B7280]">No users match these filters.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <PageCountFooter left={`Showing ${visibleUsers.length ? `1-${visibleUsers.length}` : 0} of ${visibleUsers.length} results`} />
          </div>

          {/* Registration by department */}
          <div className="flex flex-col gap-8 rounded-[10px] border border-[#DBDBDB] bg-white px-4 py-6">
            <div className="flex flex-wrap items-center justify-between gap-2 px-2">
              <h3 className="text-lg font-medium leading-[19.6px] text-black">Registration by department</h3>
              <span className="text-sm font-medium leading-[15.2px] text-[#6B7280]">All institutions · live data</span>
            </div>
            <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] table-fixed border-collapse" data-cards="true">
              <thead>
                <tr className="h-10">
                  <TH sort>DEPARTMENT</TH>
                  <TH sort>REGISTERED</TH>
                  <TH sort>ESTIMATED ROLL</TH>
                  <TH sort>COVERAGE</TH>
                </tr>
              </thead>
              <tbody>
                {deptRows.map((d, i) => (
                  <tr key={d.name} className={`h-[58px] ${i % 2 === 0 ? 'bg-white' : 'bg-[#FAFAFA]'}`}>
                    <td className="px-4 py-2.5 text-sm font-medium leading-[15.2px] text-[#344054]" data-label="DEPARTMENT">{d.name}</td>
                    <td className="px-4 py-2.5 text-sm leading-[15.2px] text-[#6B7280]" data-label="REGISTERED">{d.registered}</td>
                    <td className="px-4 py-2.5 text-sm leading-[15.2px] text-[#6B7280]" data-label="ESTIMATED ROLL">—</td>
                    <td className="px-4 py-2.5 text-sm leading-[15.2px] text-[#6B7280]" data-label="COVERAGE">—</td>
                  </tr>
                ))}
                {!deptRows.length && (
                  <tr>
                    <td colSpan={4} className="px-4 py-10 text-center text-sm text-[#6B7280]">
                      {usersLoading ? 'Loading registration data…' : 'No student registrations by department found.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            </div>
            {usersError && <p role="status" className="px-2 text-sm text-[#B42318]">Could not refresh registration data: {usersError}</p>}
          </div>
        </main>
      </div>

      {modal === 'assign' && <InstitutionsModal onClose={() => setModal(null)} />}
      {modal === 'suspend' && <SuspendModal onClose={() => setModal(null)} />}
      {modal === 'deactivate' && <DeactivateModal kind="user" onClose={() => setModal(null)} />}
      {selectedUser && (
        <ModalShell width={560}>
          <div className="flex flex-col gap-5 p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="break-words text-xl font-semibold text-[#111827]">
                  {`${selectedUser.firstName || ''} ${selectedUser.lastName || ''}`.trim() || selectedUser.email || 'User details'}
                </h2>
                <p className="mt-1 text-sm text-[#6B7280]">Account information</p>
              </div>
              <button type="button" onClick={() => setSelectedUser(null)} className="shrink-0 rounded-lg px-3 py-2 text-sm font-medium text-[#4F46E5] hover:bg-[#F3F4F6]">
                Close
              </button>
            </div>
            <dl className="grid gap-3 sm:grid-cols-2">
              {userDetailRows(selectedUser).map(([label, value]) => (
                <div key={label} className="min-w-0 rounded-lg border border-[#E5E7EB] px-3 py-2.5">
                  <dt className="text-xs font-medium uppercase tracking-wide text-[#6B7280]">{label}</dt>
                  <dd className="mt-1 break-words text-sm text-[#344054]">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </ModalShell>
      )}
      {confirm ? (
        <ConfirmActionModal
          title={confirm.kind === 'delete' ? 'Permanently delete this user?' : confirm.next ? 'Activate this account?' : 'Deactivate this account?'}
          description={confirm.kind === 'delete'
            ? `This will permanently delete ${`${confirm.user.firstName || ''} ${confirm.user.lastName || ''}`.trim() || confirm.user.email || 'this user'} and cannot be undone.`
            : `${confirm.user.firstName || ''} ${confirm.user.lastName || ''} (${confirm.user.email})`.trim() + (confirm.next ? ' will be able to sign in again.' : ' will lose access immediately.')}
          confirmLabel={confirm.kind === 'delete' ? 'Delete User' : confirm.next ? 'Activate Account' : 'Deactivate Account'}
          tone={confirm.kind === 'delete' ? 'danger' : confirm.next ? 'primary' : 'warning'}
          busy={actionBusy}
          error={actionError}
          onCancel={() => { setConfirm(null); setActionError('') }}
          onConfirm={async () => {
            setActionBusy(true); setActionError('')
            try {
              if (confirm.kind === 'delete') {
                await usersApi.delete(confirm.user.id)
                setUsers((current) => current.filter((user) => user.id !== confirm.user.id))
              } else {
                await usersApi.suspend(confirm.user.id, !confirm.next, 'Changed by Super Admin')
              }
              setConfirm(null)
              if (confirm.kind !== 'delete') load()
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
