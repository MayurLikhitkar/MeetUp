import { BrowserRouter, Route, Routes } from 'react-router-dom'
import './App.css'
import AuthProvider from './context/AuthProvider'
import { GuestOnlyRoute, MeetingAccessRoute, ProtectedRoute } from './components/common/RouteGuards'
import Home from './pages/Home'
import Dashboard from './pages/Dashboard'
import Lobby from './pages/Lobby'
import Room from './pages/Room'
import Login from './pages/Login'
import Signup from './pages/Signup'
import { Toaster } from 'react-hot-toast'
import { TOASTER_PROPS } from './config/toastConfig'
import ErrorBoundary from './components/common/ErrorBoundary'

function App() {

  return (
    <AuthProvider>
      <Toaster {...TOASTER_PROPS} />
      <div aria-live="polite" aria-atomic="true" className="sr-only" id="toast-announcer" />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<ErrorBoundary><Home /></ErrorBoundary>} />

          <Route element={<GuestOnlyRoute />}>
            <Route path="/login" element={<ErrorBoundary><Login /></ErrorBoundary>} />
            <Route path="/signup" element={<ErrorBoundary><Signup /></ErrorBoundary>} />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<ErrorBoundary><Dashboard /></ErrorBoundary>} />
          </Route>

          <Route element={<MeetingAccessRoute />}>
            <Route path="/lobby" element={<ErrorBoundary><Lobby /></ErrorBoundary>} />
            <Route path="/lobby/:code" element={<ErrorBoundary><Lobby /></ErrorBoundary>} />
            <Route path="/room" element={<ErrorBoundary><Room /></ErrorBoundary>} />
            <Route path="/room/:code" element={<ErrorBoundary><Room /></ErrorBoundary>} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
