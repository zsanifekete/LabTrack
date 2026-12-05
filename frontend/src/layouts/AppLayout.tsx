import { NavLink, Outlet, useLocation } from 'react-router-dom'

const navigationItems = [
  { label: 'Dashboard', path: '/' },
  { label: 'Minták', path: '/samples' },
  { label: 'Átadások', path: '/transfers' },
  { label: 'Felhasználók', path: '/users' },
]

function AppLayout() {
  const location = useLocation()

  const currentPage =
    navigationItems.find((item) => item.path === location.pathname)?.label ??
    'Dashboard'

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-mark">L</div>
          <div>
            <h1>LabTrack</h1>
            <span>Laboratóriumi mintakövetés</span>
          </div>
        </div>

        <nav className="sidebar-navigation" aria-label="Fő navigáció">
          <span className="navigation-label">MENÜ</span>

          {navigationItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              className={(state: { isActive: boolean }) =>
                `navigation-link${state.isActive ? ' active' : ''}`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <span>LabTrack</span>
          <span>Fejlesztői verzió</span>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div>
            <span className="topbar-label">LABTRACK / WORKSPACE</span>
            <h2>{currentPage}</h2>
          </div>

          <div className="connection-status">
            <span className="status-indicator" />
            Helyi fejlesztői környezet
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export default AppLayout