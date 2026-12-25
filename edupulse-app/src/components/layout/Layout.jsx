import {useAssessmentFocusBlocked} from '../academic/assessmentFocus'
import ModalLayer from '../ui/ModalLayer'
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { WorkspaceStatus, useWorkspace, useWorkspaceViewState } from '../../context/WorkspaceContext'
import { SkeletonContent } from '../ui/LoadingFeedback'
import { useTheme } from '../../context/ThemeContext'
import { useNotifications } from '../../data/notifications'
import {
  LayoutDashboard, BookOpen, BarChart3, CalendarDays, LogOut,
  ChevronDown, Bell, Search, Menu, X,
  ChevronRight, ClipboardCheck, Users, GraduationCap,
} from 'lucide-react'
import { Suspense, useState, useEffect, useRef } from 'react'
import Pulse from '../pulse/Pulse'
import EduPulseMark from '../brand/EduPulseMark'
import { recordAudit } from '../../lib/audit'
import { PERFORMANCE_ROLES } from '../../lib/access'

// Navigation architecture — one top-bar station per FLOW_SPEC phase, max 5
// primary sections per role; anything below that altitude lives in the
// page tabs, addressed by `?tab=`.
// Instructor: Dashboard → Syllabus (Phase 2) → Courseware (Phase 3) →
//   Student Monitoring + Performance (Phase 5).
// Student: Dashboard → My Courses (Phase 4) → My Performance.
const SECTIONS = [
  ...[['dean','Dean'],['associate_dean','Program Coordinator'],['instructor','Instructor'],['student','Student']].map(([role,label]) => ({key:`admin-${role}`,path:`/dashboard?role=${role}`,label,icon:Users,roles:['admin'],monitorRole:role})),
  { key: 'dashboard', path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: 'all', relatedPaths: ['/records', '/course-loading'] },
  // Weekly class meetings: what an instructor teaches or a student is enrolled in.
  { key: 'schedule', path: '/schedule', label: 'Schedule', icon: CalendarDays, roles: ['dean','associate_dean','instructor','student'] },
  { key: 'dean-monitor', path: '/syllabi-delivery', label: 'Syllabi & Delivery', icon: BookOpen, roles: ['dean','associate_dean'], relatedPaths: ['/monitor'] },
  { key: 'dean-instructors', path: '/instructors', label: 'Instructors', icon: GraduationCap, roles: ['dean','associate_dean'] },


  // ── Instructor ────────────────────────────────────────────────────────
  { key: 'syllabus', path: '/syllabus', label: 'Syllabus', icon: BookOpen, roles: ['instructor'] },
  // A class opens from Home as a page over it, so instructors have no separate Course station.
  {
    key: 'scoring', path: '/student-monitoring', label: 'Student Monitoring', icon: ClipboardCheck, roles: ['instructor'],
  },

  // ── Student ───────────────────────────────────────────────────────────
  { key: 'assessments', path: '/assessment', label: 'Practice Assessments', icon: ClipboardCheck, roles: ['student'] },
  {
    key: 'performance', path: '/performance', label: 'Performance', icon: BarChart3, roles: PERFORMANCE_ROLES.filter(role=>role==='student'),
  },
]

function canSee(item, role) {
  return item.roles === 'all' || item.roles.includes(role)
}

