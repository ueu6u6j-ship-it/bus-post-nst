import { useState, useEffect } from 'react'
import { Routes, Route, NavLink, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  Users,
  Package,
  FileText,
  Settings as SettingsIcon,
  Sun,
  Moon,
  Lock,
} from 'lucide-react'
import Dashboard from './pages/Dashboard'
import Clients from './pages/Clients'
import Products from './pages/Products'
import Estimates from './pages/Estimates'
import EstimateBuilder from './pages/EstimateBuilder'
import PurchaseOrders from './pages/PurchaseOrders'
import PurchaseOrderBuilder from './pages/PurchaseOrderBuilder'
import SettingsPage from './pages/Settings'
import PrintView from './pages/PrintView'

const PIN = '4466'
const THEME_KEY = 'nst:theme'

export default function App() {
  const location = useLocation()

  const [isLocked, setIsLocked] = useState(true)
  const [password, setPassword] = useState('')
  const [pinError, setPinError] = useState(false)

  const [isLightMode, setIsLightMode] = useState(() => {
    try { return localStorage.getItem(THEME_KEY) === 'light' } catch (_) { return false }
  })

  useEffect(() => {
    document.body.classList.toggle('light-mode', isLightMode)
    try { localStorage.setItem(THEME_KEY, isLightMode ? 'light' : 'dark') } catch (_) { /* storage unavailable */ }
  }, [isLightMode])

  // ───────── Print view: no shell ─────────
  if (location.pathname.startsWith('/print/')) {
    return (
      <Routes>
        <Route path="/print/:id" element={<PrintView type="estimate" />} />
        <Route path="/print/po/:id" element={<PrintView type="po" />} />
      </Routes>
    )
  }

  // ───────── Lock screen ─────────
  if (isLocked) {
    const tryUnlock = () => {
      if (password === PIN) {
        setIsLocked(false)
      } else {
        setPinError(true)
        setTimeout(() => setPinError(false), 500)
        setPassword('')
      }
    }

    return (
      <div className="lock-screen">
        <div className="lock-card">
          <div className="lock-icon">
            <Lock size={34} />
          </div>
          <h2>NST PORTAL</h2>
          <div className="lock-tag">Secure Entry</div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') tryUnlock() }}
              placeholder="••••"
              autoFocus
              autoComplete="off"
              maxLength={8}
              className={`lock-input${pinError ? ' lock-error' : ''}`}
            />
            <button
              className="btn btn-primary btn-lg"
              style={{ width: '100%' }}
              onClick={tryUnlock}
            >
              UNLOCK ACCESS
            </button>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)', marginTop: 4 }}>
              Press <span className="kbd">Enter</span> to submit
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ───────── Main shell ─────────
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <img src="logo_4k.png" alt="NST" />
          <h1>NST</h1>
          <div className="sidebar-tag">Construction Materials</div>
        </div>

        <nav className="sidebar-nav">
          <NavLink to="/" end className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
            <LayoutDashboard /> Dashboard
          </NavLink>
          <NavLink to="/clients" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
            <Users /> Clients
          </NavLink>
          <NavLink to="/products" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
            <Package /> Products
          </NavLink>
          <NavLink to="/estimates" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
            <FileText /> Estimates
          </NavLink>
          <NavLink to="/purchase-orders" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
            <FileText /> Purchase Orders
          </NavLink>
          <NavLink to="/settings" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
            <SettingsIcon /> Settings
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <button
            className="btn btn-ghost"
            style={{ width: '100%', justifyContent: 'flex-start' }}
            onClick={() => setIsLightMode(v => !v)}
            aria-label="Toggle theme"
          >
            {isLightMode ? <Moon size={16} /> : <Sun size={16} />}
            {isLightMode ? 'Dark Mode' : 'Light Mode'}
          </button>
          <button
            className="btn btn-ghost"
            style={{ width: '100%', justifyContent: 'flex-start' }}
            onClick={() => { setIsLocked(true); setPassword('') }}
            aria-label="Lock app"
          >
            <Lock size={16} /> Lock
          </button>
        </div>
      </aside>

      <div className="main-area">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/clients" element={<Clients />} />
          <Route path="/products" element={<Products />} />
          <Route path="/estimates" element={<Estimates />} />
          <Route path="/estimates/new" element={<EstimateBuilder />} />
          <Route path="/estimates/edit/:id" element={<EstimateBuilder />} />
          <Route path="/purchase-orders" element={<PurchaseOrders />} />
          <Route path="/purchase-orders/new" element={<PurchaseOrderBuilder />} />
          <Route path="/purchase-orders/edit/:id" element={<PurchaseOrderBuilder />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Routes>
      </div>
    </div>
  )
}
