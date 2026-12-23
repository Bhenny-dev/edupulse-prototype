import { Spinner } from '../components/ui/LoadingFeedback'
import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useAcademicRecords } from '../context/AcademicContext'
import { useWorkspace } from '../context/WorkspaceContext'
import { useTheme } from '../context/ThemeContext'
import { useLanguage } from '../context/LanguageContext'
import { useNotificationPreferences } from '../data/notifications'
import { exportCSV, timestampedFilename } from '../utils/exportUtils'
import { Shield, Palette, Bell, Check, Cpu, Download, ShieldCheck, HelpCircle, Keyboard, Languages } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import AISettings from '../components/ai/AISettings'
import HelpSupport from './HelpSupport'
import KeyboardShortcuts from '../components/ui/KeyboardShortcuts'

/* ───────────────────────── Account (FR-SET-03) ───────────────────────── */

function AccountSettings() {
  const { user, updateProfile } = useAuth()
  const { addToast } = useToast()
  const [name, setName] = useState(user?.name || '')
  const [department, setDepartment] = useState(user?.department || '')
  const [password, setPassword] = useState('')
  const [saving, setSaving] = useState(false)
  const save = async () => {
    if (!name.trim()) { addToast('Enter your name.', 'error'); return }
    if (password && password.length < 12) { addToast('Use at least 12 characters for the new password.', 'error'); return }
    setSaving(true)
    try { await updateProfile({ name: name.trim(), department: department.trim(), password }); setPassword(''); addToast(user?.demo ? 'Preview profile saved on this device.' : 'Profile saved.', 'success') }
    catch (err) { addToast(err.message, 'error') }
    finally { setSaving(false) }
  }
  return (
    <div className="card">
      <div className="card-header"><h3><Shield size={18} /> Account</h3></div>
      <div className="card-body">
        <div className="grid-2">
          <div className="form-group"><label className="form-label" htmlFor="profile-name">Full Name</label><input id="profile-name" className="form-input" value={name} onChange={e => setName(e.target.value)} /></div>
          {user?.baseRole !== 'admin' && <div className="form-group"><label className="form-label" htmlFor="profile-email">Email</label><input id="profile-email" className="form-input" value={user?.email || ''} readOnly /></div>}
          <div className="form-group"><label className="form-label" htmlFor="profile-department">Department</label><input id="profile-department" className="form-input" value={department} onChange={e => setDepartment(e.target.value)} /></div>
          {user?.baseRole==='student' && user?.studentNumber && <>
            <div className="form-group"><label className="form-label" htmlFor="profile-student-number">Student number</label><input id="profile-student-number" className="form-input" value={user.studentNumber} readOnly /></div>
            <div className="form-group"><label className="form-label" htmlFor="profile-year">Year level</label><input id="profile-year" className="form-input" value={user.yearLevel || ''} readOnly /></div>
            <div className="form-group"><label className="form-label" htmlFor="profile-program">Program</label><textarea id="profile-program" className="form-input" rows={2} value={user.program || ''} readOnly /></div>
          </>}
          <div className="form-group"><label className="form-label">Role</label><input className="form-input" value={user?.baseRole === 'admin' ? 'Admin' : user?.title || ''} disabled /></div>
          <div className="form-group"><label className="form-label" htmlFor="profile-password">New Password</label><input id="profile-password" className="form-input" type="password" autoComplete="new-password" disabled={!user?.authenticated || user?.provider === 'google'} value={password} onChange={e => setPassword(e.target.value)} placeholder={user?.provider === 'google' ? 'Your Google account manages sign-in' : user?.demo ? 'Unavailable in preview mode' : 'Leave blank to keep current password'} /></div>
        </div>
        {user?.canSwitchRoles && <p className="text-sm text-muted">Current view: {user.title}. Your admin account stays active when you switch views.</p>}
        <button className="btn btn-primary" disabled={saving} onClick={save}>{saving ? <Spinner size={14} /> : <Check size={14} />} {saving ? 'Saving…' : 'Save Changes'}</button>
      </div>
    </div>
  )
}

/* ───────────────────────── Appearance (FR-SET-03, NFR-ACC-05) ───────────────────────── */

