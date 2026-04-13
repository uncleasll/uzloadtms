import { useState, useRef, useEffect } from 'react'
import { Outlet, NavLink, useLocation } from 'react-router-dom'

interface NavItem {
  label: string
  to?: string
  icon: React.ReactNode
  children?: { label: string; to: string }[]
}

const NAV: NavItem[] = [
  { label: 'Loadboards', icon: <GridIcon />, children: [{ label: 'All Loads', to: '/loadboards' }, { label: 'Available', to: '/loadboards/available' }] },
  { label: 'Dispatch board', to: '/dispatch', icon: <DispatchIcon /> },
  { label: 'Loads', to: '/loads', icon: <LoadsIcon /> },
  { label: 'Drivers', to: '/drivers', icon: <DriversIcon /> },
  { label: 'Partners', icon: <PartnersIcon />, children: [{ label: 'Brokers', to: '/brokers' }, { label: 'Vendors', to: '/vendors' }] },
  { label: 'Equipment', icon: <EquipIcon />, children: [{ label: 'Trucks', to: '/trucks' }, { label: 'Trailers', to: '/trailers' }] },
  { label: 'Fuel', icon: <FuelIcon />, children: [{ label: 'Fuel Cards', to: '/fuel/cards' }, { label: 'Transactions', to: '/fuel/transactions' }] },
  { label: 'Driver Payroll', to: '/payroll', icon: <PayrollIcon /> },
  { label: 'Accounting', icon: <AccountingIcon />, children: [{ label: 'Overview', to: '/accounting' }, { label: 'Invoices', to: '/accounting/invoices' }] },
  { label: 'Reports', icon: <ReportsIcon />, children: [
    { label: 'Emails', to: '/reports/emails' },
    { label: 'Total Revenue', to: '/reports/total-revenue' },
    { label: 'Rate per Mile', to: '/reports/rate-per-mile' },
    { label: 'Revenue by Dispatcher', to: '/reports/revenue-by-dispatcher' },
    { label: 'Payment Summary', to: '/reports/payment-summary' },
    { label: 'Expenses', to: '/reports/expenses' },
    { label: 'Gross Profit', to: '/reports/gross-profit' },
    { label: 'Gross Profit per Load', to: '/reports/gross-profit-per-load' },
    { label: 'Profit & Loss', to: '/reports/profit-loss' },
  ]},
  { label: 'Tolls', icon: <TollsIcon />, children: [{ label: 'Transactions', to: '/tolls' }] },
  { label: 'Safety', icon: <SafetyIcon />, children: [{ label: 'Incidents', to: '/safety' }] },
  { label: 'IFTA', icon: <IFTAIcon />, children: [{ label: 'Reports', to: '/ifta' }] },
  { label: 'Users', to: '/users', icon: <UsersIcon /> },
  { label: 'Data Library', icon: <DataLibIcon />, children: [{ label: 'Locations', to: '/data-library' }] },
  { label: 'Docs Exchange', to: '/docs', icon: <DocsIcon /> },
]

