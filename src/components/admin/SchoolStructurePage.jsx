import { useState } from 'react'
import Sidebar from './Sidebar.jsx'
import Topbar from './Topbar.jsx'
import { PlusIcon } from './Icons.jsx'

const STORAGE_KEY = 'cu_school_structure'

const DEFAULT_STRUCTURE = {
  faculties: [
    {
      id: 'computing',
      name: 'Faculty of Computing & IT (FOCIT)',
      departments: ['Computer Science', 'Software Engineering', 'Cyber Security'].map((name, index) => ({
        id: `computing-${index}`,
        name,
        active: true,
      })),
    },
    {
      id: 'science',
      name: 'Faculty of Science',
      departments: ['Biochemistry', 'Food Science & Technology', 'Radiography'].map((name, index) => ({
        id: `science-${index}`,
        name,
        active: true,
      })),
    },
    {
      id: 'engineering',
      name: 'Faculty of Engineering',
      departments: ['Civil Engineering', 'Electrical Engineering', 'Mechanical Engineering'].map((name, index) => ({
        id: `engineering-${index}`,
        name,
        active: true,
      })),
    },
    {
      id: 'health',
      name: 'Faculty of Health Sciences',
      departments: ['Nursing', 'Public Health', 'Medical Laboratory Science'].map((name, index) => ({
        id: `health-${index}`,
        name,
        active: true,
      })),
    },
  ],
  levelsInUse: {
    Colleges: true,
    Faculties: true,
    Departments: true,
    'Academic levels': true,
  },
  academicLevels: ['100 level', '200 level', '300 level', '400 level', '500 level'],
}

function getInitialStructure() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY))
    if (saved?.faculties && saved?.levelsInUse && saved?.academicLevels) return saved
  } catch {
    return DEFAULT_STRUCTURE
  }
  return DEFAULT_STRUCTURE
}

function ActivePill({ active }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium leading-3 ${active ? 'bg-[rgba(16,158,117,0.1)] text-[#109E75]' : 'bg-[#F3F4F6] text-[#667085]'}`}>
      <span className="h-1 w-1 rounded-full bg-current" />
      {active ? 'Active' : 'Inactive'}
    </span>
  )
}

function Switch({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`relative h-5 w-10 shrink-0 rounded-full transition-colors ${checked ? 'bg-[#4F46E5]' : 'bg-[#D1D5DB]'}`}
    >
      <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${checked ? 'translate-x-[22px]' : 'translate-x-0.5'}`} />
    </button>
  )
}

