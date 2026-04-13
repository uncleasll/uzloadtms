import { useState, useEffect } from 'react'
import { payrollApi } from '@/api/payroll'
import { formatCurrency, formatDate, formatDateTime } from '@/utils'
import type { Driver } from '@/types'
import toast from 'react-hot-toast'

interface Props {
  settlementId: number
  onClose: () => void
  onSaved: () => void
  drivers: Driver[]
}

type ActiveTab = 'settlement' | 'history'

export default function SettlementModal({ settlementId, onClose, onSaved, drivers }: Props) {
  const [settlement, setSettlement] = useState<Record<string, unknown> | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [notes, setNotes] = useState('')
  const [showAddPayment, setShowAddPayment] = useState(false)
  const [showAddItem, setShowAddItem] = useState<'addition' | 'deduction' | null>(null)
  const [paymentForm, setPaymentForm] = useState({ payment_number: '', description: '', amount: '' })
  const [itemForm, setItemForm] = useState({ description: '', amount: '' })
  const [form, setForm] = useState({ driver_id: '', status: '', date: '', payable_to: '' })
  const [activeTab, setActiveTab] = useState<ActiveTab>('settlement')

  const BASE_URL = import.meta.env.VITE_API_BASE_URL || ''
  const pdfUrl = `${BASE_URL}/api/v1/payroll/${settlementId}/pdf`

  const refetch = async () => {
    const data = await payrollApi.get(settlementId)
    setSettlement(data)
    setNotes(data.notes || '')
    setForm({ driver_id: String(data.driver_id), status: data.status, date: data.date, payable_to: data.payable_to || '' })
  }

  useEffect(() => {
    setLoading(true)
    payrollApi.get(settlementId)
      .then(data => {
        setSettlement(data)
        setNotes(data.notes || '')
        setForm({ driver_id: String(data.driver_id), status: data.status, date: data.date, payable_to: data.payable_to || '' })
      })
      .catch(e => toast.error((e as Error).message))
      .finally(() => setLoading(false))
  }, [settlementId])

  const handleSave = async () => {
    setSaving(true)
    try {
      await payrollApi.update(settlementId, {
        driver_id: parseInt(form.driver_id),
        status: form.status,
        date: form.date,
        payable_to: form.payable_to || undefined,
        notes: notes || undefined,
      })
      toast.success('Settlement updated')
      onSaved()
    } catch (e: unknown) { toast.error((e as Error).message) }
    finally { setSaving(false) }
  }

  const handleAddPayment = async () => {
    if (!paymentForm.amount) return
    try {
      await payrollApi.addPayment(settlementId, {
        payment_number: paymentForm.payment_number || undefined,
        description: paymentForm.description || undefined,
        amount: parseFloat(paymentForm.amount),
      })
      setPaymentForm({ payment_number: '', description: '', amount: '' })
      setShowAddPayment(false)
      await refetch()
      toast.success('Payment added')
    } catch (e: unknown) { toast.error((e as Error).message) }
  }

  const handleAddItem = async (type: 'addition' | 'deduction') => {
    if (!itemForm.amount) return
    try {
      const amount = parseFloat(itemForm.amount) * (type === 'deduction' ? -1 : 1)
      await payrollApi.addItem(settlementId, type, itemForm.description || type, amount)
      setItemForm({ description: '', amount: '' })
      setShowAddItem(null)
      await refetch()
      toast.success(`${type === 'addition' ? 'Addition' : 'Deduction'} added`)
    } catch (e: unknown) { toast.error((e as Error).message) }
  }

  if (loading || !settlement) {
    return (
      <div className="fixed inset-0 z-50 flex">
        <div className="flex-1 bg-black/40" onClick={onClose} />
        <div className="w-[920px] bg-white flex items-center justify-center h-full">
          <span className="text-gray-400">Loading...</span>
        </div>
      </div>
    )
  }

  const items = (settlement.items as Record<string, unknown>[]) || []
  const payments = (settlement.payments as Record<string, unknown>[]) || []
  const loadItems = items.filter(i => i.item_type === 'load')
  const addDeductItems = items.filter(i => i.item_type !== 'load')
  const balanceDue = settlement.balance_due as number
  const settlementTotal = settlement.settlement_total as number

  // Mock history from settlement data
  const historyEntries = [
    {
      date: settlement.created_at as string || new Date().toISOString(),
      description: `Settlement #${settlement.settlement_number as number} was created. Status: ${settlement.status as string}. Driver: ${(settlement.driver as Record<string,string>)?.name || '—'}.`,
      author: 'System',
    },
  ]

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-black/40" onClick={onClose} />
      <div className="w-[920px] bg-white flex flex-col h-full shadow-2xl overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 flex-shrink-0">
          <h2 className="text-lg font-bold text-gray-900">Edit Settlement #{settlement.settlement_number as number}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-1 rounded hover:bg-gray-100"><XIcon /></button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-200 px-6 flex-shrink-0">
          {(['settlement', 'history'] as ActiveTab[]).map(tab => (
            <button key={tab} onClick={() => setActiveTab(tab)}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors capitalize ${activeTab === tab ? 'border-brand-600 text-brand-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
              {tab === 'settlement' ? 'Settlement' : 'History'}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-4">

          {/* ── Settlement Tab ── */}
          {activeTab === 'settlement' && (
            <>
              {/* Top form */}
              <div className="grid grid-cols-3 gap-4 mb-5">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Driver</label>
                  <select value={form.driver_id} onChange={e => setForm(f => ({ ...f, driver_id: e.target.value }))}
                    className="select-base text-sm bg-gray-100">
                    {drivers.map(d => <option key={d.id} value={d.id}>{d.name} [{d.driver_type}]</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Settlement Status <span className="text-red-500">*</span></label>
                  <select value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))} className="select-base text-sm">
                    {['Preparing','Ready','Sent','Paid','Void'].map(s => <option key={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Date <span className="text-red-500">*</span></label>
                  <input type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} className="input-base text-sm" />
                </div>
              </div>
              <div className="mb-5">
                <label className="block text-xs font-medium text-gray-600 mb-1">Payable to <span className="text-red-500">*</span></label>
                <select value={form.payable_to} onChange={e => setForm(f => ({ ...f, payable_to: e.target.value }))}
                  className="select-base text-sm bg-gray-100 w-72">
                  {drivers.map(d => <option key={d.id} value={d.name}>{d.name}</option>)}
                </select>
              </div>

              {/* Report HoS */}
              <div className="flex justify-end mb-3">
                <button className="btn-primary text-xs gap-1.5">
                  <DocIcon /> Report HoS
                </button>
              </div>

              {/* Loads table */}
              <div className="border border-gray-200 rounded mb-5 overflow-hidden">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="table-th w-8 px-3"></th>
                      <th className="table-th">DATE</th>
                      <th className="table-th">DELIVERY</th>
                      <th className="table-th">LOAD #</th>
                      <th className="table-th">DESCRIPTION</th>
                      <th className="table-th">STATUS</th>
                      <th className="table-th">BILLING STATUS</th>
                      <th className="table-th text-right pr-4">AMOUNT</th>
                      <th className="w-8"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {loadItems.length === 0 ? (
                      <tr><td colSpan={9} className="py-6 text-center text-sm text-gray-400">No loads attached</td></tr>
                    ) : loadItems.map(item => {
                      const load = item.load as Record<string, unknown> | null
                      return (
                        <tr key={item.id as number} className="hover:bg-gray-50">
                          <td className="px-3 py-2.5">
                            <button className="text-gray-400 hover:text-gray-600"><PlusSmIcon /></button>
                          </td>
                          <td className="table-td text-gray-600">{formatDate(settlement.date as string)}</td>
                          <td className="table-td text-gray-600">{load ? formatDate(load.actual_delivery_date as string) : '—'}</td>
                          <td className="table-td">
                            {load ? <span className="text-blue-600 font-medium">{load.load_number as number}</span> : '—'}
                          </td>
                          <td className="table-td text-gray-700 max-w-xs truncate">{item.description as string}</td>
                          <td className="table-td">
                            {load ? <span className="badge bg-orange-100 text-orange-700">{load.status as string}</span> : '—'}
                          </td>
                          <td className="table-td text-gray-600">{load ? load.billing_status as string : '—'}</td>
                          <td className="table-td text-right pr-4 font-medium">{formatCurrency(item.amount as number)}</td>
                          <td className="px-2 py-2.5 text-center">
                            <button className="text-brand-500 hover:text-brand-700"><PlusSmIcon /></button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* Advanced Payments */}
              <div className="mb-5">
                <h3 className="text-base font-bold text-gray-900 mb-3">Advanced Payments</h3>
                <table className="w-full border border-gray-200 rounded">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="table-th">DATE</th>
                      <th className="table-th">PAYMENT #</th>
                      <th className="table-th">DESCRIPTION</th>
                      <th className="table-th text-right pr-4">AMOUNT</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr><td colSpan={4} className="py-6 text-center text-sm text-gray-400">No records</td></tr>
                  </tbody>
                </table>
              </div>

              {/* Driver Settlement section */}
              <div className="mb-5">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-gray-900">
                      Driver Settlement #{settlement.settlement_number as number}
                    </h3>
                    <button className="text-brand-500 text-sm">✎</button>
                  </div>
                  <div className="flex items-center gap-3">
                    {/* Download as PDF — real link */}
                    <a href={pdfUrl} target="_blank" rel="noreferrer"
                      className="text-brand-600 text-sm hover:underline font-medium flex items-center gap-1">
                      <DownloadIcon /> Download as PDF
                    </a>
                    <button className="text-gray-400 hover:text-gray-600">
                      <InfoIcon />
                    </button>
                    <button className="text-brand-600 text-sm hover:underline">Email</button>
                    <button onClick={() => setActiveTab('history')} className="text-brand-600 text-sm hover:underline">History</button>
                  </div>
                </div>

                <div className="flex justify-end gap-2 mb-3">
                  <button onClick={() => setShowAddItem('addition')} className="btn-primary text-xs gap-1">
                    <PlusSmIcon /> Addition
                  </button>
                  <button onClick={() => setShowAddItem('deduction')} className="btn-primary text-xs gap-1 bg-red-500 hover:bg-red-600">
                    <MinusIcon /> Deduction
                  </button>
                </div>

                {showAddItem && (
                  <div className="mb-3 p-3 bg-gray-50 border border-gray-200 rounded">
                    <h4 className="text-xs font-semibold text-gray-600 mb-2 capitalize">{showAddItem}</h4>
                    <div className="grid grid-cols-2 gap-3 mb-2">
                      <div>
                        <label className="block text-xs text-gray-600 mb-1">Description</label>
                        <input value={itemForm.description} onChange={e => setItemForm(f => ({ ...f, description: e.target.value }))}
                          className="input-base text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs text-gray-600 mb-1">Amount</label>
                        <div className="relative">
                          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-sm">$</span>
                          <input type="number" step="0.01" value={itemForm.amount} onChange={e => setItemForm(f => ({ ...f, amount: e.target.value }))}
                            className="input-base text-sm pl-6" />
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => handleAddItem(showAddItem)} className="btn-primary text-xs">Save</button>
                      <button onClick={() => setShowAddItem(null)} className="btn-secondary text-xs">Cancel</button>
                    </div>
                  </div>
                )}

                <table className="w-full border border-gray-200 rounded">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="table-th">DATE</th>
                      <th className="table-th">DELIVERY</th>
                      <th className="table-th">LOAD #</th>
                      <th className="table-th">DESCRIPTION</th>
                      <th className="table-th">STATUS</th>
                      <th className="table-th">BILLING STATUS</th>
                      <th className="table-th text-right pr-4">AMOUNT</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {addDeductItems.length === 0 ? (
                      <tr><td colSpan={7} className="py-6 text-center text-sm text-gray-400">No records</td></tr>
                    ) : addDeductItems.map(item => (
                      <tr key={item.id as number} className="hover:bg-gray-50">
                        <td className="table-td">{formatDate(settlement.date as string)}</td>
                        <td className="table-td">—</td>
                        <td className="table-td">—</td>
                        <td className="table-td">{item.description as string}</td>
                        <td className="table-td">—</td>
                        <td className="table-td">—</td>
                        <td className="table-td text-right pr-4 font-medium">{formatCurrency(item.amount as number)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Payments */}
              <div className="mb-5">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-base font-bold text-gray-900">Payments</h3>
                  <div className="flex gap-2">
                    <button onClick={() => setShowAddPayment(true)} className="btn-primary text-xs gap-1">
                      <PenIcon /> New Payment
                    </button>
                    <button className="btn-primary text-xs gap-1">
                      <ArrowIcon /> Create Carryover
                    </button>
                  </div>
                </div>

                {showAddPayment && (
                  <div className="mb-3 p-3 bg-gray-50 border border-gray-200 rounded">
                    <div className="grid grid-cols-3 gap-3 mb-2">
                      <div>
                        <label className="block text-xs text-gray-600 mb-1">Payment #</label>
                        <input value={paymentForm.payment_number} onChange={e => setPaymentForm(f => ({ ...f, payment_number: e.target.value }))} className="input-base text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs text-gray-600 mb-1">Description</label>
                        <input value={paymentForm.description} onChange={e => setPaymentForm(f => ({ ...f, description: e.target.value }))} className="input-base text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs text-gray-600 mb-1">Amount</label>
                        <div className="relative">
                          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-sm">$</span>
                          <input type="number" step="0.01" value={paymentForm.amount} onChange={e => setPaymentForm(f => ({ ...f, amount: e.target.value }))} className="input-base text-sm pl-6" />
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={handleAddPayment} className="btn-primary text-xs">Save</button>
                      <button onClick={() => setShowAddPayment(false)} className="btn-secondary text-xs">Cancel</button>
                    </div>
                  </div>
                )}

                <table className="w-full border border-gray-200 rounded">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="table-th">DATE</th>
                      <th className="table-th">PAYMENT #</th>
                      <th className="table-th">DESCRIPTION</th>
                      <th className="table-th text-right pr-4">AMOUNT</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {payments.length === 0 ? (
                      <tr><td colSpan={4} className="py-6 text-center text-sm text-gray-400">No records</td></tr>
                    ) : payments.map(p => (
                      <tr key={p.id as number} className="hover:bg-gray-50">
                        <td className="table-td">{formatDate(settlement.date as string)}</td>
                        <td className="table-td">{(p.payment_number as string) || '—'}</td>
                        <td className="table-td">{(p.description as string) || '—'}</td>
                        <td className="table-td text-right pr-4 font-medium">{formatCurrency(p.amount as number)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Balance due */}
                <div className="flex items-center justify-between bg-gray-100 px-4 py-3 rounded mt-2 border border-gray-200">
                  <span className="text-sm font-bold text-gray-800 uppercase tracking-wide">Balance Due:</span>
                  <span className="text-sm font-bold text-gray-900">{formatCurrency(balanceDue)}</span>
                </div>
              </div>

              {/* Export to QB */}
              <div className="flex justify-end mb-5">
                <button className="btn-primary text-xs gap-1.5">
                  <UploadIcon /> Export to QuickBooks
                </button>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Notes</label>
                <textarea value={notes} onChange={e => setNotes(e.target.value)}
                  className="input-base text-sm w-full h-24 resize-y" />
              </div>
            </>
          )}

          {/* ── History Tab ── */}
          {activeTab === 'history' && (
            <div>
              <h3 className="text-base font-bold text-gray-900 mb-4">Settlement History</h3>
              <div className="border border-gray-200 rounded overflow-hidden">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="table-th w-44">DATE</th>
                      <th className="table-th">DESCRIPTION</th>
                      <th className="table-th w-32">AUTHOR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {historyEntries.map((h, i) => (
                      <tr key={i} className="hover:bg-gray-50 align-top">
                        <td className="table-td text-gray-500 whitespace-nowrap pt-3">
                          {formatDateTime(h.date)}
                        </td>
                        <td className="px-3 py-3 text-sm text-gray-700 leading-relaxed whitespace-pre-line">
                          {h.description}
                        </td>
                        <td className="table-td text-gray-600">{h.author}</td>
                      </tr>
                    ))}
                    {historyEntries.length === 0 && (
                      <tr><td colSpan={3} className="py-8 text-center text-gray-400">No history</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-200 bg-gray-50 flex-shrink-0">
          <button onClick={onClose} className="inline-flex items-center gap-1.5 px-4 py-2 bg-gray-800 text-white text-sm font-medium rounded hover:bg-gray-900">
            <XIcon /> Close
          </button>
          <button onClick={handleSave} disabled={saving} className="btn-primary px-5">
            <CheckIcon /> {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  )
}

// Icons
function XIcon() { return <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/></svg> }
function CheckIcon() { return <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7"/></svg> }
function PlusSmIcon() { return <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4"/></svg> }
function MinusIcon() { return <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M20 12H4"/></svg> }
function DownloadIcon() { return <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/></svg> }
function InfoIcon() { return <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg> }
function PenIcon() { return <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"/></svg> }
function ArrowIcon() { return <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"/></svg> }
function UploadIcon() { return <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"/></svg> }
function DocIcon() { return <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg> }
