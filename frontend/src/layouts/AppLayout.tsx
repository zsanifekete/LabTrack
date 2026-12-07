import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'

import authService from '../services/authService'

const navigationItems = [
  { label: 'Dashboard', path: '/' },
  { label: 'Minták', path: '/samples' },
  { label: 'Átadások', path: '/transfers' },
  { label: 'Felhasználók', path: '/users' },
  { label: 'Bejelentkezés', path: '/login' },
]

function getTopbarButtonStyle(disabled = false): CSSProperties {
  return {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    padding: '8px 14px',
    borderRadius: '8px',
    fontSize: '0.84rem',
    fontWeight: 600,
    lineHeight: 1.25,
    whiteSpace: 'nowrap',
    backgroundColor: '#ffffff',
    color: '#1e293b',
    border: '1px solid #cbd5e1',
    cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.55 : 1,
    transition:
      'background-color 140ms ease, border-color 140ms ease, opacity 140ms ease',
  }
}

function AppLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [hoveredPath, setHoveredPath] = useState<string | null>(null)

  const isAuthenticated = Boolean(
    sessionStorage.getItem('labtrack_access_token'),
  )

  useEffect(() => {
    setIsLoggingOut(false)
  }, [location.pathname])

  const currentPage =
    navigationItems.find((item) => item.path === location.pathname)?.label ??
    'Dashboard'

  // Kijelentkezés.
  const handleLogout = () => {
    setIsLoggingOut(true)
    authService.logout()
    navigate('/login', { replace: true })
  }

  // Bejelentkezés menüpont elrejtése hitelesített állapotban.
  const visibleNavigationItems = navigationItems.filter(
    (item) => item.path !== '/login' || !isAuthenticated,
  )

  return (
    <div className="app-shell">
      <aside
        className="sidebar"
        style={{
          padding: '24px 18px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: '24px',
        }}
      >
        <div>
          <div
            className="sidebar-brand"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              padding: '6px 8px 20px',
              borderBottom: '1px solid rgba(148, 163, 184, 0.18)',
            }}
          >
            <div
              className="brand-mark"
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: '1rem',
                background: '#2563eb',
                color: '#ffffff',
                flexShrink: 0,
              }}
            >
              L
            </div>
            <div>
              <h1 style={{ margin: 0, fontSize: '1.1rem', lineHeight: 1.2 }}>
                LabTrack
              </h1>
              <span
                style={{
                  display: 'block',
                  fontSize: '0.76rem',
                  color: '#94a3b8',
                  marginTop: '2px',
                }}
              >
                Laboratóriumi mintakövetés
              </span>
            </div>
          </div>

          <nav
            className="sidebar-navigation"
            aria-label="Fő navigáció"
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
              marginTop: '18px',
            }}
          >
            <span
              className="navigation-label"
              style={{
                fontSize: '0.7rem',
                fontWeight: 700,
                letterSpacing: '0.07em',
                color: '#94a3b8',
                padding: '0 12px 6px',
              }}
            >
              MENÜ
            </span>

            {visibleNavigationItems.map((item) => {
              const isHovered = hoveredPath === item.path

              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.path === '/'}
                  onMouseEnter={() => setHoveredPath(item.path)}
                  onMouseLeave={() => setHoveredPath(null)}
                  className={({ isActive }) =>
                    `navigation-link${isActive ? ' active' : ''}`
                  }
                  style={({ isActive }) => ({
                    display: 'flex',
                    alignItems: 'center',
                    padding: '10px 14px',
                    borderRadius: '9px',
                    fontSize: '0.9rem',
                    fontWeight: 600,
                    textDecoration: 'none',
                    color: isActive
                      ? '#1d4ed8'
                      : isHovered
                        ? '#ffffff'
                        : '#cbd5e1',
                    backgroundColor: isActive
                      ? '#eff6ff'
                      : isHovered
                        ? 'rgba(255, 255, 255, 0.08)'
                        : 'transparent',
                    border: isActive
                      ? '1px solid #bfdbfe'
                      : '1px solid transparent',
                    transition:
                      'background-color 140ms ease, color 140ms ease, border-color 140ms ease',
                  })}
                >
                  {item.label}
                </NavLink>
              )
            })}
          </nav>
        </div>

        <div
          className="sidebar-footer"
          style={{
            padding: '14px 12px 4px',
            borderTop: '1px solid rgba(148, 163, 184, 0.18)',
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
            fontSize: '0.78rem',
            color: '#94a3b8',
          }}
        >
          <span style={{ fontWeight: 600, color: '#cbd5e1' }}>LabTrack</span>
          <span>Fejlesztői verzió</span>
        </div>
      </aside>

      <div className="main-area">
        <header
          className="topbar"
          style={{
            padding: '16px clamp(20px, 3vw, 32px)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
            backgroundColor: '#ffffff',
            borderBottom: '1px solid #e2e8f0',
          }}
        >
          <div>
            <span
              className="topbar-label"
              style={{
                display: 'block',
                fontSize: '0.72rem',
                fontWeight: 700,
                letterSpacing: '0.06em',
                color: '#64748b',
              }}
            >
              LABTRACK / WORKSPACE
            </span>
            <h2
              style={{
                margin: '4px 0 0',
                fontSize: '1.25rem',
                lineHeight: 1.25,
                color: '#0f172a',
              }}
            >
              {currentPage}
            </h2>
          </div>

          <div
            className="samples-header-actions"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: '10px',
            }}
          >
            <div
              className="connection-status"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '7px 12px',
                borderRadius: '999px',
                fontSize: '0.8rem',
                fontWeight: 500,
                backgroundColor: '#f8fafc',
                border: '1px solid #e2e8f0',
                color: '#334155',
              }}
            >
              <span
                className="status-indicator"
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  backgroundColor: '#16a34a',
                }}
              />
              Helyi fejlesztői környezet
            </div>

            {isAuthenticated ? (
              <>
                <span
                  className="connection-status"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '7px 12px',
                    borderRadius: '999px',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    backgroundColor: '#eff6ff',
                    border: '1px solid #bfdbfe',
                    color: '#1d4ed8',
                  }}
                >
                  Admin bejelentkezve
                </span>

                <button
                  type="button"
                  className="secondary-button"
                  style={getTopbarButtonStyle(isLoggingOut)}
                  disabled={isLoggingOut}
                  onClick={handleLogout}
                >
                  {isLoggingOut ? 'Kilépés...' : 'Kijelentkezés'}
                </button>
              </>
            ) : (
              <span
                className="connection-status"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  padding: '7px 12px',
                  borderRadius: '999px',
                  fontSize: '0.8rem',
                  fontWeight: 500,
                  backgroundColor: '#f1f5f9',
                  border: '1px solid #e2e8f0',
                  color: '#475569',
                }}
              >
                Vendég mód
              </span>
            )}
          </div>
        </header>

        <main
          className="page-content"
          style={{
            padding: '24px clamp(20px, 3vw, 32px) 36px',
          }}
        >
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export default AppLayout

