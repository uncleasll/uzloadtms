import { useState, useEffect, useCallback } from 'react'
import { payrollApi } from '@/api/payroll'
import { driversApi } from '@/api/entities'
import type { Driver } from '@/types'
import { formatCurrency, formatDate } from '@/utils'
import toast from 'react-hot-toast'
import SettlementModal from '@/components/payroll/SettlementModal'

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100]

interface Settlement {
  id: number
  settlement_number: number
  driver_id: number
  payable_to?: string
  status: string
  date: string
  settlement_total: number
  balance_due: number
  driver?: { id: number; name: string; driver_type: string }
}

export default function PayrollPage() {
  const [settlements, setSettlements] = useState<Settlement[]>([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(50)
  const [search, setSearch] = useState('')
  const [drivers, setDrivers] = useState<Driver[]>([])
  const [showNewModal, setShowNewModal] = useState(false)
  const [selectedSettlement, setSelectedSettlement] = useState<Settlement | null>(null)

  const fetch = useCallback(async () => {
    setLoading(true)
    try {
      const res = await payrollApi.list({ page, page_size: pageSize })
      setSettlements(res.items)
      setTotal(res.total)
      setTotalPages(res.total_pages)
    } catch (e: unknown) {
      toast.error((e as Error).message)
    } finally {
      setLoading(false)
    }
  }, [page, pageSize])

  useEffect(() => { fetch() }, [fetch])
  useEffect(() => { driversApi.list().then(setDrivers).catch(console.error) }, [])

  const filtered = search
    ? settlements.filter(s =>
        s.driver?.name?.toLowerCase().includes(search.toLowerCase()) ||
        String(s.settlement_number).includes(search)
      )
    : settlements

  const startEntry = (page - 1) * pageSize + 1
  const endEntry = Math.min(page * pageSize, total)

  const STATUS_COLORS: Record<string, string> = {
    Preparing: 'bg-transparent text-brand-600 border border-brand-500',
    Ready: 'bg-blue-100 text-blue-700 border border-blue-200',
    Sent: 'bg-purple-100 text-purple-700 border border-purple-200',
    Paid: 'bg-green-100 text-green-700 border border-green-200',
    Void: 'bg-gray-100 text-gray-500 border border-gray-200',
  }

  return (
    <div className="flex flex-col h-full overflow-hidden bg-white">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-3 border-b border-gray-200 flex-shrink-0">
        <h1 className="text-xl font-bold text-gray-900">Driver Payroll</h1>
        <div className="flex items-center gap-3">
          <div className="relative">
            <svg className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
            <input type="text" placeholder="Search" value={search} onChange={e => setSearch(e.target.value)}
              className="pl-8 pr-3 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:border-brand-500 w-52" />
            <button className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M3 4h18M7 10h10M11 16h2"/></svg>
            </button>
          </div>
          <button onClick={() => setShowNewModal(true)} className="btn-primary gap-1.5">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
            New
          </button>
        </div>
      </div>

      {/* Batch actions */}
      <div className="px-6 py-2 border-b border-gray-100 flex-shrink-0">
        <div className="flex items-center gap-2">
          <input type="checkbox" className="rounded" />
          <div className="relative">
            <button className="inline-flex items-center gap-1 px-3 py-1 text-sm font-medium bg-brand-600 text-white rounded hover:bg-brand-700 transition-colors opacity-60 cursor-not-allowed">
              Batch actions
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7"/></svg>
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto">
        <table className="w-full">
          <thead className="sticky top-0 bg-gray-50 border-b border-gray-200 z-10">
            <tr>
              <th className="w-8 px-4 py-2.5"><input type="checkbox" className="rounded" /></th>
              <th className="table-th">NUMBER</th>
              <th className="table-th">DATE</th>
              <th className="table-th">PAYABLE TO</th>
              <th className="table-th">DRIVER</th>
              <th className="table-th">SETTLEMENT TOTAL</th>
              <th className="table-th">BALANCE DUE</th>
              <th className="table-th">QB STATUS</th>
              <th className="table-th">EMAIL</th>
              <th className="table-th">STATUS</th>
              <th className="table-th">NOTES</th>
              <th className="table-th flex items-center gap-1">
                ACTIONS
                <svg className="w-3.5 h-3.5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><circle cx="12" cy="12" r="3"/></svg>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr><td colSpan={12} className="py-16 text-center text-gray-400">Loading...</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={12} className="py-16 text-center text-gray-400">No settlements found. Click "New" to create one.</td></tr>
            ) : (
              filtered.map(s => (
                <tr key={s.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-2.5"><input type="checkbox" className="rounded" /></td>
                  <td className="table-td">
                    <button
                      onClick={() => setSelectedSettlement(s)}
                      className="text-blue-600 hover:text-blue-800 hover:underline font-semibold"
                    >
                      {s.settlement_number}
                    </button>
                  </td>
                  <td className="table-td text-gray-600">{formatDate(s.date)}</td>
                  <td className="table-td text-gray-800">{s.payable_to || s.driver?.name || '—'}</td>
                  <td className="table-td text-gray-700">
                    {s.driver ? `${s.driver.name} [${s.driver.driver_type}]` : '—'}
                  </td>
                  <td className="table-td font-medium">{formatCurrency(s.settlement_total)}</td>
                  <td className="table-td font-medium">{formatCurrency(s.balance_due)}</td>
                  <td className="table-td">
                    <span className="inline-block w-4 h-4 rounded-full bg-gray-300" title="Not synced" />
                  </td>
                  <td className="table-td text-gray-400">—</td>
                  <td className="table-td">
                    <span className={`badge ${STATUS_COLORS[s.status] || 'bg-gray-100 text-gray-600'}`}>
                      {s.status}
                    </span>
                  </td>
                  <td className="table-td text-gray-400">—</td>
                  <td className="table-td">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setSelectedSettlement(s)}
                        className="p-1 rounded text-brand-600 hover:bg-brand-50 border border-brand-200"
                        title="Edit"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>
                      </button>
                      <button className="p-1 rounded text-gray-400 hover:bg-gray-100 border border-gray-200">
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7"/></svg>
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between px-6 py-2 bg-white border-t border-gray-200 flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            <PagBtn onClick={() => setPage(1)} disabled={page <= 1}><FirstIcon /></PagBtn>
            <PagBtn onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1}><PrevIcon /></PagBtn>
            {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
              const start = Math.max(1, Math.min(page - 2, totalPages - 4))
              return start + i
            }).map(p => (
              <button key={p} onClick={() => setPage(p)}
                className={`w-7 h-7 text-xs rounded font-medium ${p === page ? 'bg-brand-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}>
                {p}
              </button>
            ))}
            <PagBtn onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages}><NextIcon /></PagBtn>
            <PagBtn onClick={() => setPage(totalPages)} disabled={page >= totalPages}><LastIcon /></PagBtn>
          </div>
          <span className="text-xs text-gray-500">
            Showing {total === 0 ? 0 : startEntry} to {endEntry} of {total} entries
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-500">Show records</span>
          {PAGE_SIZE_OPTIONS.map(n => (
            <button key={n} onClick={() => { setPageSize(n); setPage(1) }}
              className={`text-xs px-1.5 py-0.5 rounded ${pageSize === n ? 'text-brand-600 font-bold underline' : 'text-gray-500 hover:text-gray-700'}`}>
              {n}
            </button>
          ))}
          <span className="text-xs text-gray-500">on page</span>
        </div>
      </div>

      {/* New Settlement Modal */}
      {showNewModal && (
        <NewSettlementModal
          drivers={drivers}
          onClose={() => setShowNewModal(false)}
          onSaved={() => { setShowNewModal(false); fetch() }}
        />
      )}

      {/* Edit Settlement Modal */}
      {selectedSettlement && (
        <SettlementModal
          settlementId={selectedSettlement.id}
          onClose={() => setSelectedSettlement(null)}
          onSaved={() => { setSelectedSettlement(null); fetch() }}
          drivers={drivers}
        />
      )}
    </div>
  )
}

function NewSettlementModal({ drivers, onClose, onSaved }: { drivers: Driver[]; onClose: () => void; onSaved: () => void }) {
  const today = new Date().toISOString().slice(0, 10)
  const [form, setForm] = useState({ driver_id: '', date: today, status: 'Preparing' })
  const [saving, setSaving] = useState(false)

  const handleSave = async () => {
    if (!form.driver_id) return toast.error('Select a driver')
    setSaving(true)
    try {
      await payrollApi.create({ driver_id: parseInt(form.driver_id), date: form.date, status: form.status })
      toast.success('Settlement created')
      onSaved()
    } catch (e: unknown) { toast.error((e as Error).message) }
    finally { setSaving(false) }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-lg shadow-2xl w-[460px]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
          <h3 className="font-bold text-gray-900">New Settlement</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>
        <div className="px-5 py-4 space-y-3">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Driver *</label>
            <select value={form.driver_id} onChange={e => setForm(f => ({ ...f, driver_id: e.target.value }))} className="select-base text-sm">
              <option value="">Select driver</option>
              {drivers.map(d => <option key={d.id} value={d.id}>{d.name} [{d.driver_type}]</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Date *</label>
            <input type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} className="input-base text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Settlement Status</label>
            <select value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))} className="select-base text-sm">
              {['Preparing', 'Ready', 'Sent', 'Paid', 'Void'].map(s => <option key={s}>{s}</option>)}
            </select>
          </div>
        </div>
        <div className="flex justify-end gap-2 px-5 py-3 border-t border-gray-200 bg-gray-50 rounded-b-lg">
          <button onClick={onClose} className="btn-secondary">Cancel</button>
          <button onClick={handleSave} disabled={saving} className="btn-primary">{saving ? 'Creating...' : 'Create'}</button>
        </div>
      </div>
    </div>
  )
}

function PagBtn({ onClick, disabled, children }: { onClick: () => void; disabled: boolean; children: React.ReactNode }) {
  return <button onClick={onClick} disabled={disabled} className="p-1 rounded text-gray-500 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed">{children}</button>
}
function FirstIcon() { return <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M11 19l-7-7 7-7m8 14l-7-7 7-7"/></svg> }
function PrevIcon() { return <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7"/></svg> }
function NextIcon() { return <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7"/></svg> }
function LastIcon() { return <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13 5l7 7-7 7M5 5l7 7-7 7"/></svg> }
