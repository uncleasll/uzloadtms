import { useState, useEffect, useRef } from 'react'
import { driversApi, trucksApi, trailersApi } from '@/api/entities'
import type { Driver, Truck, Trailer } from '@/types'
import toast from 'react-hot-toast'

const STATES = ['AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY']

interface DocSection {
  key: string
  label: string
  status: 'ok' | 'warn' | 'empty'
  subtitle?: string
}

const DOC_SECTIONS: DocSection[] = [
  { key: 'application', label: 'Application', status: 'warn' },
  { key: 'cdl', label: 'CDL', status: 'warn' },
  { key: 'medical_card', label: 'Medical card', status: 'warn' },
  { key: 'drug_test', label: 'Drug Test', status: 'warn' },
  { key: 'mvr', label: 'MVR', status: 'warn' },
  { key: 'ssn_card', label: 'SSN card', status: 'warn' },
  { key: 'employment_verification', label: 'Employment verification', status: 'warn' },
  { key: 'other', label: 'Other', status: 'ok' },
]

type PayTab = 'pay_rates' | 'scheduled' | 'additional_payee' | 'notes' | 'driver_app'
type PayType = 'per_mile' | 'freight_percentage' | 'flatpay' | 'hourly'

interface DriverForm {
  first_name: string; last_name: string; date_of_birth: string; phone: string; email: string
  address: string; address2: string; city: string; state: string; zip: string
  status: string; application_date: string; hire_date: string
  truck_id: string; trailer_id: string; fuel_card: string; ifta_handled: boolean
  driver_type: 'company' | 'owner_operator'; pay_type: PayType
  per_mile: string; per_empty_mile: string; per_extra_stop: string
  freight_percentage: string; flatpay: string; hourly: string; notes: string
}

function defaultForm(driver?: Driver): DriverForm {
  if (driver) {
    const parts = driver.name.split(' ')
    return {
      first_name: parts[0] || '', last_name: parts.slice(1).join(' ') || '',
      date_of_birth: '', phone: driver.phone || '', email: driver.email || '',
      address: '', address2: '', city: '', state: '', zip: '',
      status: 'Active', application_date: '', hire_date: '',
      truck_id: '', trailer_id: '', fuel_card: '', ifta_handled: true,
      driver_type: driver.driver_type === 'OO' ? 'owner_operator' : 'company',
      pay_type: 'per_mile',
      per_mile: String(driver.pay_rate_loaded), per_empty_mile: String(driver.pay_rate_empty),
      per_extra_stop: '', freight_percentage: '', flatpay: '', hourly: '', notes: '',
    }
  }
  return {
    first_name: '', last_name: '', date_of_birth: '', phone: '', email: '',
    address: '', address2: '', city: '', state: '', zip: '',
    status: 'Applicant', application_date: new Date().toISOString().slice(0,10), hire_date: '',
    truck_id: '', trailer_id: '', fuel_card: '', ifta_handled: true,
    driver_type: 'company', pay_type: 'per_mile',
    per_mile: '0.65', per_empty_mile: '0.30', per_extra_stop: '',
    freight_percentage: '', flatpay: '', hourly: '', notes: '',
  }
}

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100]

