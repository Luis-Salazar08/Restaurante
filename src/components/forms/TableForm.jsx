import { useState } from 'react'
import { Input, Select } from '../ui/Input'
import { Button } from '../ui/Button'
import { TABLE_STATUSES } from '../../lib/constants'

const EMPTY = { code: '', seats: 2, location: '', status: 'disponible' }

export function TableForm({ initial, onSubmit, submitting, onCancel }) {
  const [form, setForm] = useState({ ...EMPTY, ...initial })
  const [errors, setErrors] = useState({})
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }))

  const handleSubmit = (event) => {
    event.preventDefault()
    const next = {}
    if (!form.code?.trim()) next.code = 'El código es obligatorio'
    if (!Number(form.seats) || Number(form.seats) < 1) next.seats = 'Debe tener al menos 1 silla'
    setErrors(next)
    if (Object.keys(next).length) return
    onSubmit({
      code: form.code.trim().toUpperCase(),
      seats: Number(form.seats),
      location: form.location?.trim() || null,
      status: form.status,
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input id="table-code" label="Código de mesa" required placeholder="M-01"
          value={form.code} error={errors.code} onChange={(e) => update('code', e.target.value)} />
        <Input id="table-seats" label="Número de sillas" type="number" min="1" required
          value={form.seats} error={errors.seats} onChange={(e) => update('seats', e.target.value)} />
      </div>
      <Input id="table-location" label="Ubicación (opcional)" placeholder="Ej. Salón principal, terraza"
        value={form.location || ''} onChange={(e) => update('location', e.target.value)} />
      <Select id="table-status" label="Estado" value={form.status}
        onChange={(e) => update('status', e.target.value)}>
        {TABLE_STATUSES.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
      </Select>
      <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
        <Button variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" loading={submitting}>Guardar mesa</Button>
      </div>
    </form>
  )
}
