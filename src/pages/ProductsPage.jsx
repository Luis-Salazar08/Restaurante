import { useCallback, useEffect, useMemo, useState } from 'react'
import { Pencil, Plus, Tag, Trash2, PackagePlus, X } from 'lucide-react'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { Modal } from '../components/ui/Modal'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { DataTable, IconButton } from '../components/ui/DataTable'
import { ErrorState } from '../components/ui/Feedback'
import { Input } from '../components/ui/Input'
import { ProductForm } from '../components/forms/ProductForm'
import { useToast } from '../context/ToastContext'
import { useRealtime } from '../hooks/useRealtime'
import {
  listProducts, listCategories, listAddons, listProductAddons,
  createProduct, updateProduct, deleteProduct, toggleProductAvailability,
  createCategory, updateCategory, deleteCategory, createAddon, updateAddon, deleteAddon,
} from '../services/catalogService'
import { formatCurrency, getErrorMessage } from '../lib/utils'

export function ProductsPage() {
  const toast = useToast()
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [addons, setAddons] = useState([])
  const [productAddons, setProductAddons] = useState([])
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [productModal, setProductModal] = useState({ open: false, item: null })
  const [categoryModal, setCategoryModal] = useState({ open: false, item: null, name: '' })
  const [addonModal, setAddonModal] = useState(false)
  const [addonForm, setAddonForm] = useState({ name: '', price: '' })
  const [deleting, setDeleting] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const load = useCallback(async () => {
    try {
      const [p, c, a, pa] = await Promise.all([
        listProducts(), listCategories(), listAddons(), listProductAddons(),
      ])
      setProducts(p)
      setCategories(c)
      setAddons(a)
      setProductAddons(pa)
      setError('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])
  useRealtime({ table: 'products', event: '*', channelName: 'products-page', onChange: () => load() })
  useRealtime({ table: 'product_addons', event: '*', channelName: 'product-addons-page', onChange: () => load() })

  const linkedByProduct = useMemo(() => {
    const map = {}
    productAddons.forEach((link) => {
      if (!map[link.product_id]) map[link.product_id] = []
      if (link.addons) map[link.product_id].push(link.addons)
    })
    return map
  }, [productAddons])

  const rows = useMemo(() => products.map((product) => ({
    ...product,
    categoryName: product.categories?.name || 'Sin categoría',
    addonNames: (linkedByProduct[product.id] || []).map((a) => a.name).join(', '),
  })), [products, linkedByProduct])

  const filtered = rows.filter((row) =>
    (categoryFilter === 'all' || row.category_id === categoryFilter)
    && (!search || `${row.name} ${row.description || ''} ${row.addonNames}`.toLowerCase().includes(search.toLowerCase())))

  const handleSaveProduct = async ({ payload, addonIds, imageFile }) => {
    setSubmitting(true)
    try {
      if (productModal.item) {
        await updateProduct(productModal.item.id, payload, addonIds, imageFile, productModal.item.image_url)
        toast.success('Producto actualizado')
      } else {
        await createProduct(payload, addonIds, imageFile)
        toast.success('Producto creado')
      }
      setProductModal({ open: false, item: null })
      await load()
    } catch (err) {
      toast.error(getErrorMessage(err), 'No se pudo guardar')
    } finally {
      setSubmitting(false)
    }
  }

  const handleToggle = async (product) => {
    try {
      await toggleProductAvailability(product.id, !product.available)
      setProducts((current) => current.map((p) => (p.id === product.id ? { ...p, available: !p.available } : p)))
      toast.success(product.available ? 'Producto desactivado' : 'Producto activado')
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleDelete = async () => {
    if (!deleting) return
    setSubmitting(true)
    try {
      await deleteProduct(deleting.id, deleting.image_url)
      toast.success('Producto eliminado')
      setDeleting(null)
      await load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleSaveCategory = async (event) => {
    event.preventDefault()
    if (!categoryModal.name.trim()) return
    setSubmitting(true)
    try {
      if (categoryModal.item) {
        await updateCategory(categoryModal.item.id, { name: categoryModal.name.trim() })
      } else {
        await createCategory({ name: categoryModal.name.trim() })
      }
      toast.success('Categoría guardada')
      setCategoryModal({ open: false, item: null, name: '' })
      await load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteCategory = async (category) => {
    try {
      await deleteCategory(category.id)
      setCategoryFilter('all')
      toast.success('Categoría eliminada')
      await load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleSaveAddon = async (event) => {
    event.preventDefault()
    if (!addonForm.name.trim() || Number(addonForm.price) < 0) return
    setSubmitting(true)
    try {
      if (addonForm.id) await updateAddon(addonForm.id, { name: addonForm.name.trim(), price: Number(addonForm.price) })
      else await createAddon({ name: addonForm.name.trim(), price: Number(addonForm.price) })
      toast.success('Complemento guardado')
      setAddonModal(false)
      setAddonForm({ name: '', price: '' })
      await load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteAddon = async (addon) => {
    try {
      await deleteAddon(addon.id)
      toast.success('Complemento eliminado')
      await load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const columns = [
    {
      key: 'image', label: '', cellClassName: 'w-14',
      render: (row) => row.image_url ? (
        <img src={row.image_url} alt="" className="h-10 w-10 rounded-lg object-cover" />
      ) : <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-400">·</div>,
    },
    { key: 'name', label: 'Producto', render: (row) => (
      <div>
        <p className="font-medium text-slate-800">{row.name}</p>
        <p className="max-w-xs truncate text-xs text-slate-500">{row.description || 'Sin descripción'}</p>
      </div>
    ) },
    { key: 'category', label: 'Categoría', render: (row) => <Badge tone="slate">{row.categoryName}</Badge> },
    { key: 'price', label: 'Precio', render: (row) => <span className="font-medium tabular-nums">{formatCurrency(row.price)}</span> },
    { key: 'available', label: 'Estado', render: (row) => (
      <button onClick={() => handleToggle(row)} title="Cambiar disponibilidad">
        <Badge tone={row.available ? 'emerald' : 'rose'} dot>{row.available ? 'Disponible' : 'Inactivo'}</Badge>
      </button>
    ) },
    { key: 'addons', label: 'Complementos', render: (row) => <span className="text-xs text-slate-500">{row.addonNames || '—'}</span> },
    {
      key: 'actions', label: '', cellClassName: 'text-right',
      render: (row) => (
        <div className="flex justify-end gap-1">
          <IconButton icon={Pencil} label="Editar" onClick={() => setProductModal({ open: true, item: row })} />
          <IconButton icon={Trash2} label="Eliminar" className="text-rose-500" onClick={() => setDeleting(row)} />
        </div>
      ),
    },
  ]

  if (error && products.length === 0) return <ErrorState message={error} onRetry={load} />

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Productos y menú</h1>
          <p className="mt-1 text-sm text-slate-500">Administra tu carta, categorías y complementos.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" icon={Tag} onClick={() => setCategoryModal({ open: true, item: null, name: '' })}>Categorías</Button>
          <Button variant="secondary" icon={PackagePlus} onClick={() => { setAddonModal(true); setAddonForm({ name: '', price: '' }) }}>Complementos</Button>
          <Button icon={Plus} onClick={() => setProductModal({ open: true, item: null })}>Nuevo producto</Button>
        </div>
      </header>

      <Card>
        <DataTable
          columns={columns}
          data={filtered}
          loading={loading}
          search={search}
          onSearchChange={setSearch}
          placeholder="Buscar producto o complemento…"
          emptyText="No hay productos registrados"
          emptyDescription="Crea tu primer producto para comenzar a armar el menú."
          actions={
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="input-base w-auto" aria-label="Filtrar por categoría">
              <option value="all">Todas las categorías</option>
              {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
          }
        />
      </Card>

      <Modal
        open={productModal.open}
        onClose={() => setProductModal({ open: false, item: null })}
        title={productModal.item ? 'Editar producto' : 'Nuevo producto'}
        description="Completa la información que aparecerá en el menú y en los pedidos."
        size="lg"
      >
        <ProductForm
          key={productModal.item?.id || 'new'}
          initial={productModal.item}
          categories={categories}
          addons={addons}
          linkedAddonIds={productModal.item ? (linkedByProduct[productModal.item.id] || []).map((a) => a.id) : []}
          submitting={submitting}
          onCancel={() => setProductModal({ open: false, item: null })}
          onSubmit={handleSaveProduct}
        />
      </Modal>

      <Modal
        open={categoryModal.open}
        onClose={() => setCategoryModal({ open: false, item: null, name: '' })}
        title="Categorías"
        size="sm"
      >
        <form onSubmit={handleSaveCategory} className="space-y-4">
          <div className="flex gap-2">
            <Input id="category-name" label="Nombre de categoría" required
              value={categoryModal.name}
              onChange={(e) => setCategoryModal((c) => ({ ...c, name: e.target.value }))} />
          </div>
          <div className="space-y-2">
            {categories.map((category) => (
              <div key={category.id} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2">
                <button type="button" className="text-sm font-medium hover:text-brand-600"
                  onClick={() => setCategoryModal({ open: true, item: category, name: category.name })}>
                  {category.name}
                </button>
                <button type="button" className="text-xs text-rose-500" onClick={() => handleDeleteCategory(category)}>Eliminar</button>
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button variant="secondary" type="button" onClick={() => setCategoryModal({ open: false, item: null, name: '' })}>Cerrar</Button>
            <Button type="submit" loading={submitting}>{categoryModal.item ? 'Actualizar' : 'Crear'}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={addonModal} onClose={() => setAddonModal(false)} title="Complementos" size="md">
        <form onSubmit={handleSaveAddon} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input id="addon-name" label="Nombre" required value={addonForm.name}
              onChange={(e) => setAddonForm({ ...addonForm, name: e.target.value })} />
            <Input id="addon-price" label="Precio (PEN)" type="number" min="0" step="0.01" required
              value={addonForm.price} onChange={(e) => setAddonForm({ ...addonForm, price: e.target.value })} />
          </div>
          <div className="flex justify-end"><Button type="submit" loading={submitting} icon={Plus}>Guardar complemento</Button></div>
          <div className="space-y-2 border-t border-slate-100 pt-4">
            {addons.length === 0 && <p className="text-sm text-slate-500">No hay complementos registrados.</p>}
            {addons.map((addon) => (
              <div key={addon.id} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2">
                <button type="button" className="text-sm font-medium" onClick={() => setAddonForm({ id: addon.id, name: addon.name, price: addon.price })}>
                  {addon.name} · {formatCurrency(addon.price)}
                </button>
                <button type="button" className="text-rose-500" onClick={() => handleDeleteAddon(addon)} aria-label="Eliminar complemento">
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="Eliminar producto"
        message={`¿Eliminar "${deleting?.name || ''}"? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        loading={submitting}
      />
    </div>
  )
}
