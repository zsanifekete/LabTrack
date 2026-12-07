
import { Navigate, Route, Routes } from 'react-router-dom'

import AppLayout from './layouts/AppLayout'
import DashboardPage from './pages/DashboardPage'
import SamplesPage from './pages/SamplesPage'
import TransfersPage from './pages/TransfersPage'
import UsersPage from './pages/UsersPage'
import LoginPage from './pages/LoginPage'

import './App.css'

interface ProtectedRouteProps {
  children: React.ReactNode
}

// Admin felület védelme JWT-token alapján.
function AdminProtectedRoute({ children }: ProtectedRouteProps) {
  const token = sessionStorage.getItem('labtrack_access_token')

  if (!token) {
    return <Navigate to="/login" replace />
  }

  return <>{children}</>
}

function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<DashboardPage />} />

        <Route path="/samples" element={<SamplesPage />} />

        <Route path="/transfers" element={<TransfersPage />} />

        <Route
          path="/users"
          element={
            <AdminProtectedRoute>
              <UsersPage />
            </AdminProtectedRoute>
          }
        />

        <Route path="/login" element={<LoginPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