function AppearanceSettings() {
  const { dark: darkMode, toggleDark, fontScale, setFontScale } = useTheme()
  const { language, switchLanguage } = useLanguage()
  const { addToast } = useToast()

  return (
    <div className="card">
      <div className="card-header"><h3><Palette size={18} /> Appearance</h3></div>
      <div className="card-body">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--sky-100)' }}>
            <div>
              <div style={{ fontWeight: 600 }}>Dark Mode</div>
              <div className="text-sm text-muted">Use a dark theme across EduPulse.</div>
            </div>
            <button role="switch" aria-checked={darkMode} aria-label="Dark mode" className={`toggle ${darkMode ? 'active' : ''}`} onClick={() => { toggleDark(); addToast('Theme updated', 'success') }}><span className="toggle-knob" /></button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', padding: '14px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--sky-100)' }}>
            <div>
              <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px' }}><Languages size={16} /> Language</div>
              <div className="text-sm text-muted">Choose the language used by translated interface labels.</div>
            </div>
            <select aria-label="Language" className="form-input" value={language} onChange={event => { switchLanguage(event.target.value); addToast('Language updated', 'success') }} style={{ width: '160px', maxWidth: '45%' }}>
              <option value="en">English</option>
              <option value="fil">Filipino</option>
            </select>
          </div>
          <div style={{ padding: '14px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--sky-100)' }}>
            <div style={{ fontWeight: 600, marginBottom: '4px' }}>Font Size</div>
            <div className="text-sm text-muted mb-8">Adjustable text scale — layout won't break at any size</div>
            <div style={{ display: 'flex', gap: '8px' }}>
              {['small', 'medium', 'large'].map(size => (
                <button key={size} className={`btn ${fontScale === size ? 'btn-primary' : 'btn-secondary'} btn-sm`} onClick={() => { setFontScale(size); addToast('Font size updated', 'success') }}>
                  {size.charAt(0).toUpperCase() + size.slice(1)}{size === 'medium' ? ' (Default)' : ''}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ───────────────────────── Notifications (FR-SET-04) ───────────────────────── */

function NotificationSettings() {
  const { addToast } = useToast()
  const { user } = useAuth()
  const { preferences: prefs, setPreference } = useNotificationPreferences(user)
  const toggle = key => {
    if (setPreference(key, !prefs[key])) addToast('Preference saved for this account on this device.', 'success')
    else addToast('Preference could not be saved on this device.', 'error')
  }

  return (
    <div className="card">
      <div className="card-header"><h3><Bell size={18} /> Notifications</h3></div><p className="ai-notice">In-app notices are active. Category switches update both the top-bar feed and Notifications page. Email delivery and scheduled digests are not connected.</p>
      <div className="card-body">
        {[
          { key: 'emailNotif', label: 'Email Notifications', desc: 'Unavailable until email delivery is connected', unavailable: true },
          { key: 'weeklyDigest', label: 'Weekly Digest', desc: 'Unavailable until scheduled digests are connected', unavailable: true },
          { key: 'syllabusAlerts', label: 'Syllabus Alerts', desc: 'Syllabus status and courseware delivery gaps' },
          { key: 'coursewareAlerts', label: 'Courseware Alerts', desc: 'Courseware drafts and delivery notices' },
          { key: 'performanceAlerts', label: 'Performance Alerts', desc: 'Unopened materials and assessment reminders' },
        ].map(item => (
          <div key={item.key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--sky-100)', marginBottom: '8px' }}>
            <div>
              <div style={{ fontWeight: 600 }}>{item.label}</div>
              <div className="text-sm text-muted">{item.desc}</div>
            </div>
            <button role="switch" aria-label={item.label} aria-checked={!item.unavailable && Boolean(prefs[item.key])} aria-disabled={item.unavailable || undefined} title={item.unavailable ? item.desc : undefined} disabled={item.unavailable} className={`toggle ${!item.unavailable && prefs[item.key] ? 'active' : ''}`} onClick={() => toggle(item.key)}><span className="toggle-knob" /></button>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ───────────────────────── AI Provider — admin/instructor only (FR-SET-01/02/08) ───────────────────────── */

// Provider catalogue with model tiers (free vs. paid subscriptions)
function DataPrivacySettings() {
  const { exportBackup, error, conflict, backedUp, loading, saving, dirty, refreshAvailable, refresh, retry, reload } = useWorkspace()
  const records=useAcademicRecords()
  const { user } = useAuth()
  const { addToast } = useToast()
  const handleExport = () => {
    exportCSV([{ Name: user?.name, Email: user?.email, Role: user?.role, Department: user?.department }], timestampedFilename('my_edupulse_data', 'csv'))
    addToast('Your data export has started downloading', 'success')
  }

  return (
    <div className="card">
      <div className="card-header"><h3><ShieldCheck size={18} /> Data &amp; Privacy</h3></div>
      <div className="card-body">
        <button className="btn btn-secondary mb-16" onClick={exportBackup}><Download size={14} /> Export workspace backup</button>

        <div className="mb-16"><button className="btn btn-secondary" disabled={loading || records.loading || saving || dirty || conflict} onClick={async()=>{await refresh();await records.load(true)}}>{loading && <Spinner />} Refresh workspace and records</button>{(refreshAvailable || records.refreshAvailable) && <p role="status" className="text-sm text-muted">Updates available from another tab. Refresh when ready.</p>}{records.error && <p role="alert">{records.error}</p>}</div>

        {(error || conflict) && <section aria-label="Workspace save recovery" className="mb-16" style={{ padding: 16, border: '1px solid var(--gray-200)', borderRadius: 'var(--radius-md)' }}>
          <h4>Workspace save</h4>
          <p role="alert" className="text-sm" style={{ margin: '8px 0 12px' }}>{error || 'A newer saved workspace exists. Export your pending edits before loading the latest copy.'}</p>
          {conflict ? <>
            <p className="text-sm text-muted" style={{ marginBottom: 12 }}>Export a workspace backup above before loading the latest copy.</p>
            <button className="btn btn-secondary btn-sm" disabled={!backedUp || loading || saving} onClick={reload}>{loading && <Spinner />} Load latest after export</button>
          </> : <button className="btn btn-secondary btn-sm" disabled={loading || saving} onClick={retry}>{saving && <Spinner />} Retry save</button>}
        </section>}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--sky-100)' }}>
            <div>
              <div style={{ fontWeight: 600 }}>Export My Data</div>
              <div className="text-sm text-muted">Download a copy of your account and activity data</div>
            </div>
            <button className="btn btn-secondary btn-sm" onClick={handleExport}><Download size={14} /> Export</button>
          </div>
          <p className="text-sm text-muted">Account deletion requires your institution's administrator. This prototype does not submit deletion requests. The export above contains your profile fields only.</p>
        </div>
      </div>
    </div>
  )
}

/* ───────────────────────── Page shell ───────────────────────── */

export default function Settings() {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const setActiveTab = tab => setSearchParams({ tab })
  const showAIProvider = Boolean(user)

  const tabs = [
    { id: 'account', label: 'Account', icon: Shield },
    { id: 'appearance', label: 'Appearance', icon: Palette },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    ...(showAIProvider ? [{ id: 'ai-provider', label: 'AI & Knowledge', icon: Cpu }] : []),
    { id: 'privacy', label: 'Data & Privacy', icon: ShieldCheck },
    { id: 'help', label: 'Help & Support', icon: HelpCircle },
    { id: 'keyboard-shortcuts', label: 'Keyboard Shortcuts', icon: Keyboard },
  ]
  // An unknown or unavailable tab in the address (an old or mistyped link) opens Account.
  const requested = searchParams.get('tab')
  const activeTab = tabs.some(t => t.id === requested) ? requested : 'account'

  return (
    <div className="container">
      <div className="page-header"><h1>Settings</h1></div>

      <nav aria-label="Settings sections" className="tabs mb-24" style={{ overflowX: 'auto', flexWrap: 'nowrap' }}>
        {tabs.map(t => (
          <button key={t.id} aria-pressed={activeTab === t.id} className={`tab ${activeTab === t.id ? 'active' : ''}`} onClick={() => setActiveTab(t.id)} style={{ whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <t.icon size={14} /> {t.label}
          </button>
        ))}
      </nav>

      {activeTab === 'account' && <AccountSettings />}
      {activeTab === 'appearance' && <AppearanceSettings />}
      {activeTab === 'notifications' && <NotificationSettings />}
      {activeTab === 'ai-provider' && showAIProvider && <AISettings />}
      {activeTab === 'privacy' && <DataPrivacySettings />}
      {activeTab === 'help' && <HelpSupport embedded />}
      {activeTab === 'keyboard-shortcuts' && <KeyboardShortcuts />}
    </div>
  )
}
