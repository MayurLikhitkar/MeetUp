import { BrowserRouter, Route, Routes } from 'react-router-dom'
import './App.css'
import AuthProvider from './context/AuthProvider'
import Home from './pages/Home'
import Dashboard from './pages/Dashboard'
import Lobby from './pages/Lobby'
import Room from './pages/Room'
import Login from './pages/Login'
import Signup from './pages/Signup'

function App() {

  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/lobby" element={<Lobby />} />
          <Route path="/room" element={<Room />} />
          <Route path="/room/:code" element={<Room />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
