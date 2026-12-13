import { Route, Routes } from 'react-router'
import AuthPage from './auth/AuthPage'
import { SessionProvider } from './auth/session'
import EventDiscoveryPage from './events/EventDiscoveryPage'
import NotFoundPage from './NotFoundPage'
import MyBookingsPage from './bookings/MyBookingsPage'
import AdminEventsPage from './events/AdminEventsPage'

function App() {
  return (
    <SessionProvider>
      <Routes>
        <Route path="/" element={<EventDiscoveryPage />} />
        <Route path="/events" element={<EventDiscoveryPage />} />
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/register" element={<AuthPage mode="register" />} />
        <Route path="/my-bookings" element={<MyBookingsPage />} />
        <Route path="/admin/events" element={<AdminEventsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </SessionProvider>
  )
}

export default App