function Breadcrumbs() {
  const location = useLocation()
  const {user}=useAuth()
  const parts = location.pathname.split('/').filter(Boolean)
  if (parts.length === 0 || (parts.length === 1 && parts[0] === 'dashboard')) return null

  const crumbs = parts.map((part, i) => ({
    label: user?.role==='student'&&part==='courseware'?'My Courses':user?.role==='student'&&part==='assessment'?'Practice Assessments':['dean','associate_dean'].includes(user?.role)&&part==='records'?'Home':part==='syllabi-delivery'?'Syllabi & Delivery':part === 'courseware'||(part==='records'&&['dean','associate_dean'].includes(user?.role)) ? 'Course' : part.charAt(0).toUpperCase() + part.slice(1).replace(/-/g, ' '),
    path: '/' + parts.slice(0, i + 1).join('/'),
  }))

  // Links are inline-flex so the 44 px mobile touch-target height keeps their text centred on the row.
  return (
    <nav aria-label="Breadcrumb" className="breadcrumb" style={{
      padding: '12px 24px',
      display: 'flex', alignItems: 'center', gap: '8px',
      fontSize: '0.8125rem', color: 'var(--gray-500)',
      background: 'var(--white)',
      borderBottom: '1px solid var(--gray-100)',
    }}>
      <NavLink to="/dashboard" style={{ color: 'var(--sky-500)', fontWeight: 600, display: 'inline-flex', alignItems: 'center' }}>Home</NavLink>
      {crumbs.map((crumb, i) => (
        <span key={i} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <ChevronRight size={12} />
          {i < crumbs.length - 1 ? (
            <NavLink to={crumb.path} style={{ color: 'var(--sky-500)', fontWeight: 600, display: 'inline-flex', alignItems: 'center' }}>{crumb.label}</NavLink>
          ) : (
            <span style={{ fontWeight: 600, color: 'var(--gray-700)' }}>{crumb.label}</span>
          )}
        </span>
      ))}
    </nav>
  )
}

function RoleSwitchPopover({ onClose }) {
  const { switchRole, user } = useAuth()
  const navigate = useNavigate()
  const roles = [
    { key: 'admin', label: 'System Admin', desc: 'System health, accounts and audit logs' },
    { key: 'dean', label: 'Dean', desc: 'Course loading and academic monitoring' },
    { key: 'associate_dean', label: 'Program Coordinator', desc: 'Course loading and academic monitoring' },
    { key: 'instructor', label: 'Instructor', desc: 'Syllabus, courseware, student monitoring' },
    { key: 'student', label: 'Student', desc: 'Open materials, answer assessments' },
  ]

  return (
    <ModalLayer className="overlay-backdrop" onClick={onClose}>
      <div className="popover-content" style={{ maxWidth: '360px' }} onClick={e => e.stopPropagation()}>
        <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, marginBottom: '4px' }}>Switch View</h3>
        <p style={{ fontSize: '0.75rem', color: 'var(--gray-400)', marginBottom: '16px' }}>You remain signed in as the admin. Choose an account to view its academic records. Your AI connection stays with the admin.</p>
        {roles.map(r => (
          <button key={r.key} onClick={async () => { onClose(); if (await switchRole(r.key)) navigate('/dashboard') }} style={{
            display: 'flex', alignItems: 'center', gap: '12px', width: '100%',
            padding: '12px', borderRadius: 'var(--radius-md)',
            background: user?.role === r.key ? 'var(--sky-50)' : 'transparent',
            border: user?.role === r.key ? '2px solid var(--sky-200)' : '2px solid transparent',
            cursor: 'pointer', marginBottom: '4px', transition: 'all 150ms',
          }}
          onMouseEnter={e => { if (user?.role !== r.key) e.currentTarget.style.background = 'var(--gray-50)' }}
          onMouseLeave={e => { if (user?.role !== r.key) e.currentTarget.style.background = 'transparent' }}
          >
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.875rem', textAlign: 'left' }}>{r.label}</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--gray-500)', textAlign: 'left' }}>{r.desc}</div>
            </div>
            {user?.role === r.key && <span className="badge badge-published" style={{ marginLeft: 'auto' }}>Current</span>}
          </button>
        ))}
      </div>
    </ModalLayer>
  )
}

