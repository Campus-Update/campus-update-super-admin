import { useEffect, useState } from 'react'
import Sidebar from './Sidebar.jsx'
import Topbar from './Topbar.jsx'
import { PlusIcon } from './Icons.jsx'
import { adminApi } from '../../lib/api.js'
import { getSavedSchools, mergeSchools } from '../../lib/schoolStorage.js'

const EMPTY_STRUCTURE = {
  colleges: [],
  faculties: [],
  levelsInUse: { Colleges: false, Faculties: false, Departments: false, 'Academic levels': false },
  academicLevels: [],
  programmes: [],
}

function mapSchoolStructure(school) {
  const settings = school.structureSettings || {}
  const colleges = (school.colleges || []).map((college) => ({
    ...college,
    active: college.isActive !== false,
  }))
  const faculties = (school.faculties || []).map((faculty) => ({
    ...faculty,
    active: faculty.isActive !== false,
    departments: (faculty.departments || []).map((department) => ({
      ...department,
      facultyId: department.facultyId || faculty.id,
      active: department.isActive !== false,
    })),
  }))
  const allDepartments = [
    ...faculties.flatMap((faculty) => faculty.departments),
    ...(school.departments || []),
  ]
  const programmes = [...new Map(allDepartments.flatMap((department) =>
    (department.programmes || []).map((programme) => [programme.id, {
      ...programme,
      departmentId: department.id,
      facultyId: department.facultyId || null,
    }]),
  )).values()]
  return {
    colleges,
    faculties,
    levelsInUse: {
      Colleges: !!settings.usesColleges,
      Faculties: !!settings.usesFaculties,
      Departments: !!settings.usesDepartments,
      'Academic levels': !!settings.usesAcademicLevels,
    },
    programmes,
    academicLevels: [
      // Backend 12/12/2026: levels can exist directly on the school (parentId null).
      ...(school.levels || []).filter((level) => !level.parentId).map((level) => ({ ...level, programmeId: null })),
      ...programmes.flatMap((programme) =>
        (programme.levels || []).map((level) => ({ ...level, programmeId: programme.id })),
      ),
    ],
  }
}

