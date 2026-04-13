import client from './client'

const BASE = '/api/v1/payroll'

export const payrollApi = {
  list: async (params: Record<string, string | number> = {}) => {
    const { data } = await client.get(BASE, { params })
    return data
  },
  get: async (id: number) => {
    const { data } = await client.get(`${BASE}/${id}`)
    return data
  },
  create: async (payload: Record<string, unknown>) => {
    const { data } = await client.post(BASE, payload)
    return data
  },
  update: async (id: number, payload: Record<string, unknown>) => {
    const { data } = await client.put(`${BASE}/${id}`, payload)
    return data
  },
  delete: async (id: number) => { await client.delete(`${BASE}/${id}`) },
  addPayment: async (id: number, payload: Record<string, unknown>) => {
    const { data } = await client.post(`${BASE}/${id}/payments`, payload)
    return data
  },
  addItem: async (id: number, item_type: string, description: string, amount: number) => {
    const { data } = await client.post(`${BASE}/${id}/items`, null, { params: { item_type, description, amount } })
    return data
  },
}

function _clean(p: Record<string, unknown>): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {}
  for (const [k, v] of Object.entries(p)) {
    if (v !== undefined && v !== '' && v !== null) out[k] = v as string | number | boolean
  }
  return out
}

export const reportsApi = {
  totalRevenue: async (p: Record<string, unknown>) => {
    const { data } = await client.get('/api/v1/reports/total-revenue', { params: _clean(p) }); return data
  },
  ratePerMile: async (p: Record<string, unknown>) => {
    const { data } = await client.get('/api/v1/reports/rate-per-mile', { params: _clean(p) }); return data
  },
  revenueByDispatcher: async (p: Record<string, unknown>) => {
    const { data } = await client.get('/api/v1/reports/revenue-by-dispatcher', { params: _clean(p) }); return data
  },
  paymentSummary: async (p: Record<string, unknown>) => {
    const { data } = await client.get('/api/v1/reports/payment-summary', { params: _clean(p) }); return data
  },
  expenses: async (p: Record<string, unknown>) => {
    const { data } = await client.get('/api/v1/reports/expenses', { params: _clean(p) }); return data
  },
  grossProfit: async (p: Record<string, unknown>) => {
    const { data } = await client.get('/api/v1/reports/gross-profit', { params: _clean(p) }); return data
  },
  grossProfitPerLoad: async (p: Record<string, unknown>) => {
    const { data } = await client.get('/api/v1/reports/gross-profit-per-load', { params: _clean(p) }); return data
  },
  profitLoss: async (p: Record<string, unknown>) => {
    const { data } = await client.get('/api/v1/reports/profit-loss', { params: _clean(p) }); return data
  },
}
