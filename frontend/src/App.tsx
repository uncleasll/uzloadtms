import { Routes, Route, Navigate } from 'react-router-dom'
import AppLayout from '@/components/layout/AppLayout'
import LoadsPage from '@/pages/LoadsPage'
import DriversPage from '@/pages/DriversPage'
import TrucksPage from '@/pages/TrucksPage'
import BrokersPage from '@/pages/BrokersPage'
import PayrollPage from '@/pages/PayrollPage'
import ReportsPage from '@/pages/ReportsPage'
import PlaceholderPage from '@/pages/PlaceholderPage'

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<Navigate to="/loads" replace />} />
        <Route path="/loads" element={<LoadsPage />} />
        <Route path="/drivers" element={<DriversPage />} />
        <Route path="/trucks" element={<TrucksPage />} />
        <Route path="/brokers" element={<BrokersPage />} />
        <Route path="/payroll" element={<PayrollPage />} />
        <Route path="/reports/*" element={<ReportsPage />} />
        <Route path="/dispatch" element={<PlaceholderPage title="Dispatch Board" />} />
        <Route path="/loadboards/*" element={<PlaceholderPage title="Loadboards" />} />
        <Route path="/vendors" element={<PlaceholderPage title="Vendors" />} />
        <Route path="/trailers" element={<PlaceholderPage title="Trailers" />} />
        <Route path="/fuel/*" element={<PlaceholderPage title="Fuel" />} />
        <Route path="/accounting/*" element={<PlaceholderPage title="Accounting" />} />
        <Route path="/tolls/*" element={<PlaceholderPage title="Tolls" />} />
        <Route path="/safety/*" element={<PlaceholderPage title="Safety" />} />
        <Route path="/ifta/*" element={<PlaceholderPage title="IFTA" />} />
        <Route path="/users" element={<PlaceholderPage title="Users" />} />
        <Route path="/data-library/*" element={<PlaceholderPage title="Data Library" />} />
        <Route path="/docs" element={<PlaceholderPage title="Docs Exchange" />} />
        <Route path="*" element={<Navigate to="/loads" replace />} />
      </Route>
    </Routes>
  )
}
