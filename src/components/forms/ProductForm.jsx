import { useMemo, useState } from 'react'
import { ImagePlus, X } from 'lucide-react'
import { Input, Select, Textarea } from '../ui/Input'
import { Button } from '../ui/Button'
import { formatCurrency } from '../../lib/utils'

const EMPTY = {
  name: '', description: '', category_id: '', price: '', image_url: '',
  available: true, prep_minutes: 0, is_combo: false,
}

export function ProductForm({ initial, categories = [], addons = [], linkedAddonIds = [], onSubmit, submitting, onCancel }) {
  const [form, setForm] = useState({ ...EMPTY, ...initial })
  const [imageFile, setImageFile] = useState(null)
  const [addonIds, setAddonIds] = useState(linkedAddonIds)
  const [errors, setErrors] = useState({})

  const preview = useMemo(() => {
    if (imageFile) return URL.createObjectURL(imageFile)
    return form.image_url || null
  }, [imageFile, form.image_url])

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }))

  const toggleAddon = (id) => {
    setAddonIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id])
  }

  const validate = () => {
    const next = {}
    if (!form.name?.trim()) next.name = 'El nombre es obligatorio'
    if (!form.price || Number(form.price) < 0) next.price = 'Ingresa un precio válido'
    if (!form.category_id) next.category_id = 'Selecciona una categoría'
    if (Number(form.prep_minutes) < 0) next.prep_minutes = 'No puede ser negativo'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    if (!validate()) return
    onSubmit({
      payload: {
        name: form.name.trim(),
        description: form.description?.trim() || null,
        category_id: form.category_id,
        price: Number(form.price),
        image_url: form.image_url || null,
        available: Boolean(form.available),
        prep_minutes: Number(form.prep_minutes || 0),
        is_combo: Boolean(form.is_combo),
      },
      addonIds,
      imageFile,
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          id="product-name" label="Nombre del producto" required
          placeholder="Ej. Lomo saltado" value={form.name}
          error={errors.name} onChange={(e) => update('name', e.target.value)}
        />
        <Select
          id="product-category" label="Categoría" required value={form.category_id}
          error={errors.category_id} onChange={(e) => update('category_id', e.target.value)}
        >
          <option value="">Seleccionar…</option>
          {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
        </Select>
      </div>

      <Textarea
        id="product-description" label="Descripción" rows={3}
        placeholder="Ingredientes, presentación o notas relevantes"
        value={form.description || ''} onChange={(e) => update('description', e.target.value)}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Input
          id="product-price" label="Precio (PEN)" type="number" step="0.01" min="0" required
          placeholder="0.00" value={form.price} error={errors.price}
          onChange={(e) => update('price', e.target.value)}
        />
        <Input
          id="product-prep" label="Minutos de preparación" type="number" min="0" step="1"
          value={form.prep_minutes} error={errors.prep_minutes}
          onChange={(e) => update('prep_minutes', e.target.value)}
        />
        <Select id="product-available" label="Disponibilidad"
          value={form.available ? 'true' : 'false'}
          onChange={(e) => update('available', e.target.value === 'true')}>
          <option value="true">Disponible</option>
          <option value="false">No disponible</option>
        </Select>
      </div>

      <div>
        <p className="label-base">Imagen del producto</p>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-slate-300 bg-slate-50">
            {preview ? (
              <img src={preview} alt="Vista previa" className="h-full w-full object-cover" />
            ) : (
              <ImagePlus className="h-6 w-6 text-slate-400" />
            )}
          </div>
          <div className="flex-1 space-y-2">
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/avif"
              onChange={(e) => setImageFile(e.target.files?.[0] || null)}
              className="block w-full text-xs text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-medium file:text-slate-700 hover:file:bg-slate-200"
            />
            <Input
              id="product-image-url" label="O pega una URL de imagen" placeholder="https://…"
              value={form.image_url || ''} onChange={(e) => update('image_url', e.target.value)}
            />
            {imageFile && (
              <button type="button" onClick={() => setImageFile(null)} className="inline-flex items-center gap-1 text-xs text-rose-600">
                <X className="h-3.5 w-3.5" /> Quitar archivo seleccionado
              </button>
            )}
          </div>
        </div>
      </div>

      {addons.length > 0 && (
        <div>
          <p className="label-base">Complementos permitidos</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {addons.map((addon) => (
              <label key={addon.id} className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50">
                <span className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-200"
                    checked={addonIds.includes(addon.id)}
                    onChange={() => toggleAddon(addon.id)}
                  />
                  {addon.name}
                </span>
                <span className="text-xs text-slate-500">+{formatCurrency(addon.price)}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-200"
          checked={form.is_combo}
          onChange={(e) => update('is_combo', e.target.checked)}
        />
        Marcar como combo / menú
      </label>

      <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
        <Button variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" loading={submitting}>Guardar producto</Button>
      </div>
    </form>
  )
}