export default function DriversPage() {
  const [drivers, setDrivers] = useState<Driver[]>([])
  const [trucks, setTrucks] = useState<Truck[]>([])
  const [trailers, setTrailers] = useState<Trailer[]>([])
  const [loading, setLoading] = useState(true)
  const [modalDriver, setModalDriver] = useState<Driver | null | 'new'>(null)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(50)
  const [showInactive, setShowInactive] = useState(false)
  const [search, setSearch] = useState('')
  const [openDropdown, setOpenDropdown] = useState<number | null>(null)

  const load = async () => {
    try {
      const [d, t, tr] = await Promise.all([driversApi.list(), trucksApi.list(), trailersApi.list()])
      setDrivers(d); setTrucks(t); setTrailers(tr)
    } catch (e: unknown) { toast.error((e as Error).message) }
    finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])

  useEffect(() => {
    const handler = () => setOpenDropdown(null)
    document.addEventListener('click', handler)
    return () => document.removeEventListener('click', handler)
  }, [])

  const handleSaved = () => { setModalDriver(null); load() }

  const filtered = drivers.filter(d => {
    if (!showInactive && !d.is_active) return false
    if (search && !d.name.toLowerCase().includes(search.toLowerCase())) return false
    return true
  })
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize)
  const startEntry = filtered.length === 0 ? 0 : (page - 1) * pageSize + 1
  const endEntry = Math.min(page * pageSize, filtered.length)

  return (
    <div className="flex flex-col h-full overflow-hidden bg-white text-[12px]">

      {/* ── Top bar ── */}
      <div className="flex items-center justify-between px-4 py-2 bg-white border-b border-gray-200 flex-shrink-0">
        <div className="flex items-center gap-3">
          <h1 className="text-[15px] font-bold text-gray-900">Drivers</h1>
          <div className="flex items-center gap-1 text-[12px]">
            <button className="text-green-600 hover:underline font-medium">Pdf</button>
            <span className="text-gray-300 mx-0.5">|</span>
            <button className="text-green-600 hover:underline font-medium">Excel</button>
            <span className="text-gray-300 mx-0.5">|</span>
            <button className="text-green-600 hover:underline font-medium">Email</button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Search */}
          <div className="relative">
            <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><circle cx="11" cy="11" r="8"/><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35"/></svg>
            <input
              type="text"
              placeholder="Search"
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(1) }}
              className="pl-8 pr-8 py-1.5 text-[12px] border border-gray-300 rounded focus:outline-none focus:border-green-400 w-52"
            />
            <button className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M3 4h18M7 10h10M11 16h2"/></svg>
            </button>
          </div>
          {/* New Driver */}
          <button
            onClick={() => setModalDriver('new')}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white text-[12px] font-semibold rounded transition-colors"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4"/></svg>
            New
          </button>
        </div>
      </div>

      {/* ── Table ── */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden">
        <table className="w-full border-collapse" style={{ fontSize: 12 }}>
          <thead className="sticky top-0 z-10 bg-white border-b border-gray-200">
            <tr>
              <th className="w-8 px-3 py-2.5"><input type="checkbox" className="w-3.5 h-3.5 rounded" /></th>
              {[
                'NAME', 'TYPE', 'STATUS', 'HIRE DATE', 'TERM DATE',
                'PHONE', 'EMAIL', 'TRUCK', 'TRAILER', 'PAYABLE TO',
                'WARNINGS', 'DRIVER APP', 'ACTIONS',
              ].map(h => (
                <th key={h} className="px-2 py-2.5 text-left font-semibold text-gray-500 whitespace-nowrap" style={{ fontSize: 11 }}>
                  {h}
                  {h !== 'ACTIONS' && <span className="ml-0.5 opacity-40">⇅</span>}
                  {h === 'ACTIONS' && (
                    <svg className="inline ml-1 w-3 h-3 opacity-40" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><circle cx="12" cy="12" r="3"/></svg>
                  )}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr><td colSpan={14} className="py-16 text-center text-gray-400">Loading...</td></tr>
            ) : paged.length === 0 ? (
              <tr><td colSpan={14} className="py-16 text-center text-gray-400">No drivers yet. Click "+ New" to add one.</td></tr>
            ) : paged.map(d => (
              <tr key={d.id} className="hover:bg-gray-50 cursor-pointer transition-colors" onClick={() => setModalDriver(d)}>
                <td className="px-3 py-2" onClick={e => e.stopPropagation()}>
                  <input type="checkbox" className="w-3.5 h-3.5 rounded" />
                </td>
                {/* NAME */}
                <td className="px-2 py-2">
                  <div className="flex items-center gap-1.5">
                    <svg className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>
                    <button
                      className="text-blue-600 hover:underline font-medium text-left"
                      onClick={e => { e.stopPropagation(); setModalDriver(d) }}
                    >
                      {d.name} [{d.driver_type}]
                    </button>
                  </div>
                </td>
                {/* TYPE */}
                <td className="px-2 py-2 text-gray-700">{d.driver_type}</td>
                {/* STATUS */}
                <td className="px-2 py-2">
                  <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${d.is_active ? 'bg-green-500 text-white' : 'bg-gray-200 text-gray-600'}`}>
                    {d.is_active ? 'Hired' : 'Inactive'}
                  </span>
                </td>
                {/* HIRE DATE */}
                <td className="px-2 py-2 text-gray-600">{(d as any).hire_date ? new Date((d as any).hire_date).toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: '2-digit' }) : '—'}</td>
                {/* TERM DATE */}
                <td className="px-2 py-2 text-gray-400">—</td>
                {/* PHONE */}
                <td className="px-2 py-2 text-gray-600">{d.phone || '—'}</td>
                {/* EMAIL */}
                <td className="px-2 py-2 text-gray-600 max-w-[180px] truncate">{d.email || '—'}</td>
                {/* TRUCK */}
                <td className="px-2 py-2 text-gray-600">{(d as any).truck?.unit_number || '—'}</td>
                {/* TRAILER */}
                <td className="px-2 py-2 text-gray-600">{(d as any).trailer?.unit_number || '—'}</td>
                {/* PAYABLE TO */}
                <td className="px-2 py-2 text-gray-600 truncate">{d.name}</td>
                {/* WARNINGS */}
                <td className="px-2 py-2 text-gray-400">—</td>
                {/* DRIVER APP */}
                <td className="px-2 py-2 text-gray-400">—</td>
                {/* ACTIONS */}
                <td className="px-2 py-2" onClick={e => e.stopPropagation()}>
                  <div className="flex items-center gap-1 relative">
                    {/* Edit button (green) */}
                    <button
                      onClick={e => { e.stopPropagation(); setModalDriver(d) }}
                      className="w-7 h-7 flex items-center justify-center rounded bg-green-500 hover:bg-green-600 text-white transition-colors"
                      title="Edit Driver"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>
                    </button>
                    {/* Dropdown chevron button */}
                    <button
                      onClick={e => { e.stopPropagation(); setOpenDropdown(openDropdown === d.id ? null : d.id) }}
                      className="w-7 h-7 flex items-center justify-center rounded border border-gray-200 bg-white text-gray-500 hover:bg-gray-50 transition-colors"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7"/></svg>
                    </button>
                    {/* Dropdown menu */}
                    {openDropdown === d.id && (
                      <div className="absolute right-0 top-8 z-50 w-44 bg-white border border-gray-200 rounded shadow-lg py-1">
                        <button
                          onClick={e => { e.stopPropagation(); setOpenDropdown(null); setModalDriver(d) }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 text-[12px] text-gray-700 hover:bg-gray-50 transition-colors"
                        >
                          <svg className="w-3.5 h-3.5 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>
                          Edit Driver
                        </button>
                        <button
                          onClick={e => { e.stopPropagation(); setOpenDropdown(null); toast.success('Invite sent!') }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 text-[12px] text-gray-700 hover:bg-gray-50 transition-colors"
                        >
                          <svg className="w-3.5 h-3.5 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"/></svg>
                          Send Invite
                        </button>
                        <button
                          onClick={e => { e.stopPropagation(); setOpenDropdown(null); toast.error('Delete Driver?') }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 text-[12px] text-red-500 hover:bg-red-50 transition-colors"
                        >
                          <svg className="w-3.5 h-3.5 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
                          Delete Driver
                        </button>
                      </div>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ── Pagination ── */}
      <div className="flex items-center justify-between px-4 py-2 bg-white border-t border-gray-200 flex-shrink-0">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-0.5">
            <PagBtn onClick={() => setPage(1)} disabled={page <= 1}>
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M11 19l-7-7 7-7m8 14l-7-7 7-7"/></svg>
            </PagBtn>
            <PagBtn onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1}>
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7"/></svg>
            </PagBtn>
            {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
              const start = Math.max(1, Math.min(page - 2, totalPages - 4))
              return start + i
            }).map(p => (
              <button key={p} onClick={() => setPage(p)}
                className={`w-6 h-6 rounded text-[11px] font-medium transition-colors ${p === page ? 'bg-green-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}>
                {p}
              </button>
            ))}
            <PagBtn onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7"/></svg>
            </PagBtn>
            <PagBtn onClick={() => setPage(totalPages)} disabled={page >= totalPages}>
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M13 5l7 7-7 7M5 5l7 7-7 7"/></svg>
            </PagBtn>
          </div>
          <span className="text-[11px] text-gray-500">
            Showing {filtered.length === 0 ? 0 : startEntry} to {endEntry} of {filtered.length} entries
          </span>
          <button
            onClick={() => { setShowInactive(p => !p); setPage(1) }}
            className="text-[11px] text-gray-500 hover:text-gray-700 underline"
          >
            {showInactive ? 'Hide inactive drivers' : 'Show inactive drivers'}
          </button>
        </div>
        <div className="flex items-center gap-1">
          <span className="text-[11px] text-gray-400">Show records</span>
          {PAGE_SIZE_OPTIONS.map(n => (
            <button key={n} onClick={() => { setPageSize(n); setPage(1) }}
              className={`text-[11px] px-1 rounded ${pageSize === n ? 'text-green-600 font-bold underline' : 'text-gray-400 hover:text-gray-700'}`}>
              {n}
            </button>
          ))}
          <span className="text-[11px] text-gray-400">on page</span>
        </div>
      </div>

      {/* ── Modal ── */}
      {modalDriver !== null && (
        <DriverModal
          driver={modalDriver === 'new' ? undefined : modalDriver}
          trucks={trucks}
          trailers={trailers}
          onClose={() => setModalDriver(null)}
          onSaved={handleSaved}
        />
      )}
    </div>
  )
}

// ─── Pagination button ────────────────────────────────────────────────────────
function PagBtn({ onClick, disabled, children }: { onClick: () => void; disabled: boolean; children: React.ReactNode }) {
  return (
    <button onClick={onClick} disabled={disabled}
      className="w-6 h-6 flex items-center justify-center rounded text-gray-500 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed">
      {children}
    </button>
  )
}

// ─── Driver Modal ─────────────────────────────────────────────────────────────
function DriverModal({ driver, trucks, trailers, onClose, onSaved }: {
  driver?: Driver; trucks: Truck[]; trailers: Trailer[]; onClose: () => void; onSaved: () => void
}) {
  const isEdit = !!driver
  const [form, setForm] = useState<DriverForm>(defaultForm(driver))
  const [saving, setSaving] = useState(false)
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)
  const [activePayTab, setActivePayTab] = useState<PayTab>('pay_rates')
  const [expandedDocs, setExpandedDocs] = useState<Record<string, boolean>>({})
  const photoRef = useRef<HTMLInputElement>(null)

  const set = (k: keyof DriverForm, v: string | boolean) => setForm(f => ({ ...f, [k]: v }))
  const toggleDoc = (key: string) => setExpandedDocs(p => ({ ...p, [key]: !p[key] }))

  const handleSave = async () => {
    if (!form.first_name.trim() && !form.last_name.trim()) return toast.error('Name is required')
    setSaving(true)
    try {
      const payload = {
        name: `${form.first_name} ${form.last_name}`.trim(),
        phone: form.phone || undefined, email: form.email || undefined,
        driver_type: form.driver_type === 'company' ? 'Drv' : 'OO',
        pay_rate_loaded: parseFloat(form.per_mile) || 0.65,
        pay_rate_empty: parseFloat(form.per_empty_mile) || 0.30,
        is_active: form.status !== 'Terminated',
      }
      if (isEdit && driver) {
        await driversApi.update(driver.id, payload)
        toast.success('Driver updated')
      } else {
        await driversApi.create(payload)
        toast.success('Driver created')
      }
      onSaved()
    } catch (e: unknown) { toast.error((e as Error).message) }
    finally { setSaving(false) }
  }

  const handlePhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) { const r = new FileReader(); r.onload = ev => setPhotoPreview(ev.target?.result as string); r.readAsDataURL(file) }
  }

  const PAY_TABS: { key: PayTab; label: string }[] = [
    { key: 'pay_rates', label: 'Pay rates' },
    { key: 'scheduled', label: 'Scheduled payments/deductions' },
    { key: 'additional_payee', label: 'Additional payee' },
    { key: 'notes', label: 'Notes' },
    { key: 'driver_app', label: 'Driver App' },
  ]

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-black/50" onClick={onClose} />
      <div className="w-[960px] bg-white flex flex-col h-full overflow-hidden shadow-2xl">

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200 flex-shrink-0">
          <h2 className="text-[14px] font-bold text-gray-900">{isEdit ? 'Edit Driver' : 'New Driver'}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-1 rounded hover:bg-gray-100">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>

        {/* Tutorial banner */}
        {!isEdit && (
          <div className="mx-5 mt-3 flex items-center gap-2 px-3 py-2 bg-purple-50 border border-purple-100 rounded text-[12px] flex-shrink-0">
            <svg className="w-3.5 h-3.5 text-purple-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
            <span className="text-gray-500">Need Help? Watch our video tutorial on </span>
            <a href="#" className="text-green-600 font-medium hover:underline">How to manage drivers.</a>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-5 py-4">

          {/* Photo + fields */}
          <div className="flex gap-5 mb-4">
            <div className="flex-shrink-0">
              <div className="relative w-28 h-28 rounded-full overflow-hidden bg-[#3d4f6e] flex items-center justify-center">
                {photoPreview
                  ? <img src={photoPreview} alt="Driver" className="w-full h-full object-cover" />
                  : <svg className="w-16 h-16 text-[#5a7199]" fill="currentColor" viewBox="0 0 24 24"><path d="M24 20.993V24H0v-2.996A14.977 14.977 0 0112.004 15c4.904 0 9.26 2.354 11.996 5.993zM16.002 8.999a4 4 0 11-8 0 4 4 0 018 0z"/></svg>
                }
                <button onClick={() => photoRef.current?.click()}
                  className="absolute bottom-0 left-0 right-0 bg-green-600 text-white text-[10px] font-medium py-1 text-center hover:bg-green-700 transition-colors">
                  Update photo
                </button>
                <input ref={photoRef} type="file" accept="image/*" className="hidden" onChange={handlePhoto} />
              </div>
            </div>

            <div className="flex-1">
              <div className="grid grid-cols-2 gap-x-6 gap-y-2.5">
                <div className="space-y-2.5">
                  <FF label="First Name"><input value={form.first_name} onChange={e => set('first_name', e.target.value)} className="input-base text-[12px]" /></FF>
                  <FF label="Last Name"><input value={form.last_name} onChange={e => set('last_name', e.target.value)} className="input-base text-[12px]" /></FF>
                  <FF label="Date of Birth"><input type="date" value={form.date_of_birth} onChange={e => set('date_of_birth', e.target.value)} className="input-base text-[12px]" /></FF>
                </div>
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between h-5">
                    <span className="text-[12px] font-semibold text-gray-800">{isEdit ? 'Hired' : ''}</span>
                    {isEdit && <button className="text-green-600 text-[12px] hover:underline">Terminate</button>}
                  </div>
                  <FF label="Status">
                    <select value={form.status} onChange={e => set('status', e.target.value)} className="select-base text-[12px]">
                      {['Applicant', 'Active', 'Inactive', 'Terminated'].map(s => <option key={s}>{s}</option>)}
                    </select>
                  </FF>
                  <div className="grid grid-cols-2 gap-2">
                    <FF label="Application date"><input type="date" value={form.application_date} onChange={e => set('application_date', e.target.value)} className="input-base text-[12px]" /></FF>
                    <FF label="Hire date"><input type="date" value={form.hire_date} onChange={e => set('hire_date', e.target.value)} className="input-base text-[12px]" /></FF>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" id="create_vendor" defaultChecked className="rounded accent-green-600 w-3.5 h-3.5" />
                    <span className="text-[12px] text-gray-700">Create new vendor</span>
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* Contact */}
          <div className="grid grid-cols-2 gap-x-6 gap-y-2.5 mb-4">
            <FF label="Phone">
              <div className="relative">
                <svg className="w-3 h-3 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"/></svg>
                <input type="tel" value={form.phone} onChange={e => set('phone', e.target.value)} className="input-base text-[12px] pl-8" />
              </div>
            </FF>
            <FF label="Email">
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-[12px]">@</span>
                <input type="email" value={form.email} onChange={e => set('email', e.target.value)} className="input-base text-[12px] pl-7" />
              </div>
            </FF>
          </div>

          {/* Address + Right panel */}
          <div className="grid grid-cols-2 gap-x-6 gap-y-2.5 mb-4">
            <div className="space-y-2.5">
              <FF label="Address"><input value={form.address} onChange={e => set('address', e.target.value)} className="input-base text-[12px]" /></FF>
              <FF label="Address line 2"><input value={form.address2} onChange={e => set('address2', e.target.value)} className="input-base text-[12px]" /></FF>
              <div className="grid grid-cols-3 gap-2">
                <FF label="City"><input value={form.city} onChange={e => set('city', e.target.value)} className="input-base text-[12px]" /></FF>
                <FF label="State">
                  <select value={form.state} onChange={e => set('state', e.target.value)} className="select-base text-[12px]">
                    <option value=""></option>
                    {STATES.map(s => <option key={s}>{s}</option>)}
                  </select>
                </FF>
                <FF label="Zip"><input value={form.zip} onChange={e => set('zip', e.target.value)} className="input-base text-[12px]" /></FF>
              </div>
            </div>
            <div className="space-y-2.5">
              <FF label="Payable to">
                <select className="select-base text-[12px] bg-gray-50 text-gray-500">
                  <option value="">{form.first_name} {form.last_name}</option>
                </select>
              </FF>
              <FF label="Co-Driver"><select className="select-base text-[12px]"><option value=""></option></select></FF>
              <div className="grid grid-cols-2 gap-2">
                <FF label="Truck">
                  <select value={form.truck_id} onChange={e => set('truck_id', e.target.value)} className="select-base text-[12px]">
                    <option value=""></option>
                    {trucks.map(t => <option key={t.id} value={t.id}>{t.unit_number}</option>)}
                  </select>
                </FF>
                <FF label="Trailer">
                  <select value={form.trailer_id} onChange={e => set('trailer_id', e.target.value)} className="select-base text-[12px]">
                    <option value=""></option>
                    {trailers.map(t => <option key={t.id} value={t.id}>{t.unit_number}</option>)}
                  </select>
                </FF>
              </div>
              <FF label="Fuel card #">
                <select className="select-base text-[12px]"><option value="">Choose fuel card...</option></select>
              </FF>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.ifta_handled} onChange={e => set('ifta_handled', e.target.checked)} className="rounded accent-green-600 w-3.5 h-3.5" />
                <span className="text-[12px] text-gray-700">IFTA handled by Company</span>
              </label>
            </div>
          </div>

          {/* Documents */}
          <div className="mb-4">
            <h3 className="text-[13px] font-bold text-gray-900 mb-2">Documents</h3>
            <div className="border border-gray-200 rounded divide-y divide-gray-100">
              {DOC_SECTIONS.map(doc => (
                <div key={doc.key}>
                  <button onClick={() => toggleDoc(doc.key)}
                    className="w-full flex items-center justify-between px-3 py-2 hover:bg-gray-50 transition-colors">
                    <div className="flex items-center gap-2">
                      {doc.status === 'ok' ? (
                        <svg className="w-3.5 h-3.5 text-green-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><circle cx="12" cy="12" r="10"/><path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4"/></svg>
                      ) : (
                        <svg className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>
                      )}
                      <span className="text-[12px] font-medium text-gray-800">{doc.label}</span>
                      <span className="text-[11px] text-gray-400">{isEdit ? '' : '(No documents)'}</span>
                    </div>
                    <svg className={`w-3.5 h-3.5 text-gray-400 transition-transform ${expandedDocs[doc.key] ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7"/></svg>
                  </button>
                  {expandedDocs[doc.key] && (
                    <div className="px-3 pb-3 pt-2 bg-gray-50 border-t border-gray-100">
                      <div className="flex justify-end mb-2">
                        <button className="px-2.5 py-1 bg-green-600 text-white text-[11px] font-medium rounded hover:bg-green-700">+ Add</button>
                      </div>
                      <DocSubTable docKey={doc.key} />
                    </div>
                  )}
                </div>
              ))}
            </div>
            {!isEdit && (
              <p className="mt-2 text-center text-[11px] text-gray-500 bg-gray-50 rounded px-3 py-1.5 border border-gray-200">
                Documents will be available for adding and editing after saving a driver.
              </p>
            )}
          </div>

          {/* Pay tabs */}
          <div className="border border-gray-200 rounded">
            <div className="flex border-b border-gray-200 overflow-x-auto">
              {PAY_TABS.map(tab => (
                <button key={tab.key} onClick={() => setActivePayTab(tab.key)}
                  className={`px-3 py-2 text-[12px] font-medium border-b-2 whitespace-nowrap transition-colors ${activePayTab === tab.key ? 'border-green-600 text-green-600' : 'border-transparent text-gray-500 hover:text-green-500'}`}>
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="p-4">
              {activePayTab === 'pay_rates' && (
                <div>
                  <div className="flex gap-5 mb-3">
                    {[{ val: 'company', label: 'Company driver' }, { val: 'owner_operator', label: 'Owner operator' }].map(opt => (
                      <label key={opt.val} className="flex items-center gap-1.5 cursor-pointer">
                        <input type="radio" name="drv_type" value={opt.val} checked={form.driver_type === opt.val} onChange={() => set('driver_type', opt.val)} className="accent-green-600 w-3.5 h-3.5" />
                        <span className="text-[12px] text-gray-700">{opt.label}</span>
                      </label>
                    ))}
                  </div>
                  <div className="flex gap-5 mb-3">
                    {[{ val: 'per_mile', label: 'Per mile' }, { val: 'freight_percentage', label: 'Freight percentage' }, { val: 'flatpay', label: 'Flatpay' }, { val: 'hourly', label: 'Hourly' }].map(opt => (
                      <label key={opt.val} className="flex items-center gap-1.5 cursor-pointer">
                        <input type="radio" name="pay_type" value={opt.val} checked={form.pay_type === opt.val} onChange={() => set('pay_type', opt.val)} className="accent-green-600 w-3.5 h-3.5" />
                        <span className="text-[12px] text-gray-700">{opt.label}</span>
                      </label>
                    ))}
                  </div>
                  {form.pay_type === 'per_mile' && (
                    <div className="grid grid-cols-2 gap-4">
                      <FF label="Per mile"><div className="relative"><span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-[12px]">$</span><input type="number" step="0.01" value={form.per_mile} onChange={e => set('per_mile', e.target.value)} className="input-base text-[12px] pl-6" /></div></FF>
                      <FF label="Per extra stop"><div className="relative"><span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-[12px]">$</span><input type="number" step="0.01" value={form.per_extra_stop} onChange={e => set('per_extra_stop', e.target.value)} className="input-base text-[12px] pl-6" /></div></FF>
                      <FF label="Per empty mile"><div className="relative"><span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-[12px]">$</span><input type="number" step="0.01" value={form.per_empty_mile} onChange={e => set('per_empty_mile', e.target.value)} className="input-base text-[12px] pl-6" /></div></FF>
                    </div>
                  )}
                  {form.pay_type === 'freight_percentage' && (
                    <div className="grid grid-cols-2 gap-4">
                      <FF label="Percentage (e.g. 80%)"><div className="relative"><span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-[12px]">%</span><input type="number" step="0.1" value={form.freight_percentage} onChange={e => set('freight_percentage', e.target.value)} className="input-base text-[12px] pl-6" /></div></FF>
                      <FF label="Per extra stop"><div className="relative"><span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-[12px]">$</span><input type="number" step="0.01" value={form.per_extra_stop} onChange={e => set('per_extra_stop', e.target.value)} className="input-base text-[12px] pl-6" /></div></FF>
                    </div>
                  )}
                  {form.pay_type === 'flatpay' && (
                    <FF label="Flat pay amount ($)"><div className="relative"><span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-[12px]">$</span><input type="number" step="0.01" value={form.flatpay} onChange={e => set('flatpay', e.target.value)} className="input-base text-[12px] pl-6 w-48" /></div></FF>
                  )}
                  {form.pay_type === 'hourly' && (
                    <FF label="Hourly rate ($/hr)"><div className="relative"><span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-[12px]">$</span><input type="number" step="0.01" value={form.hourly} onChange={e => set('hourly', e.target.value)} className="input-base text-[12px] pl-6 w-48" /></div></FF>
                  )}
                </div>
              )}
              {activePayTab === 'notes' && (
                <textarea value={form.notes} onChange={e => set('notes', e.target.value)} className="input-base text-[12px] w-full h-24 resize-none" placeholder="Notes about this driver..." />
              )}
              {(activePayTab === 'scheduled' || activePayTab === 'additional_payee' || activePayTab === 'driver_app') && (
                <div className="py-6 text-center text-[12px] text-gray-400">Save the driver first to configure this section.</div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-gray-200 bg-gray-50 flex-shrink-0">
          <button onClick={onClose} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-gray-800 text-white text-[12px] font-medium rounded hover:bg-gray-900">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
            Close
          </button>
          <button onClick={handleSave} disabled={saving} className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-green-600 text-white text-[12px] font-semibold rounded hover:bg-green-700 disabled:opacity-60">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7"/></svg>
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Doc sub-table ────────────────────────────────────────────────────────────
function DocSubTable({ docKey }: { docKey: string }) {
  const tables: Record<string, { cols: string[]; rows: string[][] }> = {
    application: { cols: ['STATUS', 'APPLICATION DATE', 'HIRE DATE', 'TERMINATION DATE', 'ATTACHMENTS'], rows: [] },
    cdl: { cols: ['NUMBER', 'STATE', 'ISSUE DATE', 'EXP DATE', 'ATTACHMENTS'], rows: [] },
    medical_card: { cols: ['NUMBER', 'ISSUE DATE', 'EXP DATE', 'ATTACHMENTS'], rows: [] },
    drug_test: { cols: ['STATUS', 'DATE', 'NOTES', 'ATTACHMENTS'], rows: [] },
    mvr: { cols: ['DATE', 'ATTACHMENTS'], rows: [] },
    ssn_card: { cols: ['NUMBER', 'ATTACHMENTS'], rows: [] },
    employment_verification: { cols: ['STATUS', 'DATE', 'NOTES', 'ATTACHMENTS'], rows: [] },
    other: { cols: ['NAME', 'EXP DATE', 'NOTES', 'ATTACHMENTS'], rows: [] },
  }
  const t = tables[docKey] || { cols: ['Item'], rows: [] }
  return (
    <table className="w-full text-[11px]">
      <thead><tr className="border-b border-gray-200">{t.cols.map(c => <th key={c} className="text-left py-1.5 pr-4 text-gray-500 font-semibold uppercase tracking-wide">{c}</th>)}<th /></tr></thead>
      <tbody><tr><td colSpan={t.cols.length + 1} className="py-4 text-center text-gray-400 text-[11px]">No records</td></tr></tbody>
    </table>
  )
}

// ─── Field wrapper ────────────────────────────────────────────────────────────
function FF({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-[11px] font-medium text-gray-500 mb-0.5">{label}</label>
      {children}
    </div>
  )
}