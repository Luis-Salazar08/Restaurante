import { useMemo, useState } from 'react'
import { Minus, Plus, Trash2 } from 'lucide-react'
import { Input, Select, Textarea } from '../ui/Input'
import { Button } from '../ui/Button'
import { Badge } from '../ui/Badge'
import { ORDER_MODES } from '../../lib/constants'
import { formatCurrency, cn } from '../../lib/utils'

const EMPTY_ITEM = { productId: '', quantity: 1, discount: 0, observations: '', addons: [] }

export function OrderForm({ products = [], tables = [], addons = [], productAddons = [], onSubmit, submitting, onCancel }) {
  const [form, setForm] = useState({
    mode: 'mesa', tableId: '', customerName: '', customerPhone: '',
    discount: 0, observations: '', createTicket: true,
  })
  const [items, setItems] = useState([{ ...EMPTY_ITEM }])
  const [draft, setDraft] = useState({ ...EMPTY_ITEM })
  const [errors, setErrors] = useState({})

  const productMap = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products])
  const addonMap = useMemo(() => Object.fromEntries(addons.map((a) => [a.id, a])), [addons])
  const addonsByProduct = useMemo(() => {
    const map = {}
    productAddons.forEach((link) => {
      if (!map[link.product_id]) map[link.product_id] = []
      if (link.addons) map[link.product_id].push(link.addons)
    })
    return map
  }, [productAddons])

  const totals = useMemo(() => {
    const subtotal = items.reduce((sum, item) => {
      const product = productMap[item.productId]
      if (!product) return sum
      const addonsTotal = item.addons.reduce((acc, selected) =>
        acc + (addonMap[selected.id]?.price || 0) * selected.quantity, 0)
      return sum + (Number(product.price) - Number(item.discount || 0)) * item.quantity + addonsTotal
    }, 0)
    const discount = Number(form.discount || 0)
    return { subtotal, discount, total: Math.max(0, subtotal - discount) }
  }, [items, productMap, addonMap, form.discount])

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  const updateDraft = (key, value) => setDraft((current) => ({ ...current, [key]: value }))

  const toggleDraftAddon = (addonId) => {
    setDraft((current) => {
      const exists = current.addons.find((a) => a.id === addonId)
      return {
        ...current,
        addons: exists
          ? current.addons.filter((a) => a.id !== addonId)
          : [...current.addons, { id: addonId, quantity: 1 }],
      }
    })
  }

  const addItem = () => {
    if (!draft.productId || Number(draft.quantity) <= 0) {
      setErrors((current) => ({ ...current, item: 'Selecciona un producto y una cantidad válida' }))
      return
    }
    const existing = items.findIndex((item) =>
      item.productId === draft.productId && JSON.stringify(item.addons) === JSON.stringify(draft.addons))
    if (existing >= 0) {
      setItems((current) => current.map((item, index) =>
        index === existing ? { ...item, quantity: item.quantity + Number(draft.quantity) } : item))
    } else {
      setItems((current) => [...current, { ...draft, quantity: Number(draft.quantity), discount: Number(draft.discount || 0) }])
    }
    setDraft({ ...EMPTY_ITEM })
    setErrors((current) => ({ ...current, item: '' }))
  }

  const updateItem = (index, key, value) => {
    setItems((current) => current.map((item, i) => (i === index ? { ...item, [key]: value } : item)))
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    const next = {}
    if (!items.length) next.items = 'Agrega al menos un producto'
    if (form.mode === 'mesa' && !form.tableId) next.tableId = 'Selecciona la mesa'
    if (totals.discount > totals.subtotal) next.discount = 'El descuento supera el subtotal'
    setErrors(next)
    if (Object.keys(next).length) return

    onSubmit({
      mode: form.mode,
      tableId: form.mode === 'mesa' ? form.tableId : null,
      customerName: form.customerName,
      customerPhone: form.customerPhone,
      observations: form.observations,
      discount: totals.discount,
      createTicket: form.createTicket,
      items: items.map((item) => ({
        productId: item.productId,
        quantity: Number(item.quantity),
        discount: Number(item.discount || 0),
        observations: item.observations,
        addons: item.addons,
      })),
    })
  }

  const availableAddons = addonsByProduct[draft.productId] || []

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Select id="order-mode" label="Modalidad" value={form.mode}
          onChange={(e) => update('mode', e.target.value)}>
          {ORDER_MODES.map((mode) => <option key={mode.value} value={mode.value}>{mode.label}</option>)}
        </Select>
        {form.mode === 'mesa' ? (
          <Select id="order-table" label="Mesa" value={form.tableId} error={errors.tableId}
            onChange={(e) => update('tableId', e.target.value)}>
            <option value="">Seleccionar mesa…</option>
            {tables.filter((table) => ['disponible', 'ocupada'].includes(table.status)).map((table) => (
              <option key={table.id} value={table.id}>
                {table.code} · {table.seats} sillas · {table.status}
              </option>
            ))}
          </Select>
        ) : (
          <Input id="order-customer" label="Nombre del cliente (opcional)"
            value={form.customerName} onChange={(e) => update('customerName', e.target.value)} />
        )}
        <Input id="order-phone" label="Teléfono / referencia (opcional)"
          value={form.customerPhone} onChange={(e) => update('customerPhone', e.target.value)} />
        <Input id="order-discount" label="Descuento (PEN)" type="number" min="0" step="0.01"
          value={form.discount} error={errors.discount}
          onChange={(e) => update('discount', e.target.value)} />
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
        <p className="mb-3 text-sm font-semibold text-slate-800">Agregar producto</p>
        <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr_auto]">
          <Select id="draft-product" value={draft.productId} onChange={(e) => {
            updateDraft('productId', e.target.value)
            updateDraft('addons', [])
          }}>
            <option value="">Seleccionar producto…</option>
            {products.filter((p) => p.available).map((product) => (
              <option key={product.id} value={product.id}>{product.name} · {formatCurrency(product.price)}</option>
            ))}
          </Select>
          <Input id="draft-qty" type="number" min="1" value={draft.quantity}
            onChange={(e) => updateDraft('quantity', e.target.value)} aria-label="Cantidad" />
          <Input id="draft-discount" type="number" min="0" step="0.01" value={draft.discount}
            onChange={(e) => updateDraft('discount', e.target.value)} aria-label="Descuento" placeholder="Desc." />
          <Button onClick={addItem} icon={Plus}>Agregar</Button>
        </div>

        <Input id="draft-obs" className="mt-3" placeholder="Observación del producto (opcional)"
          value={draft.observations} onChange={(e) => updateDraft('observations', e.target.value)} />

        {availableAddons.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="self-center text-xs font-medium text-slate-500">Complementos:</span>
            {availableAddons.map((addon) => (
              <button
                key={addon.id}
                type="button"
                onClick={() => toggleDraftAddon(addon.id)}
                className={cn(
                  'rounded-full border px-2.5 py-1 text-xs transition',
                  draft.addons.some((a) => a.id === addon.id)
                    ? 'border-brand-300 bg-brand-50 text-brand-700'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100',
                )}
              >
                {addon.name} +{formatCurrency(addon.price)}
              </button>
            ))}
          </div>
        )}
        {errors.item && <p className="mt-2 text-xs text-rose-600">{errors.item}</p>}
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <p className="text-sm font-semibold text-slate-800">Productos del pedido</p>
          {errors.items && <p className="text-xs text-rose-600">{errors.items}</p>}
        </div>
        {items.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
            Aún no hay productos en el pedido
          </div>
        ) : (
          <div className="scroll-thin overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2 text-left">Producto</th>
                  <th className="px-3 py-2 text-center">Cant.</th>
                  <th className="px-3 py-2 text-right">P. unit.</th>
                  <th className="px-3 py-2 text-right">Subtotal</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item, index) => {
                  const product = productMap[item.productId]
                  const addonsTotal = item.addons.reduce((acc, a) => acc + (addonMap[a.id]?.price || 0) * a.quantity, 0)
                  const lineTotal = ((product?.price || 0) - Number(item.discount || 0)) * item.quantity + addonsTotal
                  return (
                    <tr key={`${item.productId}-${index}`}>
                      <td className="px-3 py-2">
                        <p className="font-medium text-slate-800">{product?.name || 'Producto'}</p>
                        {item.addons.length > 0 && (
                          <p className="text-xs text-slate-500">{item.addons.map((a) => addonMap[a.id]?.name).filter(Boolean).join(', ')}</p>
                        )}
                        {item.observations && <p className="text-xs italic text-slate-500">{item.observations}</p>}
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center justify-center gap-1">
                          <button type="button" className="rounded p-1 hover:bg-slate-100"
                            onClick={() => updateItem(index, 'quantity', Math.max(1, item.quantity - 1))} aria-label="Reducir">
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-6 text-center font-medium">{item.quantity}</span>
                          <button type="button" className="rounded p-1 hover:bg-slate-100"
                            onClick={() => updateItem(index, 'quantity', item.quantity + 1)} aria-label="Aumentar">
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{formatCurrency(product?.price)}</td>
                      <td className="px-3 py-2 text-right font-medium tabular-nums">{formatCurrency(lineTotal)}</td>
                      <td className="px-3 py-2 text-right">
                        <button type="button" className="rounded p-1 text-rose-500 hover:bg-rose-50"
                          onClick={() => setItems((current) => current.filter((_, i) => i !== index))} aria-label="Eliminar producto">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Textarea id="order-observations" label="Observaciones generales (opcional)" rows={2}
        placeholder="Ej. Sin cebolla, entregar en recepción"
        value={form.observations} onChange={(e) => update('observations', e.target.value)} />

      <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-brand-600"
          checked={form.createTicket} onChange={(e) => update('createTicket', e.target.checked)} />
        Generar turno en la cola automáticamente
      </label>

      <div className="flex flex-col gap-3 rounded-xl bg-slate-900 p-4 text-white sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-4 text-sm">
          <span>Subtotal: <strong className="tabular-nums">{formatCurrency(totals.subtotal)}</strong></span>
          <span>Descuento: <strong className="tabular-nums">{formatCurrency(totals.discount)}</strong></span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-slate-300">Total</span>
          <Badge tone="brand" className="bg-white/10 text-base text-white ring-white/20">
            {formatCurrency(totals.total)}
          </Badge>
        </div>
      </div>

      <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
        <Button variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" loading={submitting}>Registrar pedido</Button>
      </div>
    </form>
  )
}
