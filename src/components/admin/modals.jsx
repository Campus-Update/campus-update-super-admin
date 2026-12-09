import { useEffect, useState } from 'react'
import { ModalShell, Field, inputCls, selectCls, SelectWrap, CompactButtons } from './ui.jsx'
import { adminApi } from '../../lib/api.js'
import { getSavedSchools, mergeSchools } from '../../lib/schoolStorage.js'
import { WarningIcon, TrashIcon, SealCheckIcon, CloseIcon, OctagonPauseLg } from './Icons.jsx'

// CourseRep was retired in the 08/12 API and now returns 400. CollegeAdmin replaced it.
const ADMIN_ROLES = [
  { value: 'CollegeAdmin', label: 'College Admin' },
  { value: 'FacultyAdmin', label: 'Faculty Admin' },
  { value: 'DepartmentAdmin', label: 'Departmental Admin' },
]

function getAdministratorScope(school) {
  const faculties = school?.faculties || []
  const departments = [
    ...faculties.flatMap((faculty) => (faculty.departments || []).map((department) => ({
      ...department,
      facultyId: department.facultyId || faculty.id,
    }))),
    ...(school?.departments || []),
  ]
  const uniqueDepartments = [...new Map(departments.map((department) => [department.id, department])).values()]
  const programmes = uniqueDepartments.flatMap((department) => (department.programmes || []).map((programme) => ({
    ...programme,
    departmentId: department.id,
    facultyId: department.facultyId || null,
  })))
  return {
    colleges: school?.colleges || [],
    faculties,
    departments: uniqueDepartments,
    programmes,
    levels: programmes.flatMap((programme) => (programme.levels || []).map((level) => ({
      ...level,
      programmeId: programme.id,
    }))),
  }
}

