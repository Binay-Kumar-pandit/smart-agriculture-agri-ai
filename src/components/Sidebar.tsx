import {
  Activity,
  BookOpen,
  Bot,
  FlaskConical,
  LayoutDashboard,
  Settings,
  Sprout,
  Wheat,
} from 'lucide-react'
import { NavLink } from 'react-router-dom'

interface SidebarProps {
  collapsed: boolean
  mobileOpen: boolean
  onCloseMobile: () => void
}

const navigation = [
  { name: 'Overview', path: '/', icon: LayoutDashboard },
  { name: 'Live Monitoring', path: '/monitoring', icon: Activity },
  { name: 'AI Assistant', path: '/assistant', icon: Bot, tag: 'AI' },
  { name: 'Crop Advisor', path: '/crop-advisor', icon: Wheat },
  { name: 'Soil Health', path: '/soil-health', icon: FlaskConical },
  { name: 'Knowledge Hub', path: '/knowledge', icon: BookOpen },
]

export default function Sidebar({
  collapsed,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  return (
    <>
      {mobileOpen && (
        <button
          className="mobile-overlay"
          onClick={onCloseMobile}
          aria-label="Close navigation overlay"
          type="button"
        />
      )}

      <aside
        className={`sidebar ${collapsed ? 'sidebar-collapsed' : ''} ${
          mobileOpen ? 'sidebar-open' : ''
        }`}
      >
        <div className="brand">
          <div className="brand-icon">
            <Sprout size={25} />
          </div>

          <div className="brand-name">
            <strong>
              agri<span>ai</span>
            </strong>
            <small>SMART AGRICULTURE</small>
          </div>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <nav className="navigation">
          {navigation.map(({ name, path, icon: Icon, tag }) => (
            <NavLink
              key={path}
              to={path}
              end={path === '/'}
              onClick={onCloseMobile}
              title={collapsed ? name : undefined}
              className={({ isActive }) =>
                `nav-item ${isActive ? 'nav-active' : ''}`
              }
            >
              <Icon size={19} strokeWidth={1.8} />

              <span className="nav-label">{name}</span>

              {tag && <span className="nav-tag">{tag}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-spacer" />

        <div className="sidebar-promo">
          <div className="promo-icon">
            <Sprout size={20} />
          </div>

          <span className="promo-label">GROW WITH INTELLIGENCE</span>

          <h3>
            Small insights.
            <br />
            Big harvests.
          </h3>

          <p>Make every farming decision count.</p>

          <div className="promo-decoration">✳</div>
        </div>

        <NavLink
          to="/settings"
          onClick={onCloseMobile}
          title={collapsed ? 'Settings' : undefined}
          className={({ isActive }) =>
            `settings-link ${isActive ? 'nav-active' : ''}`
          }
        >
          <Settings size={18} />
          <span>Settings</span>
        </NavLink>

        <div className="profile">
          <div className="profile-avatar">F</div>

          <div className="profile-info">
            <strong>My Farm</strong>
            <span>Personal workspace</span>
          </div>
        </div>
      </aside>
    </>
  )
}
