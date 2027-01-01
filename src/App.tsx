import { useEffect, useState } from 'react'
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom'

import Navbar from './components/Navbar'
import Sidebar from './components/Sidebar'
import Footer from './components/Footer'

import Home from './pages/Home'
import Monitoring from './pages/Monitoring'
import Assistant from './pages/Assistant'
import CropRecommendation from './pages/CropRecommendation'
import SoilHealth from './pages/SoilHealth'
import Knowledge from './pages/Knowledge'
import Settings from './pages/Settings'

import { SensorProvider } from './lib/sensors'

function AppLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()
  const isAssistantPage = location.pathname === '/assistant'

  useEffect(() => {
    document.body.classList.toggle('mobile-menu-active', mobileOpen)

    return () => {
      document.body.classList.remove('mobile-menu-active')
    }
  }, [mobileOpen])

  useEffect(() => {
    const media = window.matchMedia('(min-width: 851px)')

    const handleResize = () => {
      if (media.matches) {
        setMobileOpen(false)
      }
    }

    media.addEventListener('change', handleResize)
    return () => {
      media.removeEventListener('change', handleResize)
    }
  }, [])

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileOpen(false)
      }
    }

    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [])

  return (
    <div
      className={`app-layout ${
        sidebarCollapsed ? 'sidebar-collapsed' : ''
      } ${isAssistantPage ? 'layout-chat-mode' : ''}`}
    >
      <Sidebar
        collapsed={sidebarCollapsed}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="main-area">
        <Navbar
          collapsed={sidebarCollapsed}
          mobileOpen={mobileOpen}
          onToggleSidebar={() =>
            setSidebarCollapsed((value) => !value)
          }
          onOpenMobile={() => setMobileOpen(true)}
          onCloseMobile={() => setMobileOpen(false)}
        />

        <main
          className={`content-area ${
            isAssistantPage ? 'content-area-chat' : ''
          }`}
        >
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/monitoring" element={<Monitoring />} />
            <Route path="/assistant" element={<Assistant />} />
            <Route path="/crop-advisor" element={<CropRecommendation />} />
            <Route path="/soil-health" element={<SoilHealth />} />
            <Route path="/knowledge" element={<Knowledge />} />
            <Route path="/settings" element={<Settings />} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>

        {!isAssistantPage && <Footer />}
      </div>
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <SensorProvider>
        <AppLayout />
      </SensorProvider>
    </BrowserRouter>
  )
}
