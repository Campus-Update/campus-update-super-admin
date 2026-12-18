import { useEffect, useState } from 'react'
import OverviewPage from './components/admin/OverviewPage.jsx'
import UsersPage from './components/admin/UsersPage.jsx'
import SchoolsPage from './components/admin/SchoolsPage.jsx'
import SchoolStructurePage from './components/admin/SchoolStructurePage.jsx'
import SchoolDetailPage from './components/admin/SchoolDetailPage.jsx'
import SchoolAdminsPage from './components/admin/SchoolAdminsPage.jsx'
import ContentMonitoringPage from './components/admin/ContentMonitoringPage.jsx'
import ExternalEventsPage from './components/admin/ExternalEventsPage.jsx'
import AdvertisementsPage from './components/admin/AdvertisementsPage.jsx'
import LoginPage from './components/admin/LoginPage.jsx'
import AuditLogPage from './components/admin/AuditLogPage.jsx'
import AnalyticsPage from './components/admin/AnalyticsPage.jsx'
import SettingsPage from './components/admin/SettingsPage.jsx'
import AccountSetupPage from './components/admin/AccountSetupPage.jsx'
import { getAuth } from './lib/api.js'
import ErrorBoundary from './components/ErrorBoundary.jsx'

const PAGES = ['users', 'schools', 'admins', 'structure', 'content', 'events', 'ads', 'audit', 'analytics', 'settings']

const fromHash = () => {
  const h = window.location.hash.replace(/^#\/?/, '')
  if (h.startsWith('setup')) return { page: 'setup', setupQuery: h.includes('?') ? h.split('?')[1] : '' }
  const m = h.match(/^schools\/([^/]+)$/)
  if (m) return { page: 'school-detail', id: m[1] }
  const ad = h.match(/^ads\/([^/]+)$/)
  if (ad) return { page: 'ad-detail', id: ad[1] }
  const contentComposer = h.match(/^content\/(news|event|announcement)\/new$/)
  if (contentComposer) return { page: 'content', composeType: contentComposer[1] }
  if (h === 'content/announcements') return { page: 'content', initialTab: 'announcements' }
  return { page: PAGES.includes(h) ? h : 'overview' }
}

export default function App() {
  const [route, setRoute] = useState(fromHash)
  const [authed, setAuthed] = useState(() => !!getAuth())

  useEffect(() => {
    const onHash = () => setRoute(fromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  if (route.page === 'setup') return <AccountSetupPage query={route.setupQuery} />
  if (!authed) return <LoginPage onLoggedIn={() => setAuthed(true)} />

  const navigate = (id) => {
    if (PAGES.includes(id) || id === 'overview' || ['content/announcements', 'content/news/new', 'content/event/new', 'content/announcement/new'].includes(id)) {
      window.location.hash = `/${id}`
    }
  }

  const page = (() => {
    if (route.page === 'school-detail') return <SchoolDetailPage schoolId={route.id} onNavigate={navigate} />
    if (route.page === 'ad-detail') return <AdvertisementsPage adId={route.id} onNavigate={navigate} />
    if (route.page === 'users') return <UsersPage onNavigate={navigate} />
    if (route.page === 'schools') return <SchoolsPage onNavigate={navigate} />
    if (route.page === 'structure') return <SchoolStructurePage onNavigate={navigate} />
    if (route.page === 'admins') return <SchoolAdminsPage onNavigate={navigate} />
    if (route.page === 'content') return <ContentMonitoringPage onNavigate={navigate} initialTab={route.initialTab} initialCompose={route.composeType} />
    if (route.page === 'events') return <ExternalEventsPage onNavigate={navigate} />
    if (route.page === 'ads') return <AdvertisementsPage onNavigate={navigate} />
    if (route.page === 'audit') return <AuditLogPage onNavigate={navigate} />
    if (route.page === 'analytics') return <AnalyticsPage onNavigate={navigate} />
    if (route.page === 'settings') return <SettingsPage onNavigate={navigate} />
    return <OverviewPage onNavigate={navigate} />
  })()

  return (
    <ErrorBoundary routeKey={`${route.page}:${route.id || ''}`}>
      {page}
    </ErrorBoundary>
  )
}