export function AdminFormModal({ mode = 'add', onClose, onSubmit, error = '', busy = false }) {
  const editing = mode === 'edit'
  const [insts, setInsts] = useState([])
  const [institutionError, setInstitutionError] = useState('')
  const [institutionId, setInstitutionId] = useState('')
  const [selectedRole, setSelectedRole] = useState('')
  const [schoolScope, setSchoolScope] = useState({ colleges: [], faculties: [], departments: [], programmes: [], levels: [] })
  const [scopeError, setScopeError] = useState('')
  const [collegeId, setCollegeId] = useState('')
  const [facultyId, setFacultyId] = useState('')
  const [departmentId, setDepartmentId] = useState('')
  const [programmeId, setProgrammeId] = useState('')
  const [academicLevelId, setAcademicLevelId] = useState('')
  const [email, setEmail] = useState('')
  useEffect(() => {
    adminApi.schools({ pageSize: 100 })
      .then((d) => {
        const items = mergeSchools(d?.items || [], getSavedSchools())
        setInsts(items)
      })
      .catch((e) => {
        const items = getSavedSchools()
        setInsts(items)
        setInstitutionError(`Could not load institutions: ${e.message}`)
      })
  }, [])
  useEffect(() => {
    if (!institutionId) {
      setSchoolScope({ colleges: [], faculties: [], departments: [], programmes: [], levels: [] })
      return
    }
    let active = true
    adminApi.school(institutionId)
      .then((school) => {
        if (active) {
          setSchoolScope(getAdministratorScope(school))
          setScopeError('')
        }
      })
      .catch((e) => {
        if (active) {
          setSchoolScope({ colleges: [], faculties: [], departments: [], programmes: [], levels: [] })
          setScopeError(`Could not load institution structure: ${e.message}`)
        }
      })
    return () => { active = false }
  }, [institutionId])
  const hasColleges = schoolScope.colleges.length > 0
  const facultyOptions = schoolScope.faculties.filter((faculty) =>
    !collegeId || String(faculty.collegeId || '') === collegeId,
  )
  const departmentOptions = schoolScope.departments.filter((department) =>
    !facultyId || String(department.facultyId || '') === facultyId,
  )
  const selectedDepartment = schoolScope.departments.find((department) => String(department.id) === departmentId)
  const departmentProgrammes = schoolScope.programmes.filter((programme) => String(programme.departmentId) === departmentId)
  const selectedProgramme = departmentProgrammes.find((programme) => String(programme.id) === programmeId)
  const selectedCollege = schoolScope.colleges.find((college) => String(college.id) === collegeId)
  const selectedFaculty = schoolScope.faculties.find((faculty) => String(faculty.id) === facultyId)
  const selectedLevel = schoolScope.levels.find((level) => String(level.id) === academicLevelId)
  const roleLabel = ADMIN_ROLES.find((role) => role.value === selectedRole)?.label || 'Not selected'
  const scopeSummary = selectedRole === 'CollegeAdmin'
    ? selectedCollege?.name
    : selectedRole === 'FacultyAdmin'
      ? [selectedCollege?.name, selectedFaculty?.name].filter(Boolean).join(' · ')
      : selectedRole === 'DepartmentAdmin'
        ? [selectedCollege?.name, selectedFaculty?.name, selectedDepartment?.name].filter(Boolean).join(' · ')
        : selectedRole === 'CourseRep'
          ? [selectedCollege?.name, selectedFaculty?.name, selectedDepartment?.name, selectedProgramme?.name, selectedLevel?.name].filter(Boolean).join(' · ')
          : ''
  return (
    <ModalShell width={400}>
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-start justify-between">
          <div className="flex flex-col gap-1">
            <h2 className="text-base font-semibold leading-5 text-[#111827]">
              {editing ? 'Edit administrator role' : 'Assign administrator role'}
            </h2>
            <p className="text-xs leading-4 text-[#6B7280]">
              {institutionId
                ? `They can publish only for ${insts.find((item) => String(item.id) === institutionId)?.name || 'the selected institution'}.`
                : 'Choose the institution and access scope for this administrator.'}
            </p>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="mt-1 text-[#6B7280] hover:text-black">
            <CloseIcon />
          </button>
        </div>

        <form onSubmit={(e) => {
          e.preventDefault()
          const fd = new FormData(e.currentTarget)
          onSubmit?.({
            email: email.trim(),
            role: selectedRole,
            institutionId,
            scope: scopeSummary,
            collegeId: collegeId || null,
            facultyId: facultyId || null,
            departmentId: departmentId || null,
            programmeId: programmeId || null,
            academicLevelId: academicLevelId || null,
          })
        }} className="flex flex-col gap-3">
          <Field label="Email Address">
            <input name="email" type="email" required className={inputCls} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Enter email address" />
          </Field>
          <Field label="Institution">
            <SelectWrap>
              <select name="institutionId" required className={selectCls} value={institutionId} onChange={(event) => {
                setInstitutionId(event.target.value)
                setCollegeId('')
                setFacultyId('')
                setDepartmentId('')
                setProgrammeId('')
                setAcademicLevelId('')
              }}>
                <option value="" disabled>{insts.length ? 'Select an institution' : 'No institutions available'}</option>
                {insts.map((institution) => <option key={institution.id} value={institution.id}>{institution.name}</option>)}
              </select>
            </SelectWrap>
          </Field>
          <Field label="Role" required>
              <SelectWrap>
                <select name="role" required className={selectCls} value={selectedRole} onChange={(event) => {
                  setSelectedRole(event.target.value)
                  setCollegeId('')
                  setFacultyId('')
                  setDepartmentId('')
                  setProgrammeId('')
                  setAcademicLevelId('')
                }}>
                  <option value="" disabled>Select a role</option>
                  {ADMIN_ROLES.map((r) => (
                    <option key={r.value} value={r.value}>{r.label}</option>
                  ))}
                </select>
              </SelectWrap>
          </Field>
          {institutionError && <p role="alert" className="text-sm text-[#D92D20]">{institutionError}</p>}

          {(selectedRole === 'CollegeAdmin' || selectedRole === 'FacultyAdmin' || selectedRole === 'DepartmentAdmin' || selectedRole === 'CourseRep') && hasColleges && (
            <Field label="College" required>
              <SelectWrap>
                <select name="collegeId" required className={selectCls} value={collegeId} onChange={(event) => {
                  setCollegeId(event.target.value)
                  setFacultyId('')
                  setDepartmentId('')
                  setProgrammeId('')
                  setAcademicLevelId('')
                }}>
                  <option value="" disabled>Select a college</option>
                  {schoolScope.colleges.map((college) => <option key={college.id} value={college.id}>{college.name}</option>)}
                </select>
              </SelectWrap>
            </Field>
          )}
          {(selectedRole === 'FacultyAdmin' || selectedRole === 'DepartmentAdmin' || selectedRole === 'CourseRep') && (
            <Field label="Faculty" required>
              <SelectWrap>
                <select name="facultyId" required className={selectCls} value={facultyId} onChange={(event) => {
                  setFacultyId(event.target.value)
                  setDepartmentId('')
                  setProgrammeId('')
                  setAcademicLevelId('')
                }} disabled={hasColleges && !collegeId}>
                  <option value="" disabled>{hasColleges && !collegeId ? 'Select a college first' : 'Select a faculty'}</option>
                  {facultyOptions.map((faculty) => <option key={faculty.id} value={faculty.id}>{faculty.name}</option>)}
                </select>
              </SelectWrap>
            </Field>
          )}
          {(selectedRole === 'DepartmentAdmin' || selectedRole === 'CourseRep') && (
            <Field label="Department" required>
              <SelectWrap>
                <select name="departmentId" required className={selectCls} value={departmentId} onChange={(event) => {
                  setDepartmentId(event.target.value)
                  setProgrammeId('')
                  setAcademicLevelId('')
                }} disabled={!facultyId}>
                  <option value="" disabled>{!facultyId ? 'Select a faculty first' : 'Select a department'}</option>
                  {departmentOptions.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
                </select>
              </SelectWrap>
            </Field>
          )}
          {selectedRole === 'CourseRep' && (
            <>
              <Field label="Programme" required>
                <SelectWrap>
                  <select name="programmeId" required className={selectCls} value={programmeId} onChange={(event) => setProgrammeId(event.target.value)} disabled={!departmentId}>
                    <option value="" disabled>Select programme</option>
                    {departmentProgrammes.map((programme) => <option key={programme.id} value={programme.id}>{programme.name}</option>)}
                  </select>
                </SelectWrap>
              </Field>
              <Field label="Academic level" required>
                <SelectWrap>
                  <select name="academicLevelId" required className={selectCls} value={academicLevelId} onChange={(event) => setAcademicLevelId(event.target.value)} disabled={!selectedProgramme}>
                    <option value="" disabled>Select level</option>
                    {(selectedProgramme?.levels || []).map((level) => <option key={level.id} value={level.id}>{level.name}</option>)}
                  </select>
                </SelectWrap>
              </Field>
            </>
          )}
          {scopeError && <p role="alert" className="text-sm text-[#D92D20]">{scopeError}</p>}

          <div className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3">
            <h3 className="text-xs font-semibold text-[#344054]">Assignment summary</h3>
            <dl className="mt-2 grid grid-cols-[48px_minmax(0,1fr)] gap-x-2 gap-y-1.5 text-xs">
              <dt className="text-[#667085]">Email</dt><dd className="truncate text-[#344054]" title={email}>{email || 'Not provided'}</dd>
              <dt className="text-[#667085]">Role</dt><dd className="text-[#344054]">{roleLabel}</dd>
              <dt className="text-[#667085]">Scope</dt><dd className="text-[#344054]">{scopeSummary || 'Not selected'}</dd>
            </dl>
          </div>
          {error && (
            <p className="rounded-lg bg-[#FEE4E2] px-4 py-3 text-sm leading-5 text-[#D92D20]">{error}</p>
          )}

          <div className="mt-1 flex items-center justify-between border-t border-[#E5E7EB] pt-3">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-lg px-3 text-sm font-medium leading-5 text-[#374151] hover:bg-[#F9FAFB]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy || !email || !selectedRole || !institutionId || !!institutionError || !!scopeError || !scopeSummary}
              className="h-10 rounded-lg bg-[#4F46E5] px-4 text-sm font-semibold leading-5 text-white hover:bg-[#4338CA] disabled:opacity-60"
            >
              {busy ? 'Sending…' : 'Assign Role'}
            </button>
          </div>
        </form>
      </div>
    </ModalShell>
  )
}

function SummaryCard({ rows }) {
  return (
    <div className="flex flex-col rounded-[10px] bg-[#F9FAFB] px-4">
      {rows.map(([k, v, cls]) => (
        <div key={k} className="flex min-h-[42px] items-center justify-between border-t border-[#F3F4F6] py-2.5 first:border-t-0">
          <span className="text-[13px] leading-4 text-[#6B7280]">{k}</span>
          <span className={`text-[13px] font-semibold leading-4 ${cls || 'text-[#111827]'}`}>{v}</span>
        </div>
      ))}
    </div>
  )
}

export function SuccessModal({ onClose, email = 'covenantuni@gmail.com', role = 'Institution Administrator', institution = 'Leadcity University', scope = '—' }) {
  const rows = [
    ['Email', email],
    ['Role', role],
    ['Institution', institution],
    ['Scope', scope],
    ['Status', 'Assigned', 'text-[#027A63]'],
  ]
  return (
    <ModalShell width={582}>
      <div className="flex flex-col gap-6 p-8">
        <div className="flex flex-col items-center gap-3 pt-2 text-center">
          <SealCheckIcon className="h-24 w-24" />
          <h2 className="text-xl font-semibold leading-6 text-[#111827]">Role Assigned Successfully</h2>
          <p className="text-sm leading-[17px] text-[#6B7280]">
            The administrator role and access scope have been saved.
          </p>
        </div>

        <SummaryCard rows={rows} />

        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="h-11 rounded-lg border border-[#E5E7EB] bg-white px-7 text-sm font-medium leading-5 text-[#374151] hover:bg-[#F9FAFB]"
          >
            Close
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-11 rounded-lg bg-[#4F46E5] px-6 text-sm font-semibold leading-5 text-white hover:bg-[#4338CA]"
          >
            Back to School Administrator
          </button>
        </div>
      </div>
    </ModalShell>
  )
}

const COMMON = ['covenantuni@gmail.com', 'Leadcity University', 'FOCIT · news, events, announcements', 'Active', 'Aug 27, 2026 · 3:15 PM']

const ADMIN_ROWS = [
  ['Name', 'Aisha Bello'],
  ['Email', COMMON[0]],
  ['Role', 'Institution Administrator'],
  ['Institution', COMMON[1]],
  ['Scope', COMMON[2]],
  ['Status', COMMON[3], 'text-[#109E75]'],
  ['Added on', COMMON[4]],
]

const USER_ROWS = [
  ['Name', 'Aisha Bello'],
  ['Email', COMMON[0]],
  ['Type', 'Student'],
  ['Level', '300L'],
  ['Institution', COMMON[1]],
  ['Scope', COMMON[2]],
  ['Status', COMMON[3], 'text-[#109E75]'],
  ['Added on', COMMON[4]],
]

export function DeactivateModal({ kind = 'admin', onClose }) {
  const user = kind === 'user'
  return (
    <ModalShell width={582}>
      <div className="flex flex-col gap-6 p-8">
        <div className="flex flex-col items-center gap-4 pt-2 text-center">
          <span className="flex h-20 w-20 items-center justify-center rounded-full bg-[#FEF0C7]">
            <WarningIcon className="h-8 w-8" stroke="#DC6803" />
          </span>
          <div className="flex flex-col gap-2">
            <h2 className="text-xl font-semibold leading-6 text-[#111827]">
              {user ? 'Deactivate Account?' : 'Deactivate School?'}
            </h2>
            <p className="text-sm leading-[17px] text-[#6B7280]">
              Are you sure you want to deactivate <span className="font-semibold text-[#111827]">Aisha Bellow</span>? They
              will lose access to the platform immediately but their data will be preserved.
            </p>
          </div>
        </div>

        <SummaryCard rows={user ? USER_ROWS : ADMIN_ROWS} />

        <Field label="Reason for Deactivation">
          <textarea
            rows={4}
            placeholder="Enter reason for deactivation..."
            className="w-full resize-none rounded-lg border border-[#D1D5DC] bg-white p-4 text-sm leading-[20px] text-black placeholder:text-[#9CA3AF] outline-none focus:border-[#4F46E5]"
          />
        </Field>

        <CompactButtons
          secondaryLabel="Cancel"
          primaryLabel="Deactivate Administrator"
          primaryCls="bg-[#D85A30] hover:bg-[#C2410C]"
          onSecondary={onClose}
          onPrimary={onClose}
        />
      </div>
    </ModalShell>
  )
}

export function SuspendModal({ onClose }) {
  return (
    <ModalShell width={582}>
      <div className="flex flex-col gap-6 p-8">
        <div className="flex flex-col items-center gap-4 pt-2 text-center">
          <span className="flex h-20 w-20 items-center justify-center rounded-full bg-[#FEF0C7]">
            <OctagonPauseLg className="h-8 w-8" stroke="#DC6803" />
          </span>
          <div className="flex flex-col gap-2">
            <h2 className="text-xl font-semibold leading-6 text-[#111827]">Suspend Account</h2>
            <p className="text-sm leading-[17px] text-[#6B7280]">
              This action cannot be undone, This account will be suspended, including their activity history
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-lg bg-[#FEF3F2] px-4 py-2.5">
          <WarningIcon className="h-4 w-4" stroke="#B42318" />
          <span className="text-[13px] leading-4 text-[#B42318]">Warning:</span>
        </div>

        <Field label="Type SUSPEND to confirm">
          <input className={inputCls} placeholder="SUSPEND" />
        </Field>

        <CompactButtons
          secondaryLabel="Cancel"
          primaryLabel="Suspend Administrator"
          primaryCls="bg-[#D85A30] hover:bg-[#C2410C]"
          onSecondary={onClose}
          onPrimary={onClose}
        />
      </div>
    </ModalShell>
  )
}

export function DeleteModal({ onClose }) {
  return (
    <ModalShell width={582}>
      <div className="flex flex-col gap-6 p-8">
        <div className="flex flex-col items-center gap-4 pt-2 text-center">
          <span className="flex h-20 w-20 items-center justify-center rounded-[20px] bg-[#FEE4E2]">
            <TrashIcon className="h-8 w-8" stroke="#D92D20" />
          </span>
          <div className="flex flex-col gap-2">
            <h2 className="text-xl font-semibold leading-6 text-[#111827]">Delete School?</h2>
            <p className="text-sm leading-[17px] text-[#6B7280]">
              This action <span className="text-[#D92D20]">cannot be undone</span>. All data associated with Covenant
              University will be permanently removed, including their activity history
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-lg bg-[#FEF3F2] px-4 py-2.5">
          <WarningIcon className="h-4 w-4" stroke="#B42318" />
          <span className="text-[13px] leading-4 text-[#B42318]">Warning:</span>
        </div>

        <Field label="Type DELETE to confirm">
          <input className={inputCls} placeholder="DELETE" />
        </Field>

        <CompactButtons
          secondaryLabel="Cancel"
          primaryLabel="Delete Administrator"
          primaryCls="bg-[#D92D20] hover:bg-[#B42318]"
          onSecondary={onClose}
          onPrimary={onClose}
        />
      </div>
    </ModalShell>
  )
}

export function InstitutionsModal({ name = 'Dr. B. Akinola', onClose }) {
  return (
    <ModalShell width={582}>
      <div className="flex flex-col gap-6 p-8">
        <div className="flex items-start justify-between">
          <div className="flex flex-col gap-2">
            <h2 className="text-xl font-semibold leading-6 text-[#111827]">Institutions for {name}</h2>
            <p className="text-sm leading-[17px] text-[#6B7280]">
              Choose every institution this administrator may publish for. They cannot reach any others.
            </p>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="mt-1 text-[#6B7280] hover:text-black">
            <CloseIcon />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {INSTITUTIONS.map((inst) => (
            <label
              key={inst}
              className="flex cursor-pointer items-center gap-3 rounded-lg border border-[#E5E7EB] px-4 py-3.5 text-sm leading-5 text-[#344054] hover:border-[#4F46E5]"
            >
              <input type="radio" name="institution" className="h-4 w-4 accent-[#4F46E5]" />
              {inst}
            </label>
          ))}
        </div>

        <CompactButtons secondaryLabel="Cancel" primaryLabel="Save association" onSecondary={onClose} onPrimary={onClose} />
      </div>
    </ModalShell>
  )
}

// Generic confirm dialog used by the activate/deactivate/delete actions.
// Keeps the reason field when the API needs one, and shows the real error instead of failing silently.
export function ConfirmActionModal({ title, description, confirmLabel = 'Confirm', tone = 'danger', reason = false, busy = false, error = '', onCancel, onConfirm }) {
  const [text, setText] = useState('')
  const tones = {
    danger: 'bg-[#D92D20] hover:bg-[#B42318]',
    warning: 'bg-[#D85A30] hover:bg-[#C2410C]',
    primary: 'bg-[#4F46E5] hover:bg-[#4338CA]',
  }
  return (
    <ModalShell width={520}>
      <div className="flex flex-col gap-5 p-7">
        <div className="flex flex-col gap-2">
          <h2 className="text-xl font-semibold leading-6 text-[#111827]">{title}</h2>
          {description ? <p className="text-sm leading-[18px] text-[#6B7280]">{description}</p> : null}
        </div>
        {reason ? (
          <Field label="Reason">
            <textarea
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Why are you doing this?"
              className="w-full resize-none rounded-lg border border-[#D1D5DB] bg-white p-3 text-sm leading-5 text-[#111827] placeholder:text-[#9CA3AF] outline-none focus:border-[#4F46E5]"
            />
          </Field>
        ) : null}
        {error ? <p className="rounded-lg bg-[#FEE4E2] px-3 py-2 text-sm leading-5 text-[#D92D20]">{error}</p> : null}
        <div className="flex items-center justify-end gap-3">
          <button type="button" onClick={onCancel} className="h-10 rounded-lg border border-[#E5E7EB] px-4 text-sm font-medium text-[#374151] hover:bg-[#F9FAFB]">Cancel</button>
          <button
            type="button"
            disabled={busy || (reason && text.trim().length < 3)}
            onClick={() => onConfirm(reason ? text.trim() : undefined)}
            className={`h-10 rounded-lg px-4 text-sm font-semibold text-white disabled:opacity-50 ${tones[tone]}`}
          >
            {busy ? 'Working…' : confirmLabel}
          </button>
        </div>
      </div>
    </ModalShell>
  )
}
