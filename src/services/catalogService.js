import { supabase, STORAGE_BUCKET } from '../lib/supabase'
import { getErrorMessage } from '../lib/utils'

const IMAGE_URL_MARKER = `/storage/v1/object/public/${STORAGE_BUCKET}/`

export async function listCategories() {
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('name')
  if (error) throw error
  return data
}

export async function createCategory(payload) {
  const { data, error } = await supabase
    .from('categories')
    .insert(payload)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function updateCategory(id, payload) {
  const { data, error } = await supabase
    .from('categories')
    .update(payload)
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function deleteCategory(id) {
  const { error } = await supabase.from('categories').delete().eq('id', id)
  if (error) throw error
}

export async function listAddons() {
  const { data, error } = await supabase.from('addons').select('*').order('name')
  if (error) throw error
  return data
}

export async function createAddon(payload) {
  const { data, error } = await supabase.from('addons').insert(payload).select().single()
  if (error) throw error
  return data
}

export async function updateAddon(id, payload) {
  const { data, error } = await supabase.from('addons').update(payload).eq('id', id).select().single()
  if (error) throw error
  return data
}

export async function deleteAddon(id) {
  const { error } = await supabase.from('addons').delete().eq('id', id)
  if (error) throw error
}

export async function listProducts() {
  const { data, error } = await supabase
    .from('products')
    .select('*, categories(name)')
    .order('name')
  if (error) throw error
  return data
}

export async function listProductAddons() {
  const { data, error } = await supabase
    .from('product_addons')
    .select('product_id, addon_id, addons(id, name, price)')
  if (error) throw error
  return data
}

export async function uploadProductImage(file) {
  const extension = file.name.split('.').pop()?.toLowerCase() || 'jpg'
  const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`
  const { error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false })
  if (error) throw new Error(getErrorMessage(error))
  const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path)
  return data.publicUrl
}

export async function deleteProductImage(url) {
  if (!url?.includes(IMAGE_URL_MARKER)) return
  const path = url.split(IMAGE_URL_MARKER)[1]
  if (!path) return
  await supabase.storage.from(STORAGE_BUCKET).remove([path])
}

export async function createProduct(payload, addonIds = [], imageFile = null) {
  const imageUrl = imageFile ? await uploadProductImage(imageFile) : payload.image_url || null
  const { image_url: _ignored, ...attributes } = payload
  const { data: product, error } = await supabase
    .from('products')
    .insert({ ...attributes, image_url: imageUrl })
    .select()
    .single()
  if (error) throw error

  if (addonIds.length) {
    const { error: linkError } = await supabase
      .from('product_addons')
      .insert(addonIds.map((addonId) => ({ product_id: product.id, addon_id: addonId })))
    if (linkError) throw linkError
  }
  return product
}

export async function updateProduct(id, payload, addonIds = [], imageFile = null, previousUrl = null) {
  const imageUrl = imageFile ? await uploadProductImage(imageFile) : payload.image_url
  const { image_url: _ignored, ...attributes } = payload
  const { data: product, error } = await supabase
    .from('products')
    .update({ ...attributes, image_url: imageUrl })
    .eq('id', id)
    .select()
    .single()
  if (error) throw error

  const { error: deleteLinksError } = await supabase
    .from('product_addons')
    .delete()
    .eq('product_id', id)
  if (deleteLinksError) throw deleteLinksError

  if (addonIds.length) {
    const { error: linkError } = await supabase
      .from('product_addons')
      .insert(addonIds.map((addonId) => ({ product_id: id, addon_id: addonId })))
    if (linkError) throw linkError
  }

  if (imageFile && previousUrl && previousUrl !== imageUrl) {
    await deleteProductImage(previousUrl)
  }
  return product
}

export async function deleteProduct(id, imageUrl) {
  const { error } = await supabase.from('products').delete().eq('id', id)
  if (error) throw error
  if (imageUrl) await deleteProductImage(imageUrl)
}

export async function toggleProductAvailability(id, available) {
  const { data, error } = await supabase
    .from('products')
    .update({ available })
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}