export default function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [openMenus, setOpenMenus] = useState<Record<string, boolean>>({ Reports: true })
  const [showUserMenu, setShowUserMenu] = useState(false)
  const userMenuRef = useRef<HTMLDivElement>(null)
  const location = useLocation()

  useEffect(() => {
    function handle(e: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setShowUserMenu(false)
      }
    }
    document.addEventListener('mousedown', handle)
    return () => document.removeEventListener('mousedown', handle)
  }, [])

  const toggleMenu = (label: string) => setOpenMenus(p => ({ ...p, [label]: !p[label] }))

  const isActive = (item: NavItem) => {
    if (item.to) return location.pathname === item.to || location.pathname.startsWith(item.to + '/')
    return item.children?.some(c => location.pathname === c.to || location.pathname.startsWith(c.to + '/'))
  }

  return (
    <div className="flex h-screen bg-gray-100 overflow-hidden">
      {/* Sidebar */}
      <aside
        className="bg-[#1a2332] flex flex-col h-full overflow-hidden flex-shrink-0 transition-all duration-300 ease-in-out"
        style={{ width: sidebarOpen ? '172px' : '0px' }}
      >
        <div className="flex items-center gap-2 px-4 py-3.5 border-b border-white/10 flex-shrink-0">
          <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center flex-shrink-0">
            <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 24 24">
              <path d="M17 8C8 10 5.9 16.17 3.82 21.34L5.71 22l1-2.3A4.49 4.49 0 008 20C19 20 22 3 22 3c-1 2-8 2-13 6 0 0 3-2 8-2 0 0-5 2-5 7 0 0 1.5-2 5-2-5 3-4.5 9-4.5 9"/>
            </svg>
          </div>
          <div className="overflow-hidden">
            <div className="text-white font-bold text-sm leading-tight whitespace-nowrap">uzLoads</div>
            <div className="text-white/40 text-[10px] leading-tight whitespace-nowrap">easy loads</div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto py-2 scrollbar-thin">
          {NAV.map(item => {
            const active = isActive(item)
            const open = openMenus[item.label]
            if (!item.children) {
              return (
                <NavLink key={item.label} to={item.to!} title={item.label}
                  className={({ isActive: ia }) =>
                    `flex items-center gap-2.5 px-4 py-2 text-[13px] font-medium transition-colors whitespace-nowrap overflow-hidden ${ia ? 'bg-brand-600 text-white' : 'text-white/70 hover:bg-white/5 hover:text-white'}`
                  }>
                  <span className="w-4 h-4 flex-shrink-0">{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </NavLink>
              )
            }
            return (
              <div key={item.label}>
                <button onClick={() => toggleMenu(item.label)}
                  className={`w-full flex items-center justify-between px-4 py-2 text-[13px] font-medium transition-colors overflow-hidden ${active ? 'text-white' : 'text-white/70 hover:bg-white/5 hover:text-white'}`}>
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="w-4 h-4 flex-shrink-0">{item.icon}</span>
                    <span className="truncate">{item.label}</span>
                  </span>
                  <svg className={`w-3 h-3 text-white/40 transition-transform flex-shrink-0 ${open ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7"/></svg>
                </button>
                {open && (
                  <div className="bg-black/20">
                    {item.children.map(child => (
                      <NavLink key={child.to} to={child.to}
                        className={({ isActive: ia }) =>
                          `flex items-center pl-10 pr-4 py-1.5 text-[12px] transition-colors whitespace-nowrap overflow-hidden ${ia ? 'text-brand-400 font-semibold' : 'text-white/50 hover:text-white/80'}`
                        }>
                        {child.label}
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </nav>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Topbar */}
        <header className="h-12 bg-[#1a2332] flex items-center justify-between px-4 flex-shrink-0 z-20">
          <button onClick={() => setSidebarOpen(v => !v)}
            className="text-white/70 hover:text-white p-1.5 rounded hover:bg-white/10 transition-colors">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16"/>
            </svg>
          </button>

          {/* User menu */}
          <div className="relative" ref={userMenuRef}>
            <button onClick={() => setShowUserMenu(v => !v)}
              className="flex items-center gap-2.5 hover:opacity-80 transition-opacity">
              <span className="text-white/80 text-sm font-medium">Asilbek Karimov</span>
              <div className="w-8 h-8 rounded-full bg-brand-600 flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
                A
              </div>
            </button>

            {showUserMenu && (
              <div className="absolute right-0 top-full mt-2 w-52 bg-white rounded-lg shadow-2xl border border-gray-200 overflow-hidden z-50">
                <div className="px-4 py-3 border-b border-gray-100 text-center">
                  <span className="text-sm font-bold text-gray-900">Account</span>
                </div>
                {[
                  { label: 'Billing', icon: <BillingIcon /> },
                  { label: 'My Company', icon: <CompanyIcon /> },
                  { label: 'My Profile', icon: <ProfileIcon /> },
                  { label: 'Settings', icon: <SettingsMenuIcon /> },
                  { label: 'Logout', icon: <LogoutIcon /> },
                ].map(item => (
                  <button key={item.label} onClick={() => setShowUserMenu(false)}
                    className="w-full flex items-center gap-3 px-4 py-3 text-sm text-gray-700 hover:bg-gray-50 transition-colors border-b border-gray-50 last:border-0">
                    <span className="w-5 h-5 text-gray-500">{item.icon}</span>
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 overflow-hidden bg-white">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

// Icons
function GridIcon() { return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-full h-full"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg> }
function DispatchIcon() { return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-full h-full"><path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/></svg> }
function LoadsIcon() { return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-full h-full"><path strokeLinecap="round" strokeLinejoin="round" d="M9 17a2 2 0 11-4 0 2 2 0 014 0zm10 0a2 2 0 11-4 0 2 2 0 014 0zM3 5h11l3 5 2 1v4h-2m-6 0H5"/></svg> }
function DriversIcon() { return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-full h-full"><path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/></svg> }
function PartnersIcon() { return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-full h-full"><path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"/></svg> }
function EquipIcon() { return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-full h-full"><circle cx="12" cy="12" r="3"/><path strokeLinecap="round" strokeLinejoin="round" d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/></svg> }
function FuelIcon() { return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-full h-full"><path strokeLinecap="round" strokeLinejoin="round" d="M3 3h12v13a2 2 0 01-2 2H5a2 2 0 01-2-2V3zm9 0v6h5l1 1v4a1 1 0 01-1 1h-1"/></svg> }
function PayrollIcon() { return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-full h-full"><path strokeLinecap="round" strokeLinejoin="round" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"/></svg> }
function AccountingIcon() { return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-full h-full"><path strokeLinecap="round" strokeLinejoin="round" d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z"/></svg> }
function ReportsIcon() { return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-full h-full"><path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg> }
function TollsIcon() { return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-full h-full"><circle cx="12" cy="12" r="9"/><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6M12 9v6"/></svg> }
function SafetyIcon() { return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-full h-full"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/></svg> }
function IFTAIcon() { return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-full h-full"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg> }
function UsersIcon() { return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-full h-full"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"/></svg> }
function DataLibIcon() { return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-full h-full"><ellipse cx="12" cy="5" rx="9" ry="3"/><path strokeLinecap="round" strokeLinejoin="round" d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path strokeLinecap="round" strokeLinejoin="round" d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg> }
function DocsIcon() { return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-full h-full"><path strokeLinecap="round" strokeLinejoin="round" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"/></svg> }
function BillingIcon() { return <svg className="w-full h-full" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg> }
function CompanyIcon() { return <svg className="w-full h-full" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/></svg> }
function ProfileIcon() { return <svg className="w-full h-full" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0M3 15h18"/></svg> }
function SettingsMenuIcon() { return <svg className="w-full h-full" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><circle cx="12" cy="12" r="3"/><path strokeLinecap="round" strokeLinejoin="round" d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/></svg> }
function LogoutIcon() { return <svg className="w-full h-full" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/></svg> }
