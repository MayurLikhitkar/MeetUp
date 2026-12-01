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

function App() {

  return (
    <AuthProvider>
      <Toaster {...TOASTER_PROPS} />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />

          <Route element={<GuestOnlyRoute />}>
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<Dashboard />} />
          </Route>

          <Route element={<MeetingAccessRoute />}>
            <Route path="/lobby" element={<Lobby />} />
            <Route path="/room" element={<Room />} />
            <Route path="/room/:code" element={<Room />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
