import { useEffect, useState } from 'react'
import { ModalShell, Field, inputCls, selectCls, SelectWrap, CompactButtons } from './ui.jsx'
import { adminApi } from '../../lib/api.js'
import { getSavedSchools, mergeSchools } from '../../lib/schoolStorage.js'
import { WarningIcon, TrashIcon, SealCheckIcon, CloseIcon, OctagonPauseLg } from './Icons.jsx'

const ADMIN_ROLES = [
  { value: 'FacultyAdmin', label: 'Faculty administrator' },
  { value: 'DepartmentAdmin', label: 'Department administrator' },
  { value: 'CollegeAdmin', label: 'College administrator' },
  { value: 'CourseRep', label: 'Course representative' },
]
const INSTITUTIONS = ['Lead City University', 'University of Ibadan', 'University of Lagos', 'Obafemi Awolowo University']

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
  return { colleges: school?.colleges || [], faculties, departments: uniqueDepartments, programmes }
}

export function AdminFormModal({ mode = 'add', onClose, onSubmit, error = '', busy = false }) {
  const editing = mode === 'edit'
  const [insts, setInsts] = useState([])
  const [institutionError, setInstitutionError] = useState('')
  const [institutionId, setInstitutionId] = useState('')
  const [selectedRole, setSelectedRole] = useState('')
  const [schoolScope, setSchoolScope] = useState({ colleges: [], faculties: [], departments: [], programmes: [] })
  const [scopeError, setScopeError] = useState('')
  const [departmentId, setDepartmentId] = useState('')
  const [programmeId, setProgrammeId] = useState('')
  useEffect(() => {
    adminApi.schools({ pageSize: 100 })
      .then((d) => {
        const items = mergeSchools(d?.items || [], getSavedSchools())
        setInsts(items)
        if (items.length) setInstitutionId(String(items[0].id))
      })
      .catch((e) => {
        const items = getSavedSchools()
        setInsts(items)
        if (items.length) setInstitutionId(String(items[0].id))
        setInstitutionError(`Could not load institutions: ${e.message}`)
      })
  }, [])
  useEffect(() => {
    if (!institutionId) {
      setSchoolScope({ colleges: [], faculties: [], departments: [], programmes: [] })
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
          setSchoolScope({ colleges: [], faculties: [], departments: [], programmes: [] })
          setScopeError(`Could not load institution structure: ${e.message}`)
        }
      })
    return () => { active = false }
  }, [institutionId])
  const selectedDepartment = schoolScope.departments.find((department) => String(department.id) === departmentId)
  const departmentProgrammes = schoolScope.programmes.filter((programme) => String(programme.departmentId) === departmentId)
  const selectedProgramme = departmentProgrammes.find((programme) => String(programme.id) === programmeId)
  return (
    <ModalShell width={582}>
      <div className="flex flex-col gap-6 p-8">
        <div className="flex items-start justify-between">
          <div className="flex flex-col gap-2">
            <h2 className="text-xl font-semibold leading-6 text-[#111827]">
              {editing ? 'Edit Administrator' : 'Add school administrator'}
            </h2>
            <p className="text-sm leading-[17px] text-[#6B7280]">
              {editing ? 'Update administrator details' : 'They can publish only for the institutions you associate them with.'}
            </p>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="mt-1 text-[#6B7280] hover:text-black">
            <CloseIcon />
          </button>
        </div>

        <form className="flex flex-col gap-5" onSubmit={(e) => {
          e.preventDefault()
          const fd = new FormData(e.currentTarget)
          onSubmit?.({
            firstName: (fd.get('firstName') || '').trim(),
            lastName: (fd.get('lastName') || '').trim(),
            email: (fd.get('email') || '').trim(),
            password: fd.get('password') || '',
            role: fd.get('role') || '',
            institutionId: fd.get('institutionId') || '',
            scope: (fd.get('scope') || '').trim(),
            collegeId: fd.get('collegeId') || null,
            facultyId: fd.get('facultyId') || null,
            departmentId: fd.get('departmentId') || null,
            programmeId: fd.get('programmeId') || null,
            academicLevelId: fd.get('academicLevelId') || null,
          })
        }}>
          <div className="flex flex-col gap-5 sm:flex-row">
            <Field label="Full name">
              <input name="firstName" required className={inputCls} defaultValue={editing ? 'Aisha' : ''} placeholder="e.g. Aisha" />
            </Field>
            <Field label="Last Name">
              <input name="lastName" required className={inputCls} defaultValue={editing ? 'Bello' : ''} placeholder="e.g. Bello" />
            </Field>
          </div>
          <Field label="Email Address">
            <input name="email" type="email" required className={inputCls} defaultValue={editing ? 'covenantuni@gmail.com' : ''} placeholder="Enter email address" />
          </Field>
          {!editing && (
            <Field label="Password" hintTop hint="Minimum of 12 characters.">
              <input name="password" type="password" required minLength={12} className={inputCls} placeholder="Create a password" />
            </Field>
          )}
          <div className="flex flex-col gap-5 sm:flex-row">
            <Field label="Role">
              <SelectWrap>
                <select name="role" required className={selectCls} value={selectedRole} onChange={(event) => {
                  setSelectedRole(event.target.value)
                  setDepartmentId('')
                  setProgrammeId('')
                }}>
                  {!editing && <option value="" disabled>Select a role</option>}
                  {ADMIN_ROLES.map((r) => (
                    <option key={r.value} value={r.value}>{r.label}</option>
                  ))}
                </select>
              </SelectWrap>
            </Field>
            <Field label="Institution">
              <SelectWrap>
                <select name="institutionId" required className={selectCls} value={institutionId} onChange={(event) => {
                  setInstitutionId(event.target.value)
                  setDepartmentId('')
                  setProgrammeId('')
                }}>
                  {!editing && <option value="" disabled>Select institution</option>}
                  {!insts.length && <option value="" disabled>No institutions available</option>}
                  {insts.map((r) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </SelectWrap>
            </Field>
          </div>
          {institutionError && <p role="alert" className="text-sm text-[#D92D20]">{institutionError}</p>}
          {selectedRole === 'CollegeAdmin' && (
            <Field label="College">
              <SelectWrap>
                <select name="collegeId" required className={selectCls} defaultValue="">
                  <option value="" disabled>Select college</option>
                  {schoolScope.colleges.map((college) => <option key={college.id} value={college.id}>{college.name}</option>)}
                </select>
              </SelectWrap>
            </Field>
          )}
          {selectedRole === 'FacultyAdmin' && (
            <Field label="Faculty">
              <SelectWrap>
                <select name="facultyId" required className={selectCls} defaultValue="">
                  <option value="" disabled>Select faculty</option>
                  {schoolScope.faculties.map((faculty) => <option key={faculty.id} value={faculty.id}>{faculty.name}</option>)}
                </select>
              </SelectWrap>
            </Field>
          )}
          {selectedRole === 'DepartmentAdmin' && (
            <Field label="Department">
              <SelectWrap>
                <select name="departmentId" required className={selectCls} value={departmentId} onChange={(event) => setDepartmentId(event.target.value)}>
                  <option value="" disabled>Select department</option>
                  {schoolScope.departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
                </select>
                <input type="hidden" name="facultyId" value={selectedDepartment?.facultyId || ''} />
              </SelectWrap>
            </Field>
          )}
          {selectedRole === 'CourseRep' && (
            <div className="flex flex-col gap-5">
              <Field label="Department">
                <SelectWrap>
                  <select name="departmentId" required className={selectCls} value={departmentId} onChange={(event) => {
                    setDepartmentId(event.target.value)
                    setProgrammeId('')
                  }}>
                    <option value="" disabled>Select department</option>
                    {schoolScope.departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
                  </select>
                  <input type="hidden" name="facultyId" value={selectedDepartment?.facultyId || ''} />
                </SelectWrap>
              </Field>
              <Field label="Programme">
                <SelectWrap>
                  <select name="programmeId" required className={selectCls} value={programmeId} onChange={(event) => setProgrammeId(event.target.value)} disabled={!departmentId}>
                    <option value="" disabled>Select programme</option>
                    {departmentProgrammes.map((programme) => <option key={programme.id} value={programme.id}>{programme.name}</option>)}
                  </select>
                </SelectWrap>
              </Field>
              <Field label="Academic level">
                <SelectWrap>
                  <select name="academicLevelId" required className={selectCls} defaultValue="" disabled={!selectedProgramme}>
                    <option value="" disabled>Select level</option>
                    {(selectedProgramme?.levels || []).map((level) => <option key={level.id} value={level.id}>{level.name}</option>)}
                  </select>
                </SelectWrap>
              </Field>
            </div>
          )}
          {scopeError && <p role="alert" className="text-sm text-[#D92D20]">{scopeError}</p>}
          <Field
            label="Scope"
            required={false}
            hintTop
            hint="What this administrator is allowed to publish, and to whom."
          >
            <input name="scope" className={inputCls} defaultValue={editing ? 'FOCIT' : ''} placeholder="e.g FOCIT" />
          </Field>

          {error && (
            <p className="rounded-lg bg-[#FEE4E2] px-4 py-3 text-sm leading-5 text-[#D92D20]">{error}</p>
          )}

          <div className="mt-1 flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              className="h-11 rounded-lg border border-[#E5E7EB] bg-white px-7 text-sm font-medium leading-5 text-[#374151] hover:bg-[#F9FAFB]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="h-11 rounded-lg bg-[#4F46E5] px-6 text-sm font-semibold leading-5 text-white hover:bg-[#4338CA] disabled:opacity-60"
            >
              {busy ? 'Saving…' : editing ? 'Save Changes' : 'Add administrator'}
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

export function SuccessModal({ onClose }) {
  const rows = [
    ['Name', 'Aisha Bello'],
    ['Email', 'covenantuni@gmail.com'],
    ['Role', 'Institution Administrator'],
    ['Institution', 'Leadcity University'],
    ['Status', 'Active', 'text-[#109E75]'],
    ['Added on', 'Aug 27, 2026 · 3:15 PM'],
  ]
  return (
    <ModalShell width={582}>
      <div className="flex flex-col gap-6 p-8">
        <div className="flex flex-col items-center gap-3 pt-2 text-center">
          <SealCheckIcon className="h-24 w-24" />
          <h2 className="text-xl font-semibold leading-6 text-[#111827]">Administator Added Successfully</h2>
          <p className="text-sm leading-[17px] text-[#6B7280]">
            Aisha Bello has been successfully added to the system. An invitation email with login credentials has been
            sent.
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
