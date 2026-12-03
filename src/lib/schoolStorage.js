const STORAGE_KEY = 'cu_admin_schools'
const LEGACY_IDS_KEY = 'campus-update-school-ids'

function parseArray(value) {
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function getSavedSchools() {
  const saved = parseArray(window.localStorage.getItem(STORAGE_KEY))
  const legacyIds = parseArray(window.sessionStorage.getItem(LEGACY_IDS_KEY))
  const legacy = legacyIds
    .map((id) => {
      try {
        return JSON.parse(window.sessionStorage.getItem(`campus-update-school-${id}`))
      } catch {
        return null
      }
    })
    .filter(Boolean)

  if (legacy.length) {
    const byId = new Map(saved.map((school) => [String(school.id), school]))
    legacy.forEach((school) => byId.set(String(school.id), { ...byId.get(String(school.id)), ...school }))
    const migrated = [...byId.values()]
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated))
    return migrated
  }

  return saved
}

export function saveSchool(school) {
  const schools = getSavedSchools()
  const next = [school, ...schools.filter((item) => String(item.id) !== String(school.id))]
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
}

export function mergeSchools(serverSchools, savedSchools) {
  const merged = serverSchools.map((serverSchool) => {
    const saved = savedSchools.find((item) =>
      String(item.id) === String(serverSchool.id)
      || (item.apiId && String(item.apiId) === String(serverSchool.id))
      || (item.slug && item.slug === serverSchool.slug),
    )
    if (!saved) return serverSchool

    return {
      ...saved,
      ...serverSchool,
      apiId: saved.apiId || serverSchool.id,
      status: saved.status || serverSchool.status,
    }
  })
  const serverIds = new Set(merged.map((school) => String(school.id)))
  const savedOnly = savedSchools.filter((saved) =>
    !serverIds.has(String(saved.id))
    && !serverSchools.some((serverSchool) =>
      (saved.apiId && String(saved.apiId) === String(serverSchool.id))
      || (saved.slug && saved.slug === serverSchool.slug),
    ),
  )

  return [...savedOnly, ...merged]
}
