import { useState, useEffect } from 'react'
import { loadsApi } from '@/api/loads'
import type { Load, LoadService, LoadDocument, LoadHistory, LoadNote } from '@/types'
import { formatCurrency, formatDate, formatDateTime, STATUS_COLORS, BILLING_COLORS } from '@/utils'
import toast from 'react-hot-toast'
import type { useEntities } from '@/hooks/useEntities'

type Entities = ReturnType<typeof useEntities>

interface Props {
  loadId: number
  onClose: () => void
  onSaved: () => void
  entities: Entities
}

type Tab = 'services' | 'documents' | 'billing' | 'history'

export default function LoadModal({ loadId, onClose, onSaved, entities }: Props) {
  const [load, setLoad] = useState<Load | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<Tab>('services')
  const [editingField, setEditingField] = useState<string | null>(null)
  const [newNote, setNewNote] = useState('')
  const [addingNote, setAddingNote] = useState(false)
  const [showServiceForm, setShowServiceForm] = useState<'lumper' | 'detention' | 'other' | null>(null)
  const [serviceForm, setServiceForm] = useState({ invoice_amount: '', drivers_payable: '', notes: '', add_deduct: 'Add' })

  const refetch = async () => {
    try {
      const l = await loadsApi.get(loadId)
      setLoad(l)
    } catch (e: unknown) {
      toast.error((e as Error).message)
    }
  }

  useEffect(() => {
    setLoading(true)
    loadsApi.get(loadId)
      .then(setLoad)
      .catch(e => toast.error((e as Error).message))
      .finally(() => setLoading(false))
  }, [loadId])

  const handleAddNote = async () => {
    if (!newNote.trim()) return
    try {
      await loadsApi.addNote(loadId, newNote, 'Dispatcher')
      setNewNote('')
      setAddingNote(false)
      await refetch()
      toast.success('Note added')
    } catch (e: unknown) {
      toast.error((e as Error).message)
    }
  }

  const handleAddService = async (type: 'Lumper' | 'Detention' | 'Other') => {
    try {
      await loadsApi.addService(loadId, {
        service_type: type,
        add_deduct: serviceForm.add_deduct,
        invoice_amount: parseFloat(serviceForm.invoice_amount) || 0,
        drivers_payable: parseFloat(serviceForm.drivers_payable) || 0,
        notes: serviceForm.notes || undefined,
      })
      setShowServiceForm(null)
      setServiceForm({ invoice_amount: '', drivers_payable: '', notes: '', add_deduct: 'Add' })
      await refetch()
      onSaved()
      toast.success(`${type} added`)
    } catch (e: unknown) {
      toast.error((e as Error).message)
    }
  }

  const handleDeleteService = async (svcId: number) => {
    if (!confirm('Delete this service?')) return
    try {
      await loadsApi.deleteService(loadId, svcId)
      await refetch()
      onSaved()
      toast.success('Service deleted')
    } catch (e: unknown) {
      toast.error((e as Error).message)
    }
  }

  const handleUpload = async (docType: string, file: File) => {
    try {
      await loadsApi.uploadDocument(loadId, file, docType)
      await refetch()
      toast.success('Document uploaded')
    } catch (e: unknown) {
      toast.error((e as Error).message)
    }
  }

  const handleDeleteDoc = async (docId: number) => {
    if (!confirm('Delete this document?')) return
    try {
      await loadsApi.deleteDocument(loadId, docId)
      await refetch()
      toast.success('Document deleted')
    } catch (e: unknown) {
      toast.error((e as Error).message)
    }
  }

  const handleQuickUpdate = async (field: string, value: string | number) => {
    try {
      await loadsApi.update(loadId, { [field]: value } as Record<string, unknown>)
      await refetch()
      onSaved()
      setEditingField(null)
      toast.success('Updated')
    } catch (e: unknown) {
      toast.error((e as Error).message)
    }
  }

  if (loading) {
    return (
      <div className="modal-overlay" onClick={onClose}>
        <div className="modal-container max-w-5xl" onClick={e => e.stopPropagation()}>
          <div className="flex items-center justify-center h-64 text-gray-400">Loading...</div>
        </div>
      </div>
    )
  }

  if (!load) return null

  const pickup = load.stops.find(s => s.stop_type === 'pickup')
  const delivery = load.stops.find(s => s.stop_type === 'delivery')
  const pickupLabel = pickup ? `${pickup.city}, ${pickup.state}` : 'N/A'
  const deliveryLabel = delivery ? `${delivery.city}, ${delivery.state}` : 'N/A'

  const ratePerMile = load.loaded_miles > 0 ? load.rate / load.loaded_miles : 0
  const driverPayLoaded = load.driver ? load.driver.pay_rate_loaded : 0.65
  const driverPayEmpty = load.driver ? load.driver.pay_rate_empty : 0.30
  const driversPayable = load.loaded_miles * driverPayLoaded + load.empty_miles * driverPayEmpty

  const totalInvoice = load.rate + load.services.reduce((s, svc) =>
    svc.add_deduct === 'Add' ? s + svc.invoice_amount : s - svc.invoice_amount, 0)

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-container max-w-5xl w-full" onClick={e => e.stopPropagation()}>

        {/* Modal header */}
        <div className="flex items-center justify-between px-6 py-3 border-b border-gray-200">
          <h2 className="text-base font-semibold text-gray-900">Edit Load</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-1 rounded hover:bg-gray-100">
            <XIcon />
          </button>
        </div>

        <div className="px-6 py-4 overflow-y-auto max-h-[calc(100vh-140px)]">

          {/* Stops timeline */}
          <div className="flex items-start gap-3 mb-4">
            <div className="flex items-center gap-1">
              <span className="text-xs text-gray-500">Driver position</span>
              <InfoIcon />
            </div>
            <div className="flex items-center gap-1 text-brand-600">
              <ArrowRightIcon />
              <span className="text-sm font-medium text-gray-500">0mi</span>
            </div>
            <button className="text-brand-600 text-sm font-medium hover:underline">Add</button>

            <div className="flex items-center gap-2 ml-2">
              {load.stops
                .sort((a, b) => a.stop_order - b.stop_order)
                .map((stop, idx) => (
                  <div key={stop.id} className="flex items-center gap-2">
                    {idx > 0 && (
                      <div className="flex items-center gap-1 text-gray-500">
                        <ArrowRightIcon />
                        <span className="text-xs">{load.loaded_miles}mi</span>
                      </div>
                    )}
                    <div className={`border-2 rounded-lg px-4 py-2 text-center min-w-[120px] ${
                      stop.stop_type === 'pickup'
                        ? 'border-gray-300 bg-white'
                        : 'border-gray-300 bg-white'
                    }`}>
                      <div className="text-xs text-gray-500 font-medium">
                        #{stop.stop_order} {stop.stop_type}
                      </div>
                      <div className="flex items-center justify-center gap-1 mt-0.5">
                        <LocationDotIcon color={stop.stop_type === 'pickup' ? '#16a34a' : '#2563eb'} />
                        <span className="text-base font-bold text-gray-900">
                          {stop.city}, {stop.state}
                        </span>
                      </div>
                      <div className="text-xs text-gray-500 mt-0.5">
                        {formatDate(stop.stop_date)}
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </div>

          {/* Action links */}
          <div className="flex items-center gap-4 mb-5 text-sm">
            <button className="flex items-center gap-1 text-brand-600 hover:underline">
              <MapIcon /> Map
            </button>
            <button className="flex items-center gap-1 text-brand-600 hover:underline">
              <PlusCircleIcon /> Add stop
            </button>
            <button className="flex items-center gap-1 text-brand-600 hover:underline">
              <RefreshIcon /> Recalculate distance
            </button>
            <button className="flex items-center gap-1 text-brand-600 hover:underline">
              <SendIcon /> Dispatch info to the driver
            </button>
          </div>

          {/* Info grid: 4 columns */}
          <div className="grid grid-cols-4 gap-6 mb-5">
            {/* Load info */}
            <div>
              <h3 className="font-bold text-gray-900 mb-3">Load #{load.load_number} <EditPencilBtn /></h3>
              <div className="space-y-2 text-sm">
                <InfoRow label="Status:">
                  <InlineSelect
                    value={load.status}
                    options={['New','Canceled','TONU','Dispatched','En Route','Picked-up','Delivered','Closed']}
                    onSave={v => handleQuickUpdate('status', v)}
                  />
                </InfoRow>
                <InfoRow label="Billing status:">
                  <InlineSelect
                    value={load.billing_status}
                    options={['Pending','Canceled','BOL received','Invoiced','Sent to factoring','Funded','Paid']}
                    onSave={v => handleQuickUpdate('billing_status', v)}
                  />
                </InfoRow>
                <InfoRow label="Actual Delivery Date:">
                  <InlineDate
                    value={load.actual_delivery_date || ''}
                    onSave={v => handleQuickUpdate('actual_delivery_date', v)}
                  />
                </InfoRow>
                <InfoRow label="Dispatcher:">
                  <span className="text-gray-700">
                    {load.dispatcher?.name || '—'} <EditPencilBtn />
                  </span>
                </InfoRow>
              </div>
            </div>

            {/* Trip info */}
            <div>
              <h3 className="font-bold text-gray-900 mb-3">Trip info</h3>
              <div className="space-y-2 text-sm">
                <InfoRow label="Total trip:">
                  <span>{load.total_miles} mi <EditPencilBtn /></span>
                </InfoRow>
                <InfoRow label="Loaded:">
                  <span>{load.loaded_miles} mi</span>
                </InfoRow>
                <InfoRow label="Empty:">
                  <span>{load.empty_miles} mi</span>
                </InfoRow>
                <InfoRow label="Rate per mile:">
                  <span>${ratePerMile.toFixed(2)}</span>
                </InfoRow>
              </div>
            </div>

            {/* Broker */}
            <div>
              <h3 className="font-bold text-gray-900 mb-3">Broker</h3>
              <div className="space-y-2 text-sm">
                <InfoRow label="Name:">
                  {load.broker ? (
                    <span className="text-blue-600 font-medium">{load.broker.name} <EditPencilBtn /></span>
                  ) : <span className="text-gray-400">— <EditPencilBtn /></span>}
                </InfoRow>
                <InfoRow label="PO:">
                  <InlineText
                    value={load.po_number || ''}
                    onSave={v => handleQuickUpdate('po_number', v)}
                  />
                </InfoRow>
                <InfoRow label="Rate:">
                  <InlineNumber
                    value={load.rate}
                    prefix="$"
                    onSave={v => handleQuickUpdate('rate', v)}
                  />
                </InfoRow>
              </div>
            </div>

            {/* Driver */}
            <div>
              <h3 className="font-bold text-gray-900 mb-3">Driver</h3>
              <div className="space-y-2 text-sm">
                <InfoRow label="Driver:">
                  {load.driver ? (
                    <span className="text-blue-600 font-medium">
                      {load.driver.name} [{load.driver.driver_type}] <EditPencilBtn />
                    </span>
                  ) : <span className="text-gray-400">— <EditPencilBtn /></span>}
                </InfoRow>
                <InfoRow label="Truck/Trailer:">
                  <span className="text-gray-700">
                    {load.truck?.unit_number || '—'} / {load.trailer?.unit_number || '—'}
                  </span>
                </InfoRow>
                <InfoRow label="Drivers Payable:">
                  <span className="font-medium">{formatCurrency(driversPayable)}</span>
                </InfoRow>
              </div>
            </div>
          </div>

          {/* Notes section */}
          <div className="border border-gray-200 rounded mb-5">
            <div className="flex items-center justify-between px-4 py-2 border-b border-gray-100">
              <div className="flex gap-6">
                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Created On</span>
                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Created By</span>
                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Notes</span>
              </div>
              <button
                onClick={() => setAddingNote(true)}
                className="btn-primary text-xs py-1 px-2.5"
              >
                <FileIcon /> New note
              </button>
            </div>

            {addingNote && (
              <div className="px-4 py-3 border-b border-gray-100 bg-gray-50">
                <textarea
                  autoFocus
                  value={newNote}
                  onChange={e => setNewNote(e.target.value)}
                  className="input-base w-full h-20 resize-none"
                  placeholder="Enter note..."
                />
                <div className="flex gap-2 mt-2">
                  <button onClick={handleAddNote} className="btn-primary text-xs">Save</button>
                  <button onClick={() => { setAddingNote(false); setNewNote('') }} className="btn-secondary text-xs">Cancel</button>
                </div>
              </div>
            )}

            {load.notes_list.length === 0 && !addingNote ? (
              <div className="py-5 text-center text-sm text-gray-400">No records</div>
            ) : (
              load.notes_list.map(note => (
                <div key={note.id} className="flex gap-4 px-4 py-2.5 border-b border-gray-100 last:border-0 text-sm">
                  <span className="text-gray-500 w-32 flex-shrink-0">{formatDateTime(note.created_at)}</span>
                  <span className="text-gray-600 w-28 flex-shrink-0">{note.author || '—'}</span>
                  <span className="text-gray-800 flex-1">{note.content}</span>
                </div>
              ))
            )}
          </div>

          {/* Tabs */}
          <div className="border border-gray-200 rounded">
            <div className="flex border-b border-gray-200">
              {(['services', 'documents', 'billing', 'history'] as Tab[]).map(tab => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`tab-button ${activeTab === tab ? 'active' : ''}`}
                >
                  {tab.charAt(0).toUpperCase() + tab.slice(1)}
                </button>
              ))}
            </div>

            <div className="p-4">
              {/* Services Tab */}
              {activeTab === 'services' && (
                <div>
                  <div className="flex justify-end gap-2 mb-3">
                    <button onClick={() => { setShowServiceForm('lumper'); setServiceForm(f => ({ ...f })) }} className="btn-primary text-xs">
                      <FileIcon /> New lumper
                    </button>
                    <button onClick={() => { setShowServiceForm('detention') }} className="btn-primary text-xs">
                      <FileIcon /> New detention
                    </button>
                    <button onClick={() => { setShowServiceForm('other') }} className="btn-primary text-xs">
                      <FileIcon /> Other additions/deductions
                    </button>
                  </div>

                  {showServiceForm && (
                    <div className="mb-4 p-3 border border-gray-200 rounded bg-gray-50">
                      <h4 className="text-sm font-semibold mb-3 capitalize">
                        New {showServiceForm === 'other' ? 'Addition/Deduction' : showServiceForm}
                      </h4>
                      <div className="grid grid-cols-2 gap-3 mb-3">
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">Add/Deduct</label>
                          <select value={serviceForm.add_deduct}
                            onChange={e => setServiceForm(f => ({ ...f, add_deduct: e.target.value }))}
                            className="select-base text-sm">
                            <option>Add</option>
                            <option>Deduct</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">Invoice Amount</label>
                          <input type="number" step="0.01" value={serviceForm.invoice_amount}
                            onChange={e => setServiceForm(f => ({ ...f, invoice_amount: e.target.value }))}
                            className="input-base text-sm" placeholder="0.00" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">Drivers Payable</label>
                          <input type="number" step="0.01" value={serviceForm.drivers_payable}
                            onChange={e => setServiceForm(f => ({ ...f, drivers_payable: e.target.value }))}
                            className="input-base text-sm" placeholder="0.00" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">Notes</label>
                          <input type="text" value={serviceForm.notes}
                            onChange={e => setServiceForm(f => ({ ...f, notes: e.target.value }))}
                            className="input-base text-sm" />
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleAddService(
                            showServiceForm === 'lumper' ? 'Lumper' :
                            showServiceForm === 'detention' ? 'Detention' : 'Other'
                          )}
                          className="btn-primary text-xs"
                        >Save</button>
                        <button onClick={() => setShowServiceForm(null)} className="btn-secondary text-xs">Cancel</button>
                      </div>
                    </div>
                  )}

                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-gray-200">
                        <th className="table-th">ADD/DED</th>
                        <th className="table-th">INVOICE AMOUNT</th>
                        <th className="table-th">DRIVERS PAYABLE</th>
                        <th className="table-th">NOTES</th>
                        <th className="table-th" />
                      </tr>
                    </thead>
                    <tbody>
                      {load.services.length === 0 ? (
                        <tr><td colSpan={5} className="py-8 text-center text-sm text-gray-400">No records</td></tr>
                      ) : (
                        load.services.map(svc => (
                          <tr key={svc.id} className="border-b border-gray-100">
                            <td className="table-td font-medium">{svc.service_type} ({svc.add_deduct})</td>
                            <td className="table-td">{formatCurrency(svc.invoice_amount)}</td>
                            <td className="table-td">{formatCurrency(svc.drivers_payable)}</td>
                            <td className="table-td text-gray-500">{svc.notes || '—'}</td>
                            <td className="table-td">
                              <button onClick={() => handleDeleteService(svc.id)} className="text-red-400 hover:text-red-600 text-xs">Delete</button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Documents Tab */}
              {activeTab === 'documents' && (
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <button className="btn-secondary text-xs opacity-50 cursor-not-allowed" disabled>
                      Merge documents
                    </button>
                    <div className="flex gap-2">
                      <UploadDocBtn label="Upload confirmation" docType="Confirmation" onUpload={handleUpload} />
                      <UploadDocBtn label="Upload BOL" docType="BOL" onUpload={handleUpload} />
                      <UploadDocBtn label="Other Document" docType="Other" onUpload={handleUpload} />
                    </div>
                  </div>

                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-gray-200">
                        <th className="table-th">DATE</th>
                        <th className="table-th">TYPE</th>
                        <th className="table-th">NOTES</th>
                        <th className="table-th" />
                      </tr>
                    </thead>
                    <tbody>
                      {load.documents.length === 0 ? (
                        <tr><td colSpan={4} className="py-8 text-center text-sm text-gray-400">No records</td></tr>
                      ) : (
                        load.documents.map(doc => (
                          <tr key={doc.id} className="border-b border-gray-100">
                            <td className="table-td">{formatDateTime(doc.uploaded_at)}</td>
                            <td className="table-td font-medium">{doc.document_type}</td>
                            <td className="table-td text-gray-500">{doc.original_filename || doc.filename}</td>
                            <td className="table-td">
                              <button onClick={() => handleDeleteDoc(doc.id)} className="text-red-400 hover:text-red-600 text-xs">Delete</button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Billing Tab */}
              {activeTab === 'billing' && (
                <div>
                  {/* Invoice section */}
                  <div className="mb-6">
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <h4 className="font-semibold text-gray-900">Invoice: {load.load_number}</h4>
                        <p className="text-sm text-gray-500">
                          To: {load.broker?.name || '—'}
                          {load.broker?.factoring && load.broker.factoring_company
                            ? ` / ${load.broker.factoring_company}` : ''}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <a
                          href={loadsApi.getInvoicePdfUrl(loadId)}
                          target="_blank"
                          rel="noreferrer"
                          className="btn-secondary text-xs"
                        >
                          <DownloadIcon /> Download as PDF
                        </a>
                        <button className="btn-secondary text-xs">Email</button>
                        <button className="btn-secondary text-xs">Export to QB</button>
                      </div>
                    </div>

                    <table className="w-full border border-gray-200 rounded overflow-hidden">
                      <thead className="bg-brand-600 text-white">
                        <tr>
                          <th className="px-3 py-2 text-left text-xs font-semibold">Date</th>
                          <th className="px-3 py-2 text-left text-xs font-semibold">Description</th>
                          <th className="px-3 py-2 text-right text-xs font-semibold">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        <tr className="bg-white">
                          <td className="table-td">{formatDate(load.load_date)}</td>
                          <td className="table-td text-gray-700">
                            Miles: {pickupLabel} - {deliveryLabel} distance: {load.loaded_miles}mi/{load.empty_miles}mi
                          </td>
                          <td className="table-td text-right font-medium">{formatCurrency(load.rate)}</td>
                        </tr>
                        {load.services.map(svc => (
                          <tr key={svc.id} className="bg-gray-50">
                            <td className="table-td">{formatDate(load.load_date)}</td>
                            <td className="table-td text-gray-700">{svc.service_type} ({svc.add_deduct})</td>
                            <td className="table-td text-right">
                              {svc.add_deduct === 'Deduct' ? '-' : ''}{formatCurrency(svc.invoice_amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="bg-gray-50 font-bold border-t border-gray-300">
                          <td className="table-td" />
                          <td className="table-td text-right">TOTAL:</td>
                          <td className="table-td text-right">{formatCurrency(totalInvoice)}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>

                  {/* Drivers Payable */}
                  <div className="mb-6">
                    <h4 className="font-semibold text-gray-900 mb-3">Drivers Payable</h4>
                    <table className="w-full border border-gray-200 rounded overflow-hidden">
                      <thead className="bg-brand-600 text-white">
                        <tr>
                          <th className="px-3 py-2 text-left text-xs font-semibold">Date</th>
                          <th className="px-3 py-2 text-left text-xs font-semibold">Description</th>
                          <th className="px-3 py-2 text-right text-xs font-semibold">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        <tr className="bg-white">
                          <td className="table-td">{formatDate(load.load_date)}</td>
                          <td className="table-td text-gray-700 text-xs">
                            {load.driver?.name} [{load.driver?.driver_type}] Miles: {pickupLabel} - {deliveryLabel}{' '}
                            distance: {load.loaded_miles}mi/{load.empty_miles}mi rate: {driverPayLoaded}/{driverPayEmpty} per mile
                          </td>
                          <td className="table-td text-right font-medium">{formatCurrency(driversPayable)}</td>
                        </tr>
                      </tbody>
                      <tfoot>
                        <tr className="bg-gray-50 font-bold border-t border-gray-300">
                          <td className="table-td" />
                          <td className="table-td text-right">TOTAL:</td>
                          <td className="table-td text-right">{formatCurrency(driversPayable)}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>

                  {/* Other Payable */}
                  <div>
                    <h4 className="font-semibold text-gray-900 mb-3">Other Payable</h4>
                    <table className="w-full border border-gray-200 rounded overflow-hidden">
                      <thead className="bg-brand-600 text-white">
                        <tr>
                          <th className="px-3 py-2 text-left text-xs font-semibold">Date</th>
                          <th className="px-3 py-2 text-left text-xs font-semibold">Description</th>
                          <th className="px-3 py-2 text-right text-xs font-semibold">Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr><td colSpan={3} className="py-6 text-center text-sm text-gray-400">No records</td></tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* History Tab */}
              {activeTab === 'history' && (
                <div>
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-gray-200">
                        <th className="table-th">DATE</th>
                        <th className="table-th">DESCRIPTION</th>
                        <th className="table-th">AUTHOR</th>
                      </tr>
                    </thead>
                    <tbody>
                      {load.history.length === 0 ? (
                        <tr><td colSpan={3} className="py-8 text-center text-sm text-gray-400">No records</td></tr>
                      ) : (
                        load.history.map(h => (
                          <tr key={h.id} className="border-b border-gray-100 align-top">
                            <td className="table-td whitespace-nowrap text-gray-500 pt-3">{formatDateTime(h.created_at)}</td>
                            <td className="px-3 py-3 text-sm text-gray-700 whitespace-pre-line leading-relaxed">{h.description}</td>
                            <td className="table-td text-gray-600">{h.author || '—'}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end px-6 py-3 border-t border-gray-200 bg-gray-50 rounded-b-lg">
          <button onClick={onClose} className="btn-secondary">
            <XIcon /> Close
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Helper sub-components ────────────────────────────────────────────────────

function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-1">
      <span className="font-medium text-gray-700 whitespace-nowrap min-w-[110px]">{label}</span>
      <span>{children}</span>
    </div>
  )
}

function InlineText({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [editing, setEditing] = useState(false)
  const [val, setVal] = useState(value)
  if (editing) {
    return (
      <span className="flex items-center gap-1">
        <input autoFocus className="input-base text-xs py-0.5 w-28" value={val} onChange={e => setVal(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') onSave(val); if (e.key === 'Escape') setEditing(false) }} />
        <button onClick={() => onSave(val)} className="text-brand-600 text-xs">✓</button>
        <button onClick={() => setEditing(false)} className="text-gray-400 text-xs">✕</button>
      </span>
    )
  }
  return <span className="cursor-pointer" onClick={() => setEditing(true)}>{value || '—'} <EditPencilBtn /></span>
}

function InlineNumber({ value, prefix = '', onSave }: { value: number; prefix?: string; onSave: (v: number) => void }) {
  const [editing, setEditing] = useState(false)
  const [val, setVal] = useState(String(value))
  if (editing) {
    return (
      <span className="flex items-center gap-1">
        <input autoFocus type="number" step="0.01" className="input-base text-xs py-0.5 w-24" value={val}
          onChange={e => setVal(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') onSave(parseFloat(val)); if (e.key === 'Escape') setEditing(false) }} />
        <button onClick={() => onSave(parseFloat(val))} className="text-brand-600 text-xs">✓</button>
        <button onClick={() => setEditing(false)} className="text-gray-400 text-xs">✕</button>
      </span>
    )
  }
  return <span className="cursor-pointer" onClick={() => setEditing(true)}>{prefix}{value.toFixed(2)} <EditPencilBtn /></span>
}

function InlineSelect({ value, options, onSave }: { value: string; options: string[]; onSave: (v: string) => void }) {
  const [editing, setEditing] = useState(false)
  const [val, setVal] = useState(value)
  if (editing) {
    return (
      <span className="flex items-center gap-1">
        <select autoFocus className="select-base text-xs py-0.5 w-36" value={val}
          onChange={e => { setVal(e.target.value); onSave(e.target.value); setEditing(false) }}>
          {options.map(o => <option key={o}>{o}</option>)}
        </select>
        <button onClick={() => setEditing(false)} className="text-gray-400 text-xs">✕</button>
      </span>
    )
  }
  return <span className="cursor-pointer" onClick={() => setEditing(true)}>{value} <EditPencilBtn /></span>
}

function InlineDate({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [editing, setEditing] = useState(false)
  const [val, setVal] = useState(value)
  if (editing) {
    return (
      <span className="flex items-center gap-1">
        <input autoFocus type="date" className="input-base text-xs py-0.5" value={val} onChange={e => setVal(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') onSave(val); if (e.key === 'Escape') setEditing(false) }} />
        <button onClick={() => onSave(val)} className="text-brand-600 text-xs">✓</button>
        <button onClick={() => setEditing(false)} className="text-gray-400 text-xs">✕</button>
      </span>
    )
  }
  const display = value ? new Date(value + 'T00:00:00').toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: '2-digit' }) : '—'
  return <span className="cursor-pointer" onClick={() => setEditing(true)}>{display} <EditPencilBtn /></span>
}

function UploadDocBtn({ label, docType, onUpload }: { label: string; docType: string; onUpload: (t: string, f: File) => void }) {
  return (
    <label className="btn-primary text-xs cursor-pointer">
      <UploadIcon /> {label}
      <input type="file" className="hidden" onChange={e => {
        const f = e.target.files?.[0]
        if (f) { onUpload(docType, f); e.target.value = '' }
      }} />
    </label>
  )
}

function EditPencilBtn() {
  return <span className="inline-block w-3 h-3 text-brand-500 cursor-pointer ml-0.5">✎</span>
}

// ─── Icons ────────────────────────────────────────────────────────────────────
function XIcon() { return <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/></svg> }
function ArrowRightIcon() { return <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3"/></svg> }
function LocationDotIcon({ color }: { color: string }) { return <svg className="w-3.5 h-3.5 flex-shrink-0" viewBox="0 0 24 24" fill={color}><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5S10.62 6.5 12 6.5s2.5 1.12 2.5 2.5S13.38 11.5 12 11.5z"/></svg> }
function MapIcon() { return <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7"/></svg> }
function PlusCircleIcon() { return <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3m0 0v3m0-3h3m-3 0H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z"/></svg> }
function RefreshIcon() { return <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg> }
function SendIcon() { return <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13 9l3 3m0 0l-3 3m3-3H8m13 0a9 9 0 11-18 0 9 9 0 0118 0z"/></svg> }
function FileIcon() { return <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg> }
function DownloadIcon() { return <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/></svg> }
function UploadIcon() { return <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"/></svg> }
function InfoIcon() { return <svg className="w-3.5 h-3.5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg> }