export default function Layout() {
  const assessmentFocused=useAssessmentFocusBlocked()
  const workspace = useWorkspace()

  const { user, logout, authLoading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  // Only the open surface is retained; search text and account/notification data stay transient.
  const [overlay, setOverlay] = useWorkspaceViewState('layout-overlay', null)
  const activeOverlay = authLoading ? null : overlay
  const showUserMenu = activeOverlay === 'account', showNotifications = activeOverlay === 'notifications'
  const showRoleSwitch = activeOverlay === 'roles'
  const showMobileMenu = activeOverlay === 'mobile'
  const toggleOverlay = name => setOverlay(previous => previous === name ? null : name)
  const { fontScale } = useTheme()
  const searchInputRef = useRef(null)
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    setSearchQuery('')
    searchInputRef.current?.blur()
  }, [location.pathname, location.search])

  // One audit entry per page visit; the user object is replaced on token refresh and must not log the page again.
  const lastAuditedPage = useRef('')
  useEffect(() => {
    const visit = `${user?.id}|${location.pathname}`
    if (!user?.authenticated || lastAuditedPage.current === visit) return
    lastAuditedPage.current = visit
    void recordAudit(user, 'navigation', 'success', location.pathname)
  }, [location.pathname, user])

  useEffect(() => {
    const handleKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); searchInputRef.current?.focus() }
      if (e.key === 'Escape') { setOverlay(null); setSearchQuery(''); searchInputRef.current?.blur() }
      if (e.key === '?' && !e.ctrlKey && !e.metaKey && e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA' && e.target.tagName !== 'SELECT' && !e.target.closest?.('[role="dialog"], [contenteditable="true"]')) {
        e.preventDefault(); navigate('/settings?tab=keyboard-shortcuts')
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [navigate, setOverlay])

  useEffect(() => {
    if (!authLoading && overlay === 'roles' && !user?.canSwitchRoles) setOverlay(null)
  }, [authLoading, overlay, user?.canSwitchRoles, setOverlay])

  const handleLogout = () => { setOverlay(null); logout(); navigate('/') }
  const { notifications: notifs, unreadCount, loading: noticesLoading, error: noticesError, markRead, markAllRead } = useNotifications(user?.role)
  const sections = SECTIONS.filter(s => canSee(s, user?.role)).sort((a,b) => a.key === 'dashboard' ? -1 : b.key === 'dashboard' ? 1 : 0)
  const searchItems = [
    ...sections.map(item => ({ label: item.key === 'dashboard' && ['student','instructor','dean','associate_dean'].includes(user?.role) ? 'Home' : item.label, path: item.path })),
    { label: 'Notifications', path: '/notifications' },
    { label: 'Settings', path: '/settings' },
    { label: 'Account settings', path: '/settings?tab=account' },
    { label: 'Appearance settings', path: '/settings?tab=appearance' },
    { label: 'Notification settings', path: '/settings?tab=notifications' },
    { label: 'AI and Knowledge settings', path: '/settings?tab=ai-provider' },
    { label: 'Data and Privacy settings', path: '/settings?tab=privacy' },
    { label: 'Help and Support', path: '/settings?tab=help' },
    { label: 'Keyboard Shortcuts', path: '/settings?tab=keyboard-shortcuts' },
  ]
  const searchMatches = searchQuery.trim()
    ? searchItems.filter(item => item.label.toLowerCase().includes(searchQuery.trim().toLowerCase())).slice(0, 6)
    : []
  const monitorRole = user?.role === 'admin' ? new URLSearchParams(location.search).get('role') : null
  const current = sections.find(item => item.monitorRole ? item.monitorRole === monitorRole : item.path === location.pathname && !monitorRole || item.relatedPaths?.some(path => location.pathname.startsWith(path)))

  useEffect(() => { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }) }, [location.pathname])
  // Keyed by the first path segment: changing section replays the page entrance, while
  // moving within one (a content-editor item, a ?tab= view) keeps the page's state.
  const pageKey = location.pathname.split('/')[1] || 'dashboard'

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', flexDirection: 'column',
      fontSize: fontScale === 'small' ? '14px' : fontScale === 'large' ? '18px' : '16px',
    }}>
      <header className="app-topbar" role="banner" style={{
        position: 'sticky', top: 0, zIndex: 100,
        background: 'rgba(255, 255, 255, 0.85)',
        backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)',
        borderBottom: '1px solid var(--sky-100)',
        padding: '0 24px', height: '64px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <div className="app-brand" style={{ display: 'flex', alignItems: 'center', gap: '32px' }}>
          <button
            className="mobile-menu-btn"
            aria-label={showMobileMenu ? 'Close menu' : 'Open menu'} aria-expanded={showMobileMenu}
            onClick={() => toggleOverlay('mobile')}
            style={{
              display: 'none', width: 40, height: 40, borderRadius: 'var(--radius-md)',
              background: 'var(--gray-100)', border: 'none', alignItems: 'center', justifyContent: 'center',
              color: 'var(--gray-600)', cursor: 'pointer',
            }}
          >
            {showMobileMenu ? <X size={20} /> : <Menu size={20} />}
          </button>

          <NavLink to="/dashboard" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{
              width: 36, height: 36, borderRadius: 'var(--radius-md)',
              background: 'linear-gradient(135deg, var(--sky-400), var(--sky-500))',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: 'var(--shadow-3d)',
            }}>
              <EduPulseMark size={20} style={{ color: 'white' }} />
            </div>
            <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.125rem', color: 'var(--gray-900)' }}>EduPulse</span>
          </NavLink>

          {/* Top bar: primary sections only — 5 max per role. See NFR-USE-01/02. */}
          <nav className="app-primary-nav" style={{ display: 'flex', gap: '4px' }} role="navigation" aria-label="Main navigation">
            {sections.map(item => {
              const isActive = current?.key === item.key
              const label = item.key === 'dashboard' && ['student','instructor','dean','associate_dean'].includes(user?.role) ? 'Home' : item.label
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  title={label}
                  aria-label={label}
                  aria-current={isActive ? 'page' : false}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '6px',
                    padding: '8px 14px', borderRadius: 'var(--radius-md)',
                    fontWeight: 600, fontSize: '0.875rem',
                    color: isActive ? 'var(--sky-600)' : 'var(--gray-500)',
                    background: isActive ? 'var(--sky-50)' : 'transparent',
                    boxShadow: isActive ? '0 0 0 3px rgba(14, 165, 233, 0.15)' : 'none',
                    transition: 'all 200ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                    textDecoration: 'none',
                  }}
                >
                  <item.icon size={18} />
                  <span className="nav-label">{label}</span>
                </NavLink>
              )
            })}
          </nav>
        </div>

        <div className="app-tools" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div className="topbar-search" style={{ position: 'relative', flex: '0 1 280px', minWidth: '120px' }}>
            <div style={{ height: 38, display: 'flex', alignItems: 'center', gap: 8, padding: '0 11px', border: '1px solid var(--gray-200)', borderRadius: 'var(--radius-full)', background: 'var(--white)', color: 'var(--gray-500)' }}>
              <Search size={16} aria-hidden="true" />
              <input
                ref={searchInputRef}
                aria-label="Search pages and settings"
                placeholder="Search…"
                value={searchQuery}
                onFocus={() => setOverlay(null)}
                onChange={event => setSearchQuery(event.target.value)}
                onKeyDown={event => {
                  if (event.key === 'Enter' && searchMatches[0]) {
                    navigate(searchMatches[0].path)
                    setSearchQuery('')
                    event.currentTarget.blur()
                  }
                }}
                style={{ width: '100%', minWidth: 0, border: 0, outline: 0, background: 'transparent', color: 'var(--gray-800)', font: 'inherit', fontSize: '0.8125rem' }}
              />
              <kbd style={{ flexShrink: 0, color: 'var(--gray-400)', fontSize: '0.65rem' }}>Ctrl K</kbd>
            </div>
            {searchQuery.trim() && <div role="listbox" aria-label="Search results" style={{ position: 'absolute', zIndex: 120, top: '44px', left: 0, right: 0, padding: 6, maxHeight: 320, overflow: 'auto', background: 'var(--white)', border: '1px solid var(--sky-100)', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-3d-hover)' }}>
              {searchMatches.length ? searchMatches.map(item => <NavLink key={`${item.path}:${item.label}`} role="option" aria-selected="false" to={item.path} onClick={() => setSearchQuery('')} style={{ display: 'block', padding: '9px 10px', borderRadius: 'var(--radius-md)', color: 'var(--gray-700)', fontSize: '0.8125rem', textDecoration: 'none' }} onMouseEnter={event => { event.currentTarget.style.background = 'var(--sky-50)' }} onMouseLeave={event => { event.currentTarget.style.background = 'transparent' }}>{item.label}</NavLink>)
                : <div className="text-sm text-muted" style={{ padding: '10px' }}>No matching pages or settings.</div>}
            </div>}
          </div>

          <div style={{ position: 'relative' }}>
            <button aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'} aria-expanded={showNotifications} onClick={() => toggleOverlay('notifications')} style={{
              width: 36, height: 36, borderRadius: 'var(--radius-full)',
              background: 'var(--gray-100)', border: 'none',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: 'var(--gray-500)', cursor: 'pointer', position: 'relative', transition: 'all 200ms',
            }}>
              <Bell size={18} />
              {unreadCount > 0 && (
                <span style={{
                  position: 'absolute', top: 2, right: 2, width: 16, height: 16,
                  borderRadius: 'var(--radius-full)', background: 'var(--red-500)',
                  color: 'white', fontSize: '0.625rem', fontWeight: 700,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>{unreadCount}</span>
              )}
            </button>
            {showNotifications && (
              <div style={{
                position: 'absolute', top: '48px', right: 0, width: '360px',
                background: 'var(--white)', borderRadius: 'var(--radius-xl)',
                boxShadow: 'var(--shadow-3d-hover)', border: '1px solid var(--sky-100)', padding: '16px',
                animation: 'bounceIn 250ms cubic-bezier(0.34, 1.56, 0.64, 1)', transformOrigin: 'top right',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <h4 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '0.9375rem' }}>Notifications</h4>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <button type="button" onClick={() => void markAllRead()} disabled={!unreadCount} style={{ border: 0, padding: 0, background: 'transparent', color: unreadCount ? 'var(--sky-600)' : 'var(--gray-400)', font: 'inherit', fontSize: '0.7rem', fontWeight: 600, cursor: unreadCount ? 'pointer' : 'default' }}>Mark all read</button>
                    <NavLink to="/notifications" onClick={() => setOverlay(null)} style={{ fontSize: '0.75rem', color: 'var(--sky-500)', fontWeight: 600 }}>View All</NavLink>
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {noticesLoading && !notifs.length && <SkeletonContent label="Loading notifications…" rows={3} />}
                  {noticesError && <p role="alert">{noticesError}</p>}
                  {!noticesLoading && !noticesError && !notifs.length && <p className="text-sm text-muted">No notifications yet.</p>}
                  {notifs.slice(0, 3).map(n => (
                    <div key={n.id} style={{
                      padding: '10px 12px', borderRadius: 'var(--radius-md)', opacity: n.read ? 0.75 : 1,
                      background: n.type === 'warning' ? 'var(--amber-100)' : n.type === 'success' ? 'var(--green-100)' : n.type === 'error' ? 'var(--red-100)' : 'var(--sky-50)',
                      fontSize: '0.8125rem', fontWeight: 500,
                      color: n.type === 'warning' ? 'var(--amber-700)' : n.type === 'success' ? 'var(--green-700)' : n.type === 'error' ? 'var(--red-700)' : 'var(--sky-700)',
                    }}>
                      {n.path ? <NavLink to={n.path} onClick={() => { setOverlay(null); if(!n.read)void markRead([n.id]) }}>{n.message}</NavLink> : <button type="button" onClick={() => { if(!n.read)void markRead([n.id]) }} style={{ border: 0, padding: 0, background: 'transparent', color: 'inherit', font: 'inherit', textAlign: 'left' }}>{n.message}</button>}
                      <div style={{ fontSize: '0.6875rem', opacity: 0.7, marginTop: '4px' }}>{n.time}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div style={{ position: 'relative' }}>
            {/* Hidden on phones like the other desktop tools; the role and the view switch are in the account menu there. */}
            {user?.canSwitchRoles ? <button className="desktop-tool" aria-label="Switch admin view" aria-expanded={showRoleSwitch} onClick={() => toggleOverlay('roles')} title="Switch admin view" style={{
              padding: '4px 10px', borderRadius: 'var(--radius-full)',
              background: 'var(--purple-100)', border: '1px solid var(--purple-100)',
              cursor: 'pointer', fontSize: '0.75rem', fontWeight: 700, color: 'var(--purple-500)',
              transition: 'all 200ms',
            }}>
              Admin · {user?.title}
            </button> : <span className="badge badge-published desktop-tool">{user?.title}</span>}
          </div>

          <div style={{ position: 'relative' }}>
            <button aria-label="Account menu" title={user?.name} aria-expanded={showUserMenu} onClick={() => toggleOverlay('account')} style={{
              display: 'flex', alignItems: 'center', gap: '8px',
              padding: '4px 10px 4px 4px', borderRadius: 'var(--radius-full)',
              background: 'var(--white)', border: '2px solid var(--sky-200)',
              cursor: 'pointer', transition: 'all 200ms',
            }}>
              <div style={{
                width: 28, height: 28, borderRadius: 'var(--radius-full)',
                background: 'linear-gradient(135deg, var(--sky-300), var(--sky-400))',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: 'white', fontWeight: 700, fontSize: '0.75rem',
              }}>
                {user?.name?.charAt(0)}
              </div>
              <span className="profile-name" style={{ fontWeight: 600, fontSize: '0.8125rem', color: 'var(--gray-700)' }}>{user?.name?.split(' ')[0]}</span>
              <ChevronDown size={12} style={{ color: 'var(--gray-400)' }} />
            </button>
            {showUserMenu && (
              <div style={{
                position: 'absolute', top: '48px', right: 0, width: '260px',
                background: 'var(--white)', borderRadius: 'var(--radius-xl)',
                boxShadow: 'var(--shadow-3d-hover)', border: '1px solid var(--sky-100)', padding: '8px',
                animation: 'bounceIn 250ms cubic-bezier(0.34, 1.56, 0.64, 1)', transformOrigin: 'top right',
              }}>
                <div style={{ padding: '12px', borderBottom: '1px solid var(--gray-100)', marginBottom: '4px' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.875rem' }}>{user?.name}</div>
                  {user?.baseRole !== 'admin' && <div style={{ fontSize: '0.75rem', color: 'var(--gray-500)' }}>{user?.email}</div>}
                  <div style={{ marginTop: '4px' }}><span className="badge badge-published">{user?.title}</span></div>
                </div>
                {user?.canSwitchRoles && <button onClick={() => setOverlay('roles')} style={{
                  display: 'flex', alignItems: 'center', gap: '8px', width: '100%', padding: '10px 12px',
                  borderRadius: 'var(--radius-md)', background: 'transparent', border: 'none', cursor: 'pointer',
                  color: 'var(--gray-700)', fontWeight: 500, fontSize: '0.875rem', transition: 'background 150ms',
                }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--sky-50)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                >Switch view</button>}
                <NavLink to="/settings" onClick={() => setOverlay(null)} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 12px', borderRadius: 'var(--radius-md)', fontSize: '0.875rem', color: 'var(--gray-700)', fontWeight: 500, transition: 'background 150ms' }}
                  onMouseEnter={e => e.currentTarget.style.background = 'var(--sky-50)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                >Settings</NavLink>

                <button onClick={handleLogout} style={{
                  display: 'flex', alignItems: 'center', gap: '8px', width: '100%', padding: '10px 12px',
                  borderRadius: 'var(--radius-md)', background: 'transparent', border: 'none', cursor: 'pointer',
                  color: 'var(--red-500)', fontWeight: 600, fontSize: '0.875rem', transition: 'background 150ms',
                }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--red-100)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                ><LogOut size={16} /> Sign Out</button>
              </div>
            )}
          </div>
        </div>
      </header>

      {showMobileMenu && (
        <div style={{
          position: 'fixed', inset: 0, top: '64px', zIndex: 99,
          background: 'var(--white)', padding: '16px 24px',
          animation: 'slideIn 250ms cubic-bezier(0.4, 0, 0.2, 1)',
        }}>
          <nav aria-label="Mobile navigation" style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {sections.map(item => {
              const label = item.key === 'dashboard' && ['student','instructor','dean','associate_dean'].includes(user?.role) ? 'Home' : item.label
              return <NavLink key={item.path} to={item.path} aria-current={current?.key===item.key?'page':false} onClick={() => setOverlay(null)}
                style={() => ({
                  display: 'flex', alignItems: 'center', gap: '12px',
                  padding: '14px 16px', borderRadius: 'var(--radius-md)',
                  fontWeight: 600, fontSize: '1rem',
                  color: current?.key === item.key ? 'var(--sky-600)' : 'var(--gray-600)',
                  background: current?.key === item.key ? 'var(--sky-50)' : 'transparent',
                  textDecoration: 'none',
                })}
              >
                <item.icon size={20} /> {label}
              </NavLink>
            })}

          </nav>
        </div>
      )}

      <Breadcrumbs />
      <WorkspaceStatus />

      <div className="app-workspace" style={{ flex: 1, display: 'flex' }}>
        <main id="main-content" style={{ flex: 1, minHeight: 'calc(100vh - 64px)', minWidth: 0 }} role="main" tabIndex={-1}>
          <div key={pageKey} className="page-enter">
            {workspace.loading && !workspace.mode && ['/syllabus', '/courseware', '/content-editor'].some(path => location.pathname.startsWith(path)) ? <div className="container"><SkeletonContent variant="page" label="Loading your workspace…" /></div> : <Suspense fallback={<div className="container"><SkeletonContent variant="page" label="Opening the page…" /></div>}><Outlet /></Suspense>}
          </div>
        </main>
      </div>



      {showRoleSwitch && user?.canSwitchRoles && <RoleSwitchPopover onClose={() => setOverlay(null)} />}
      {!assessmentFocused&&<Pulse />}

      <style>{`
        @media (max-width: 980px) {
          .nav-label, .profile-name { display: none !important; }
          .mobile-menu-btn { display: flex !important; }
          .app-primary-nav { display: none !important; }
          .topbar-search { flex-basis: 190px !important; }
        }
        @media (max-width: 768px) {
          .mobile-menu-btn { display: flex !important; }
          .nav-label { display: none !important; }
          .profile-name { display: none !important; }
        }
        @media (max-width: 767px) {
          .app-tools { flex: 1 1 0; min-width: 0; justify-content: flex-end; gap: 4px !important; }
          .app-tools > div:not(.topbar-search) { flex: 0 0 auto; }
          .topbar-search { flex: 1 1 48px !important; min-width: 48px !important; }
          .topbar-search kbd { display: none; }
          .topbar-search input::placeholder { color: var(--gray-500); }
          .app-account-menu-button { flex: 0 0 auto; padding-right: 4px !important; }
        }
        @media (max-width: 480px) {
          .app-brand > a > span { display: none !important; }
        }
        @media (max-width: 360px) {
          .app-topbar { padding: 0 8px !important; gap: 4px !important; }
          .app-brand { gap: 6px !important; }
          .app-tools { gap: 4px !important; flex: 1 1 0; min-width: 0; }
          .topbar-search { flex: 1 1 48px !important; min-width: 48px !important; }
          .app-tools > div > button[aria-label^="Notifications"] { width: 32px !important; height: 32px !important; }
        }
      `}</style>
    </div>
  )
}