function ActivePill({ active }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium leading-3 ${active ? 'bg-[rgba(16,158,117,0.1)] text-[#109E75]' : 'bg-[#F3F4F6] text-[#667085]'}`}>
      <span className="h-1 w-1 rounded-full bg-current" />
      {active ? 'Active' : 'Inactive'}
    </span>
  )
}

function Switch({ checked, onChange, label, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      disabled={disabled}
      className={`relative h-5 w-10 shrink-0 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${checked ? 'bg-[#4F46E5]' : 'bg-[#D1D5DB]'}`}
    >
      <span className={`pointer-events-none absolute left-0 top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${checked ? 'translate-x-[22px]' : 'translate-x-0.5'}`} />
    </button>
  )
}

// Trello: the directory should show the school's short name, not a slice of its UUID.
// Prefer the API acronym; otherwise derive initials from the name ("Osun State University" → OSU).
function shortName(school) {
  if (school.acronym) return school.acronym;
  // A uuid-ish code is noise; show initials instead.
  if (school.code && String(school.code).length <= 12 && !/^[0-9a-f-]{8,}$/i.test(school.code)) return school.code;
  const skip = new Set(['of', 'the', 'and', 'for', 'state']);
  const initials = String(school.name || '')
    .split(/\s+/)
    .filter((w) => w && !skip.has(w.toLowerCase()))
    .map((w) => w[0].toUpperCase())
    .join('');
  return initials || String(school.id).slice(0, 8).toUpperCase();
}

export default function SchoolStructurePage({ onNavigate }) {
  const [schools, setSchools] = useState([])
  const [institutionId, setInstitutionId] = useState('')
  const [structure, setStructure] = useState(EMPTY_STRUCTURE)
  const [loading, setLoading] = useState(false)
  const [schoolsLoading, setSchoolsLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [navOpen, setNavOpen] = useState(false)
  const [modal, setModal] = useState(null)
  const [departmentName, setDepartmentName] = useState('')
  const [collegeName, setCollegeName] = useState('')
  const [facultyName, setFacultyName] = useState('')
  const [levelName, setLevelName] = useState('')
  const [levelProgrammeId, setLevelProgrammeId] = useState('')
  const [programmeName, setProgrammeName] = useState('')
  const [menu, setMenu] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    adminApi.schools({ pageSize: 100 })
      .then((response) => {
        const items = mergeSchools(response?.items || [], getSavedSchools())
        setSchools(items)
      })
      .catch((e) => {
        const saved = getSavedSchools()
        setSchools(saved)
        setError(`Could not load institutions: ${e.message}`)
      })
      .finally(() => setSchoolsLoading(false))
  }, [])

  useEffect(() => {
    if (!institutionId) {
      setStructure(EMPTY_STRUCTURE)
      setLoading(false)
      return
    }
    let active = true
    setLoading(true)
    setError('')
    adminApi.school(institutionId)
      .then((school) => {
        if (active) setStructure(mapSchoolStructure(school))
      })
      .catch((e) => {
        if (active) {
          setStructure(EMPTY_STRUCTURE)
          setError(`Could not load school structure: ${e.message}`)
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [institutionId])

  const saveSettings = async (label, checked) => {
    const settingNames = {
      Colleges: 'usesColleges',
      Faculties: 'usesFaculties',
      Departments: 'usesDepartments',
      'Academic levels': 'usesAcademicLevels',
    }
    const next = { ...structure.levelsInUse, [label]: !checked }
    setSaving(true)
    setError('')
    try {
      await adminApi.updateSchoolStructureSettings(institutionId, {
        usesColleges: next.Colleges,
        usesFaculties: next.Faculties,
        usesDepartments: next.Departments,
        usesAcademicLevels: next['Academic levels'],
      })
      setStructure((current) => ({ ...current, levelsInUse: next }))
    } catch (e) {
      setError(`Could not save ${settingNames[label]}: ${e.message}`)
    } finally {
      setSaving(false)
    }
  }

  const updateDepartment = async (facultyId, departmentId, update) => {
    const faculty = structure.faculties.find((item) => item.id === facultyId)
    const department = faculty?.departments.find((item) => item.id === departmentId)
    if (!department) return
    setSaving(true)
    setError('')
    try {
      await adminApi.updateSchoolStructureItem(institutionId, 'departments', departmentId, {
        name: update.name || department.name,
        code: department.code || null,
        parentId: facultyId,
        sortOrder: faculty.departments.findIndex((item) => item.id === departmentId),
        isActive: update.active ?? department.active,
      })
      setStructure((current) => ({
        ...current,
        faculties: current.faculties.map((item) => item.id !== facultyId ? item : ({
          ...item,
          departments: item.departments.map((child) => child.id === departmentId ? { ...child, ...update } : child),
        })),
      }))
    } catch (e) {
      setError(`Could not update department: ${e.message}`)
    } finally {
      setSaving(false)
    }

  }

  const selectedSchool = schools.find((school) => String(school.id) === String(institutionId))

  const submitModal = async (event) => {
    event.preventDefault()
    const value = modal?.type === 'level'
      ? levelName.trim()
      : modal?.type === 'college'
        ? collegeName.trim()
        : modal?.type === 'faculty'
          ? facultyName.trim()
          : modal?.type === 'programme'
            ? programmeName.trim()
            : departmentName.trim()
    if (!value || !institutionId) return
    setSaving(true)
    setError('')
    try {
      if (modal.type === 'college') {
        const created = await adminApi.createSchoolStructureItem(institutionId, 'colleges', {
          name: value,
          code: value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
          parentId: null,
          sortOrder: structure.colleges.length,
          isActive: true,
        })
        setStructure((current) => ({
          ...current,
          colleges: [...current.colleges, { ...created, active: created.isActive !== false }],
        }))
      } else if (modal.type === 'faculty') {
        const created = await adminApi.createSchoolStructureItem(institutionId, 'faculties', {
          name: value,
          code: value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
          parentId: modal.collegeId || null,
          sortOrder: structure.faculties.filter((faculty) => faculty.collegeId === modal.collegeId).length,
          isActive: true,
        })
        setStructure((current) => ({
          ...current,
          faculties: [...current.faculties, { ...created, collegeId: modal.collegeId, active: created.isActive !== false, departments: created.departments || [] }],
        }))
      } else if (modal.type === 'programme') {
        const created = await adminApi.createSchoolStructureItem(institutionId, 'programmes', {
          name: value,
          code: value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
          parentId: modal.departmentId,
          sortOrder: 0,
          isActive: true,
        })
        setStructure((current) => ({
          ...current,
          programmes: [...current.programmes, {
            ...created,
            departmentId: modal.departmentId,
            facultyId: modal.facultyId,
            levels: created.levels || [],
          }],
          faculties: current.faculties.map((faculty) => faculty.id !== modal.facultyId ? faculty : ({
            ...faculty,
            departments: faculty.departments.map((department) => department.id !== modal.departmentId ? department : ({
              ...department,
              programmes: [...(department.programmes || []), created],
            })),
          })),
        }))
      } else if (modal.type === 'level') {
        const parentProgramme = structure.programmes.find((programme) => programme.id === levelProgrammeId)
        const created = await adminApi.createSchoolStructureItem(institutionId, 'levels', {
          name: value,
          code: null,
          parentId: levelProgrammeId || null,
          sortOrder: parentProgramme?.levels?.length || 0,
          isActive: true,
        })
        setStructure((current) => ({
          ...current,
          academicLevels: [...current.academicLevels, {
            id: created.id,
            name: created.name,
            programmeId: levelProgrammeId || null,
            sortOrder: created.sortOrder,
          }],
          programmes: levelProgrammeId
            ? current.programmes.map((programme) => programme.id !== levelProgrammeId ? programme : ({
              ...programme,
              levels: [...(programme.levels || []), created],
            }))
            : current.programmes,
        }))
      } else if (modal.departmentId) {
        const department = structure.faculties.find((item) => item.id === modal.facultyId)?.departments.find((item) => item.id === modal.departmentId)
        if (department) {
          await adminApi.updateSchoolStructureItem(institutionId, 'departments', modal.departmentId, {
            name: value,
            code: department.code || null,
            parentId: modal.facultyId,
            sortOrder: structure.faculties.find((item) => item.id === modal.facultyId).departments.findIndex((item) => item.id === modal.departmentId),
            isActive: department.active,
          })
          setStructure((current) => ({
            ...current,
            faculties: current.faculties.map((faculty) => faculty.id !== modal.facultyId ? faculty : ({
              ...faculty,
              departments: faculty.departments.map((item) => item.id === modal.departmentId ? { ...item, name: value } : item),
            })),
          }))
        }
      } else {
        const faculty = structure.faculties.find((item) => item.id === modal.facultyId)
        const created = await adminApi.createSchoolStructureItem(institutionId, 'departments', {
          name: value,
          code: value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
          parentId: modal.facultyId,
          sortOrder: faculty.departments.length,
          isActive: true,
        })
        if (!created?.id) {
          const school = await adminApi.school(institutionId)
          setStructure(mapSchoolStructure(school))
        } else {
          setStructure((current) => ({
            ...current,
            faculties: current.faculties.map((item) => item.id !== modal.facultyId ? item : ({
              ...item,
              departments: [...item.departments, { ...created, active: created.isActive !== false }],
            })),
          }))
        }
      }
      setModal(null)
      setDepartmentName('')
      setCollegeName('')
      setFacultyName('')
      setLevelName('')
      setLevelProgrammeId('')
      setProgrammeName('')
    } catch (e) {
      setError(`Could not save school structure: ${e.message}`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-screen w-full bg-[#E9E9EA] p-3 md:p-[27px]">
      <div className="flex gap-4 md:gap-6">
        <Sidebar active="structure" publishingAs="Campus Update" onNavigate={onNavigate} open={navOpen} onClose={() => setNavOpen(false)} />

        <main className="flex min-w-0 flex-1 flex-col gap-4 md:gap-6">
          <Topbar
            title="School structure"
            subtitle="Manage the structure used by this institution across Campus Update."
            onMenu={() => setNavOpen(true)}
          />

          {!institutionId ? (
            <section className="min-h-[480px] rounded-xl border border-[#E5E7EB] bg-white p-5 md:p-8">
              <div className="mb-5">
                <h2 className="text-base font-semibold text-[#111827]">Schools Directory</h2>
                <p className="mt-1 text-sm text-[#6B7280]">Select a school to view its academic structure.</p>
              </div>
              {error && <p role="alert" className="mb-4 rounded-lg bg-[#FEE4E2] px-4 py-3 text-sm text-[#D92D20]">{error}</p>}
              <div className="overflow-x-auto rounded-lg border border-[#E5E7EB]">
                <table className="w-full min-w-[680px] border-collapse" data-cards="true">
                  <thead>
                    <tr className="h-10 bg-[#F9FAFB]">
                      <th className="px-3 text-left text-[11px] font-semibold uppercase tracking-wide text-[#6B7280]">School name</th>
                      <th className="px-3 text-left text-[11px] font-semibold uppercase tracking-wide text-[#6B7280]">Code / ID</th>
                      <th className="px-3 text-left text-[11px] font-semibold uppercase tracking-wide text-[#6B7280]">Total colleges</th>
                      <th className="px-3 text-left text-[11px] font-semibold uppercase tracking-wide text-[#6B7280]">Status</th>
                      <th className="w-24 px-3 text-left text-[11px] font-semibold uppercase tracking-wide text-[#6B7280]">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {schools.map((school) => {
                      const status = school.isActive === false || school.status === 'Deactivated' ? 'Inactive' : 'Active'
                      return (
                        <tr key={school.id} className="h-[54px] border-t border-[#E5E7EB] text-sm text-[#344054]">
                          <td className="px-3 font-semibold text-[#111827]" data-label="SCHOOL NAME">
                            <button type="button" onClick={() => setInstitutionId(String(school.id))} className="text-left hover:text-[#4F46E5]">{school.name}</button>
                          </td>
                          <td className="px-3" data-label="CODE / ID">{shortName(school)}</td>
                          <td className="px-3" data-label="TOTAL COLLEGES">{school.colleges?.length || 0}</td>
                          <td className="px-3" data-label="STATUS">
                            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${status === 'Active' ? 'bg-[#E8F6F2] text-[#027A63]' : 'bg-[#F2F4F7] text-[#667085]'}`}>
                              <span className="h-1.5 w-1.5 rounded-full bg-current" />{status}
                            </span>
                          </td>
                          <td className="px-3" data-label="ACTION">
                            <button type="button" onClick={() => setInstitutionId(String(school.id))} className="font-medium text-[#4F46E5] hover:underline">View</button>
                          </td>
                        </tr>
                      )
                    })}
                    {!schools.length && !error && (
                      <tr><td colSpan={5} className="px-4 py-10 text-center text-sm text-[#6B7280]">{schoolsLoading ? 'Loading schools…' : 'No schools found.'}</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          ) : (
            <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-white px-5 py-4">
            <div className="flex min-w-0 flex-col gap-1">
              <button type="button" onClick={() => { setInstitutionId(''); setError('') }} className="w-fit text-xs font-medium text-[#4F46E5] hover:underline">‹ Schools Directory</button>
              <h2 className="truncate text-base font-semibold text-[#111827]">{selectedSchool?.name || 'School structure'}</h2>
            </div>
            <label className="flex items-center gap-2 text-sm font-medium text-[#374151]">
              Institution
              <select
                value={institutionId}
                disabled={saving}
                onChange={(event) => setInstitutionId(event.target.value)}
                className="h-10 max-w-[240px] rounded-lg border border-[#D1D5DC] bg-white px-3 outline-none focus:border-[#4F46E5] disabled:opacity-50"
              >
                {schools.map((school) => <option key={school.id} value={school.id}>{school.name}</option>)}
              </select>
            </label>
          </div>

          {error && <p role="alert" className="rounded-lg bg-[#FEE4E2] px-4 py-3 text-sm text-[#D92D20]">{error}</p>}
          {loading && <p role="status" className="text-sm text-[#6B7280]">Loading school structure…</p>}
          {!loading && institutionId && !structure.faculties.length && !error && (
            <p className="rounded-lg border border-[#E5E7EB] bg-white px-4 py-3 text-sm text-[#6B7280]">No faculties have been added to this institution yet.</p>
          )}

          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.05fr)_minmax(300px,0.95fr)]">
            <div className="flex min-w-0 flex-col gap-2">
              {(structure.colleges.length ? structure.colleges : [{ id: 'unassigned', name: 'Institution structure', active: true }]).map((college) => {
                const collegeFaculties = structure.faculties.filter((faculty) =>
                  college.id === 'unassigned' ? !faculty.collegeId : faculty.collegeId === college.id,
                )
                return (
                  <section key={college.id} className="overflow-visible rounded-lg border border-[#E5E7EB] bg-white">
                    <div className="flex h-12 items-center justify-between px-4">
                      <div className="flex items-center gap-2">
                        <button type="button" className="text-[#667085]">⌄</button>
                        <h2 className="text-sm font-semibold text-[#111827]">{college.name}</h2>
                      </div>
                      <button type="button" aria-label={`Actions for ${college.name}`} className="text-[#667085]">···</button>
                    </div>

                    {collegeFaculties.map((faculty) => (
                      <section key={faculty.id} className="mx-4 mb-3 overflow-visible rounded-lg border border-[#E5E7EB]">
                        <div className="flex h-10 items-center px-3 text-xs font-semibold text-[#344054]">
                          <span className="mr-2">⌄</span>{faculty.name}
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[400px] table-fixed border-collapse" data-cards="true">
                            <thead>
                              <tr className="h-8 border-b border-[#E5E7EB] bg-[#F9FAFB]">
                                <th className="w-[38%] px-3 text-left text-[10px] font-semibold uppercase text-[#6B7280]">Faculty</th>
                                <th className="w-[31%] px-3 text-left text-[10px] font-semibold uppercase text-[#6B7280]">Department</th>
                                <th className="w-[17%] px-3 text-left text-[10px] font-semibold uppercase text-[#6B7280]">Status</th>
                                <th className="w-[14%] px-3 text-left text-[10px] font-semibold uppercase text-[#6B7280]">Action</th>
                              </tr>
                            </thead>
                            <tbody>
                              {faculty.departments.map((department) => {
                                const menuId = `${faculty.id}:${department.id}`
                                return (
                                  <tr key={department.id} className="h-10 border-b border-[#F3F4F6] last:border-0">
                                    <td className="overflow-hidden px-3 text-[11px] font-medium text-[#1F2937]" data-label="FACULTY">
                                      <span className="block truncate">{faculty.name}</span>
                                    </td>
                                    <td className="overflow-hidden px-3 text-[11px] text-[#344054]" data-label="DEPARTMENT"><span className="block truncate">{department.name}</span></td>
                                    <td className="px-3" data-label="STATUS"><ActivePill active={department.active} /></td>
                                    <td className="relative px-3" data-label="ACTION">
                                      <button type="button" aria-label={`Actions for ${department.name}`} onClick={() => setMenu(menu === menuId ? null : menuId)} className="text-sm font-bold tracking-[2px] text-[#6B7280]">···</button>
                                      {menu === menuId && (
                                        <div className="absolute right-2 top-8 z-20 w-36 rounded-lg border border-[#E5E7EB] bg-white p-1 shadow-lg">
                                          <button type="button" className="w-full rounded px-3 py-2 text-left text-xs hover:bg-[#F9FAFB]" onClick={() => { setDepartmentName(department.name); setModal({ type: 'department', facultyId: faculty.id, departmentId: department.id }); setMenu(null) }}>Edit department</button>
                                          <button type="button" className="w-full rounded px-3 py-2 text-left text-xs hover:bg-[#F9FAFB]" onClick={() => { setProgrammeName(''); setModal({ type: 'programme', facultyId: faculty.id, departmentId: department.id }); setMenu(null) }}>Add programme</button>
                                          <button type="button" disabled={saving} className="w-full rounded px-3 py-2 text-left text-xs hover:bg-[#F9FAFB] disabled:opacity-50" onClick={() => { updateDepartment(faculty.id, department.id, { active: !department.active }); setMenu(null) }}>{department.active ? 'Deactivate' : 'Activate'}</button>
                                        </div>
                                      )}
                                    </td>
                                  </tr>
                                )
                              })}
                            </tbody>
                          </table>
                        </div>
                        <div className="px-3 py-2">
                          <button type="button" disabled={saving || loading} onClick={() => { setDepartmentName(''); setModal({ type: 'department', facultyId: faculty.id }) }} className="inline-flex h-8 items-center gap-2 rounded-md bg-[#4F46E5] px-3 text-xs font-medium text-white disabled:opacity-50">
                            Add Department <PlusIcon className="h-3.5 w-3.5" stroke="#fff" />
                          </button>
                        </div>
                      </section>
                    ))}

                    {college.id !== 'unassigned' && (
                      <div className="px-4 pb-4">
                        <button type="button" disabled={saving || loading} onClick={() => { setFacultyName(''); setModal({ type: 'faculty', collegeId: college.id }) }} className="inline-flex h-8 items-center gap-2 rounded-md bg-[#4F46E5] px-3 text-xs font-medium text-white disabled:opacity-50">
                          Add Faculty <PlusIcon className="h-3.5 w-3.5" stroke="#fff" />
                        </button>
                      </div>
                    )}
                  </section>
                )
              })}

              {institutionId && (
                <button type="button" disabled={saving || loading} onClick={() => { setCollegeName(''); setModal({ type: 'college' }) }} className="mt-1 inline-flex h-10 w-fit items-center gap-2 rounded-lg bg-[#4F46E5] px-4 text-sm font-semibold text-white disabled:opacity-50">
                  Add College <PlusIcon className="h-4 w-4" stroke="#fff" />
                </button>
              )}
            </div>

            <div className="flex flex-col gap-5">
              <section className="rounded-lg border border-[#E5E7EB] bg-white p-5">
                <div className="mb-3">
                  <h2 className="text-sm font-semibold text-[#1F2937]">Level in use</h2>
                  <p className="mt-1 text-[11px] text-[#4F46E5]">Turn off levels this school does not use.</p>
                </div>
                <div className="overflow-hidden rounded-lg border border-[#E5E7EB]">
                  {Object.entries(structure.levelsInUse).map(([label, checked], index) => (
                    <div key={label} className={`flex h-11 items-center justify-between px-3 ${index ? 'border-t border-[#F3F4F6]' : ''}`}>
                      <span className="text-xs text-[#111827]">{label}</span>
                      <Switch
                        checked={checked}
                        label={`${label} in use`}
                        disabled={saving || loading || !institutionId}
                        onChange={() => saveSettings(label, checked)}
                      />
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-lg border border-[#E5E7EB] bg-white p-5">
                <h2 className="mb-3 text-sm font-semibold text-[#1F2937]">Academic Level</h2>
                {structure.levelsInUse['Academic levels'] ? (
                  <div className="flex flex-wrap gap-2">
                    {structure.academicLevels.map((level) => (
                      <span key={level.id} className="rounded-md bg-[#EEEDFD] px-3 py-1.5 text-[11px] font-medium text-[#111827]">
                        {level.name}
                        {!level.programmeId && <span className="ml-1 font-normal text-[#6B7280]">· school-wide</span>}
                      </span>
                    ))}
                    {!structure.academicLevels.length && <p className="text-xs text-[#6B7280]">No academic levels have been configured.</p>}
                  </div>
                ) : (
                  <p className="text-xs text-[#6B7280]">Academic levels are turned off for this school.</p>
                )}
                <button
                  type="button"
                  disabled={saving || loading || !institutionId}
                  onClick={() => { setLevelName(''); setLevelProgrammeId(structure.programmes.length === 1 ? structure.programmes[0].id : ''); setModal({ type: 'level' }) }}
                  className="mt-3 inline-flex h-7 items-center gap-2 rounded bg-[#4F46E5] px-3 text-[11px] font-medium text-white hover:bg-[#4338CA] disabled:opacity-50"
                >
                  Add level
                  <PlusIcon className="h-3.5 w-3.5" stroke="#fff" />
                </button>
              </section>
            </div>
          </div>
            </>
          )}
        </main>
      </div>

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={submitModal} className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h2 className="text-base font-semibold text-[#111827]">
              {modal.type === 'level'
                ? 'Add academic level'
                : modal.type === 'college'
                  ? 'Add college'
                  : modal.type === 'faculty'
                    ? 'Add faculty'
                    : modal.type === 'programme'
                      ? 'Add programme'
                      : modal.departmentId ? 'Edit department' : 'Add department'}
            </h2>
            <label className="mt-4 flex flex-col gap-2 text-sm text-[#374151]">
              {modal.type === 'level'
                ? 'Level name'
                : modal.type === 'college'
                  ? 'College name'
                  : modal.type === 'faculty'
                    ? 'Faculty name'
                    : modal.type === 'programme'
                      ? 'Programme name'
                      : 'Department name'}
              <input
                autoFocus
                required
                value={modal.type === 'level'
                  ? levelName
                  : modal.type === 'college'
                    ? collegeName
                    : modal.type === 'faculty'
                      ? facultyName
                      : modal.type === 'programme'
                        ? programmeName
                        : departmentName}
                onChange={(event) => {
                  if (modal.type === 'level') setLevelName(event.target.value)
                  else if (modal.type === 'college') setCollegeName(event.target.value)
                  else if (modal.type === 'faculty') setFacultyName(event.target.value)
                  else if (modal.type === 'programme') setProgrammeName(event.target.value)
                  else setDepartmentName(event.target.value)
                }}
                className="h-10 rounded-lg border border-[#D1D5DC] px-3 outline-none focus:border-[#4F46E5]"
              />
            </label>
            {modal.type === 'level' && (
              <label className="mt-4 flex flex-col gap-2 text-sm text-[#374151]">
                Programme
                <select
                  value={levelProgrammeId}
                  onChange={(event) => setLevelProgrammeId(event.target.value)}
                  className="h-10 rounded-lg border border-[#D1D5DC] bg-white px-3 outline-none focus:border-[#4F46E5]"
                >
                  <option value="">School-wide (no programme)</option>
                  {structure.programmes.map((programme) => (
                    <option key={programme.id} value={programme.id}>{programme.name}</option>
                  ))}
                </select>
                <span className="text-xs text-[#6B7280]">Leave it school-wide, or attach the level to a programme.</span>
              </label>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={() => setModal(null)} className="h-10 rounded-lg border border-[#E5E7EB] px-4 text-sm text-[#374151]">Cancel</button>
              <button type="submit" disabled={saving} className="h-10 rounded-lg bg-[#4F46E5] px-4 text-sm font-semibold text-white hover:bg-[#4338CA] disabled:opacity-50">{saving ? 'Saving…' : 'Save'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