export default function SchoolStructurePage({ onNavigate }) {
  const [structure, setStructure] = useState(getInitialStructure)
  const [navOpen, setNavOpen] = useState(false)
  const [modal, setModal] = useState(null)
  const [departmentName, setDepartmentName] = useState('')
  const [levelName, setLevelName] = useState('')
  const [menu, setMenu] = useState(null)
  const [error, setError] = useState('')

  const save = (next) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      setStructure(next)
      setError('')
      return true
    } catch (e) {
      setError(`Could not save school structure: ${e.message}`)
      return false
    }
  }

  const updateDepartment = (facultyId, departmentId, update) => {
    save({
      ...structure,
      faculties: structure.faculties.map((faculty) => faculty.id !== facultyId ? faculty : ({
        ...faculty,
        departments: faculty.departments.map((department) =>
          department.id === departmentId ? { ...department, ...update } : department,
        ),
      })),
    })
  }

  const submitModal = (event) => {
    event.preventDefault()
    const value = modal?.type === 'level' ? levelName.trim() : departmentName.trim()
    if (!value) return

    const next = modal.type === 'level'
      ? { ...structure, academicLevels: [...structure.academicLevels, value] }
      : {
          ...structure,
          faculties: structure.faculties.map((faculty) => faculty.id !== modal.facultyId ? faculty : ({
            ...faculty,
            departments: modal.departmentId
              ? faculty.departments.map((department) => department.id === modal.departmentId ? { ...department, name: value } : department)
              : [...faculty.departments, { id: `department-${Date.now()}`, name: value, active: true }],
          })),
        }

    if (save(next)) {
      setModal(null)
      setDepartmentName('')
      setLevelName('')
    }
  }

  return (
    <div className="min-h-screen w-full bg-[#E9E9EA] p-3 md:p-[27px]">
      <div className="flex gap-4 md:gap-6">
        <Sidebar active="structure" publishingAs="Campus Update" onNavigate={onNavigate} open={navOpen} onClose={() => setNavOpen(false)} />

        <main className="flex min-w-0 flex-1 flex-col gap-4 md:gap-6">
          <Topbar
            title="School structure"
            subtitle="Set up faculties, departments, and academic levels. Changes save on this device."
            onMenu={() => setNavOpen(true)}
          />

          {error && <p role="alert" className="rounded-lg bg-[#FEE4E2] px-4 py-3 text-sm text-[#D92D20]">{error}</p>}

          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.05fr)_minmax(300px,0.95fr)]">
            <div className="flex min-w-0 flex-col gap-2">
              {structure.faculties.map((faculty) => (
                <section key={faculty.id} className="overflow-visible rounded-lg border border-[#E5E7EB] bg-white">
                  <table className="w-full table-fixed border-collapse">
                    <thead>
                      <tr className="h-8 border-b border-[#E5E7EB]">
                        <th className="w-[38%] px-2 text-left text-[10px] font-semibold uppercase text-[#6B7280]">Faculty</th>
                        <th className="w-[31%] px-2 text-left text-[10px] font-semibold uppercase text-[#6B7280]">Department</th>
                        <th className="w-[17%] px-2 text-left text-[10px] font-semibold uppercase text-[#6B7280]">Status</th>
                        <th className="w-[14%] px-2 text-left text-[10px] font-semibold uppercase text-[#6B7280]">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {faculty.departments.map((department, index) => {
                        const menuId = `${faculty.id}:${department.id}`
                        return (
                          <tr key={department.id} className="h-10 border-b border-[#F3F4F6] last:border-0">
                            <td className="overflow-hidden px-2 text-[11px] font-medium text-[#1F2937]">
                              {index === 0 ? <span className="block truncate">{faculty.name}</span> : null}
                            </td>
                            <td className="overflow-hidden px-2 text-[11px] text-[#344054]"><span className="block truncate">{department.name}</span></td>
                            <td className="px-2"><ActivePill active={department.active} /></td>
                            <td className="relative px-2">
                              <button
                                type="button"
                                aria-label={`Actions for ${department.name}`}
                                onClick={() => setMenu(menu === menuId ? null : menuId)}
                                className="flex h-7 w-7 items-center justify-center rounded-md text-sm font-bold tracking-[2px] text-[#6B7280] hover:bg-[#F3F4F6]"
                              >
                                ···
                              </button>
                              {menu === menuId && (
                                <div className="absolute right-2 top-8 z-20 w-36 rounded-lg border border-[#E5E7EB] bg-white p-1 shadow-lg">
                                  <button type="button" className="w-full rounded px-3 py-2 text-left text-xs hover:bg-[#F9FAFB]" onClick={() => {
                                    setDepartmentName(department.name)
                                    setModal({ type: 'department', facultyId: faculty.id, departmentId: department.id })
                                    setMenu(null)
                                  }}>Edit department</button>
                                  <button type="button" className="w-full rounded px-3 py-2 text-left text-xs hover:bg-[#F9FAFB]" onClick={() => {
                                    updateDepartment(faculty.id, department.id, { active: !department.active })
                                    setMenu(null)
                                  }}>{department.active ? 'Deactivate' : 'Activate'}</button>
                                </div>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                  <div className="px-2 py-1">
                    <button
                      type="button"
                      onClick={() => { setDepartmentName(''); setModal({ type: 'department', facultyId: faculty.id }) }}
                      className="inline-flex h-7 items-center gap-2 rounded bg-[#4F46E5] px-3 text-[11px] font-medium text-white hover:bg-[#4338CA]"
                    >
                      Add Department
                      <PlusIcon className="h-3.5 w-3.5" stroke="#fff" />
                    </button>
                  </div>
                </section>
              ))}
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
                        onChange={() => save({
                          ...structure,
                          levelsInUse: { ...structure.levelsInUse, [label]: !checked },
                        })}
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
                      <span key={level} className="rounded-md bg-[#EEEDFD] px-3 py-1.5 text-[11px] font-medium text-[#111827]">{level}</span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#6B7280]">Academic levels are turned off for this school.</p>
                )}
                <button
                  type="button"
                  onClick={() => { setLevelName(''); setModal({ type: 'level' }) }}
                  className="mt-3 inline-flex h-7 items-center gap-2 rounded bg-[#4F46E5] px-3 text-[11px] font-medium text-white hover:bg-[#4338CA]"
                >
                  Add level
                  <PlusIcon className="h-3.5 w-3.5" stroke="#fff" />
                </button>
              </section>
            </div>
          </div>
        </main>
      </div>

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={submitModal} className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h2 className="text-base font-semibold text-[#111827]">
              {modal.type === 'level' ? 'Add academic level' : modal.departmentId ? 'Edit department' : 'Add department'}
            </h2>
            <label className="mt-4 flex flex-col gap-2 text-sm text-[#374151]">
              {modal.type === 'level' ? 'Level name' : 'Department name'}
              <input
                autoFocus
                required
                value={modal.type === 'level' ? levelName : departmentName}
                onChange={(event) => modal.type === 'level' ? setLevelName(event.target.value) : setDepartmentName(event.target.value)}
                className="h-10 rounded-lg border border-[#D1D5DC] px-3 outline-none focus:border-[#4F46E5]"
              />
            </label>
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={() => setModal(null)} className="h-10 rounded-lg border border-[#E5E7EB] px-4 text-sm text-[#374151]">Cancel</button>
              <button type="submit" className="h-10 rounded-lg bg-[#4F46E5] px-4 text-sm font-semibold text-white hover:bg-[#4338CA]">Save</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
