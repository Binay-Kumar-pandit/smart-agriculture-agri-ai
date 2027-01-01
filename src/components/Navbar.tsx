import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  Bell,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useSensors } from '../lib/sensorContext'

interface NavbarProps {
  collapsed: boolean
  mobileOpen: boolean
  onToggleSidebar: () => void
  onOpenMobile: () => void
  onCloseMobile: () => void
}

const pageTitles: Record<string, string> = {
  '/': 'Overview',
  '/monitoring': 'Live Monitoring',
  '/assistant': 'AI Assistant',
  '/crop-advisor': 'Crop Advisor',
  '/soil-health': 'Soil Health',
  '/knowledge': 'Knowledge Hub',
  '/settings': 'Settings',
}

const quickRoutes = [
  { label: 'Overview Dashboard', path: '/', keywords: 'home dashboard sensors' },
  { label: 'Live Monitoring', path: '/monitoring', keywords: 'charts temperature humidity moisture log' },
  { label: 'AI Assistant', path: '/assistant', keywords: 'chat openai groq bot questions' },
  { label: 'Crop Advisor', path: '/crop-advisor', keywords: 'crops season rice wheat recommendation' },
  { label: 'Soil Health', path: '/soil-health', keywords: 'ph npk organic matter soil moisture' },
  { label: 'Knowledge Hub', path: '/knowledge', keywords: 'guides irrigation fertilizer disease' },
  { label: 'Platform Settings', path: '/settings', keywords: 'esp32 supabase diagnostics api key' },
]

function ThreeVerticalLinesIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <line x1="5" y1="6" x2="19" y2="6" />
      <line x1="5" y1="12" x2="19" y2="12" />
      <line x1="5" y1="18" x2="19" y2="18" />
    </svg>
  )
}

export default function Navbar({
  collapsed,
  mobileOpen,
  onToggleSidebar,
  onOpenMobile,
  onCloseMobile,
}: NavbarProps) {
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [isMobile, setIsMobile] = useState(false)

  const location = useLocation()
  const navigate = useNavigate()
  const { connected, esp32Online, loading, error, alerts } = useSensors()

  const pageTitle = pageTitles[location.pathname] ?? 'Agri AI'
  const hasWarning = alerts.some((item) => item.severity === 'warning')
  const isSidebarOpen = isMobile ? mobileOpen : !collapsed

  useEffect(() => {
    const media = window.matchMedia('(max-width: 850px)')
    const updateScreen = () => setIsMobile(media.matches)

    updateScreen()
    media.addEventListener('change', updateScreen)
    return () => media.removeEventListener('change', updateScreen)
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearchOpen((prev) => !prev)
      } else if (event.key === 'Escape') {
        setSearchOpen(false)
        setNotificationsOpen(false)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const filteredRoutes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return quickRoutes
    return quickRoutes.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q)
    )
  }, [searchQuery])

  const handleSidebarToggle = () => {
    if (isMobile) {
      if (mobileOpen) {
        onCloseMobile()
      } else {
        onOpenMobile()
      }
    } else {
      onToggleSidebar()
    }
  }

  const statusText = loading
    ? 'CONNECTING...'
    : error
      ? 'CHECK CONNECTION'
      : connected
        ? 'DATABASE CONNECTED'
        : 'NOT CONFIGURED'

  return (
    <>
      <header className="topbar">
        <div className="topbar-heading">
          <button
            className="icon-button navigation-toggle unified-sidebar-toggle"
            onClick={handleSidebarToggle}
            aria-label={isSidebarOpen ? 'Close sidebar' : 'Open sidebar'}
            title={isSidebarOpen ? 'Close sidebar' : 'Open sidebar'}
            aria-expanded={isSidebarOpen}
            type="button"
          >
            {isSidebarOpen ? <X size={19} /> : <ThreeVerticalLinesIcon />}
          </button>

          <div className="topbar-title-group">
            <span className="topbar-overline">YOUR FARM, IN FOCUS</span>
            <h1>{pageTitle}</h1>
          </div>
        </div>

        <div className="topbar-right">
          <div
            className={`system-status ${!esp32Online ? 'connection-error' : ''}`}
            title={
              esp32Online
                ? 'ESP32 uploaded within the last 2.5 minutes'
                : 'ESP32 has not uploaded in the last 2.5 minutes'
            }
          >
            <span
              className={`status-pulse ${!esp32Online ? 'status-error' : ''}`}
            />
            <span>{esp32Online ? 'ESP32 ONLINE' : 'ESP32 OFFLINE'}</span>
          </div>

          <div
            className={`system-status ${error ? 'connection-error' : ''}`}
            title={
              error ||
              (connected
                ? 'Supabase sensor_readings connected'
                : 'Database connection pending')
            }
          >
            <span
              className={`status-pulse ${
                error || (!loading && !connected) ? 'status-error' : ''
              }`}
            />
            <span>{statusText}</span>
          </div>

          <button
            className="icon-button search-button"
            aria-label="Quick search (Ctrl+K)"
            type="button"
            title="Quick search (Ctrl+K)"
            onClick={() => setSearchOpen(true)}
          >
            <Search size={19} />
          </button>

          <div className="notification-wrap">
            <button
              className="icon-button notification-button"
              onClick={() => setNotificationsOpen((open) => !open)}
              aria-label="Notifications"
              aria-expanded={notificationsOpen}
              type="button"
            >
              {notificationsOpen ? <X size={19} /> : <Bell size={19} />}
              {hasWarning && <span className="notification-dot" />}
            </button>

            {notificationsOpen && (
              <>
                <button
                  type="button"
                  className="notification-dismiss"
                  aria-label="Close notifications"
                  onClick={() => setNotificationsOpen(false)}
                />

                <div className="notification-popover">
                  <div className="notification-heading">
                    <strong>Farm Alerts</strong>
                    <span>Live sensor checks</span>
                  </div>

                  <div className="notification-content">
                    {alerts.map((alert) => (
                      <div className="notification-item" key={alert.id}>
                        <span
                          className={`notification-icon ${
                            alert.severity === 'warning' ? 'warning' : ''
                          }`}
                        >
                          {alert.severity === 'warning' ? (
                            <AlertTriangle size={13} />
                          ) : (
                            <Sparkles size={13} />
                          )}
                        </span>
                        <div>
                          <strong>{alert.title}</strong>
                          <p>{alert.detail}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            className="top-profile"
            onClick={() => navigate('/settings')}
            title="Open platform settings"
          >
            <span className="profile-avatar small-avatar">F</span>
            <span>My Farm</span>
          </button>
        </div>
      </header>

      {searchOpen && (
        <div
          className="quick-search-backdrop"
          onClick={() => setSearchOpen(false)}
        >
          <div
            className="quick-search-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="quick-search-input-wrap">
              <Search size={18} />
              <input
                autoFocus
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Jump to page (monitoring, assistant, soil, crops, knowledge)..."
                aria-label="Quick navigation search"
              />
              <button
                type="button"
                className="quick-search-close"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
              >
                <X size={16} />
              </button>
            </div>

            <div className="quick-search-list">
              {filteredRoutes.map((item) => (
                <button
                  key={item.path}
                  type="button"
                  className="quick-search-item"
                  onClick={() => {
                    navigate(item.path)
                    setSearchOpen(false)
                    setSearchQuery('')
                  }}
                >
                  <strong>{item.label}</strong>
                  <span>{item.path}</span>
                </button>
              ))}
              {filteredRoutes.length === 0 && (
                <div className="quick-search-empty">
                  No matching pages found.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
