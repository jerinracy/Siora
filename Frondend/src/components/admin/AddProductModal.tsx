import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { ImageIcon, Layers, Pencil, Plus, Trash2, Upload, Video, X } from 'lucide-react'
import { BrandService } from '../../api/services/BrandService'
import { CategoryService } from '../../api/services/CategoryService'
import { CollectionService } from '../../api/services/CollectionService'
import { MediaService } from '../../api/services/MediaService'
import { VariantService } from '../../api/services/VariantService'
import { resolveMediaUrl } from '../../api/utils/mediaUrl'
import { RichTextEditor } from './RichTextEditor'
import { VariantModal } from './VariantModal'
import { SmartImage } from '../ui/SmartImage'
import { hasRichTextContent } from '../../utils/richText'
import { formatCurrency } from '../../utils/format'
import type { Brand, Category, Collection, ID, Product, ProductVariant } from '../../types/models'

export type ProductStatus = 'In Stock' | 'Out Of Stock'
export type MediaType = 'image' | 'video'

export interface MediaItem {
  id: string
  file?: File
  previewUrl: string
  mediaType: MediaType
  name: string
}

export interface AddProductFormValues {
  title: string
  slug: string
  description: string
  brandId: string
  categoryId: string
  collectionIds: string[]
  basePrice: string
  sellingPrice: string
  quantity: string
  status: ProductStatus
  isActive: boolean
  isFeatured: boolean
  mediaType: MediaType
  mediaItems: MediaItem[]
}

interface AddProductModalProps {
  open: boolean
  onClose: () => void
  onSubmit: (product: Product) => void | Promise<void>
  existingProducts: Product[]
  product?: Product | null
}

const emptyForm: AddProductFormValues = {
  title: '',
  slug: '',
  description: '',
  brandId: '',
  categoryId: '',
  collectionIds: [],
  basePrice: '',
  sellingPrice: '',
  quantity: '',
  status: 'In Stock',
  isActive: true,
  isFeatured: false,
  mediaType: 'image',
  mediaItems: [],
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

function parseId(value: string): number | undefined {
  if (!value) return undefined
  const parsed = Number(value)
  return Number.isInteger(parsed) ? parsed : undefined
}

function inferMediaType(url: string): MediaType {
  return /\.(mp4|webm|mov)(\?|$)/i.test(url) ? 'video' : 'image'
}

function isImageFile(file: File) {
  return file.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|svg|avif)$/i.test(file.name)
}

function isVideoFile(file: File) {
  return file.type.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(file.name)
}

function revokeMediaItems(items: MediaItem[]) {
  items.forEach((item) => {
    if (item.previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(item.previewUrl)
    }
  })
}

function productToFormValues(product: Product): AddProductFormValues {
  const gallery = product.gallery.length > 0 ? product.gallery : [product.imageUrl]

  return {
    title: product.name,
    slug: product.slug,
    description: product.description ?? '',
    brandId: product.brandId !== undefined ? String(product.brandId) : '',
    categoryId: product.categoryId !== undefined ? String(product.categoryId) : '',
    collectionIds: (product.collectionIds ?? []).map(String),
    basePrice: String(product.compareAtPrice ?? product.price),
    sellingPrice: String(product.price),
    quantity: String(product.stock),
    status: product.stock === 0 ? 'Out Of Stock' : 'In Stock',
    isActive: product.isActive !== false,
    isFeatured: Boolean(product.isFeatured),
    mediaType: 'image',
    mediaItems: gallery.map((url, index) => ({
      id: `existing-${product.id}-${index}`,
      previewUrl: url,
      mediaType: inferMediaType(url),
      name: decodeURIComponent(url.split('/').pop()?.split('?')[0] ?? `Media ${index + 1}`),
    })),
  }
}

async function persistMediaItems(items: MediaItem[]) {
  return Promise.all(
    items.map((item) => (item.file ? MediaService.upload(item.file, 'products') : item.previewUrl)),
  )
}

function buildProduct(
  values: AddProductFormValues,
  existingProducts: Product[],
  brands: Brand[],
  categories: Category[],
  selectedCollections: Collection[],
  gallery: string[],
  editingProduct?: Product | null,
): Product {
  const nextId = existingProducts.reduce<number>((max, product) => {
    const numericId = typeof product.id === 'number' ? product.id : Number(product.id)
    return Number.isFinite(numericId) ? Math.max(max, numericId) : max
  }, 0) + 1

  const quantity = values.status === 'Out Of Stock' ? 0 : Number(values.quantity)
  const sellingPrice = Number(values.sellingPrice)
  const basePrice = Number(values.basePrice)
  const firstImageIndex = values.mediaItems.findIndex((item) => item.mediaType === 'image')
  const imageUrl = firstImageIndex >= 0 ? gallery[firstImageIndex] : editingProduct?.imageUrl ?? ''
  const trimmedTitle = values.title.trim()
  const trimmedSlug = values.slug.trim()
  const selectedBrand = brands.find((brand) => String(brand.id) === values.brandId)
  const selectedCategory = categories.find((category) => String(category.id) === values.categoryId)
  const slug = trimmedSlug
    ? slugify(trimmedSlug)
    : editingProduct && editingProduct.name === trimmedTitle
      ? editingProduct.slug
      : slugify(trimmedTitle)

  return {
    id: editingProduct?.id ?? nextId,
    slug,
    name: trimmedTitle,
    brand: selectedBrand?.name ?? editingProduct?.brand ?? '',
    brandId: parseId(values.brandId),
    category: selectedCategory?.name ?? editingProduct?.category ?? '',
    categoryId: parseId(values.categoryId),
    collectionIds: selectedCollections.map((collection) => collection.id),
    collections: selectedCollections,
    isActive: values.isActive,
    isFeatured: values.isFeatured,
    price: sellingPrice,
    compareAtPrice: basePrice > sellingPrice ? basePrice : undefined,
    imageUrl,
    gallery: gallery.length > 0 ? gallery : editingProduct?.gallery ?? [],
    gender: editingProduct?.gender ?? 'Unisex',
    concentration: selectedCategory?.name ?? editingProduct?.concentration ?? '',
    rating: editingProduct?.rating ?? 0,
    reviewCount: editingProduct?.reviewCount ?? 0,
    stock: quantity,
    // Markup-only content (`<p></p>`, `&nbsp;`) counts as an empty description.
    description: hasRichTextContent(values.description) ? values.description.trim() : '',
    notes: editingProduct?.notes ?? { top: [], heart: [], base: [] },
    sizes: editingProduct?.sizes ?? ['50ml', '100ml'],
  }
}

const fieldClassName =
  'w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:bg-white dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-700 dark:focus:bg-slate-900'

export function AddProductModal({ open, onClose, onSubmit, existingProducts, product }: AddProductModalProps) {
  const [form, setForm] = useState<AddProductFormValues>(emptyForm)
  const [categories, setCategories] = useState<Category[]>([])
  const [collections, setCollections] = useState<Collection[]>([])
  const [brands, setBrands] = useState<Brand[]>([])
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const isEditing = product != null

  const [productVariants, setProductVariants] = useState<ProductVariant[]>(product?.variants ?? [])
  const [variantModalOpen, setVariantModalOpen] = useState(false)
  const [editingVariant, setEditingVariant] = useState<ProductVariant | null>(null)

  const visibleMediaItems = useMemo(
    () => form.mediaItems.filter((item) => item.mediaType === form.mediaType),
    [form.mediaItems, form.mediaType]
  )

  useEffect(() => {
    if (!open) return

    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }

    document.addEventListener('keydown', handleEscape)
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', handleEscape)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  useEffect(() => {
    if (!open) return
    queueMicrotask(() => {
      setForm(product ? productToFormValues(product) : emptyForm)
      setError(null)
    })
    if (product?.id) {
      VariantService.getByProduct(product.id)
        .then(setProductVariants)
        .catch(() => setProductVariants(product.variants ?? []))
    } else {
      setProductVariants([])
    }
  }, [open, product])

  const handleVariantSubmit = async (variantData: Partial<ProductVariant>, productId: ID) => {
    if (editingVariant) {
      const updated = await VariantService.update(editingVariant.id, variantData)
      setProductVariants((prev) => prev.map((v) => (v.id === updated.id ? updated : v)))
    } else {
      const created = await VariantService.create(productId, variantData)
      setProductVariants((prev) => [...prev, created])
    }
  }

  const handleDeleteVariant = async (variantId: ID) => {
    await VariantService.delete(variantId)
    setProductVariants((prev) => prev.filter((v) => v.id !== variantId))
  }

  useEffect(() => {
    if (!open) return

    let cancelled = false
    Promise.all([CategoryService.getAll(), BrandService.getAll(), CollectionService.getAll()])
      .then(([loadedCategories, loadedBrands, loadedCollections]) => {
        if (cancelled) return
        setCategories(loadedCategories)
        setBrands(loadedBrands)
        setCollections(loadedCollections)
        setForm((current) => ({
          ...current,
          brandId:
            current.brandId ||
            String(
              (product
                ? loadedBrands.find((brand) => brand.name === product.brand)?.id
                : loadedBrands[0]?.id) ?? ''
            ),
          categoryId:
            current.categoryId ||
            String(
              (product
                ? loadedCategories.find((category) => category.name === product.category)?.id
                : loadedCategories[0]?.id) ?? ''
            ),
        }))
      })
      .catch((loadError) => {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : 'Brands, categories, and collections could not be loaded.')
        }
      })

    return () => {
      cancelled = true
    }
  }, [open, product])

  useEffect(() => {
    if (open) return

    queueMicrotask(() => {
      setForm((current) => {
        revokeMediaItems(current.mediaItems)
        return emptyForm
      })
      setError(null)
    })
  }, [open])

  const updateForm = (patch: Partial<AddProductFormValues>) => {
    setForm((current) => ({ ...current, ...patch }))
    setError(null)
  }

  const handleMediaTypeChange = (mediaType: MediaType) => {
    updateForm({ mediaType })
  }

  const handleFilesChange = (files: FileList | null) => {
    if (!files || files.length === 0) return

    const selectedFiles = Array.from(files)
    const invalidFiles: string[] = []
    const newItems: MediaItem[] = []

    selectedFiles.forEach((file, index) => {
      const isImage = isImageFile(file)
      const isVideo = isVideoFile(file)

      if (form.mediaType === 'image' && !isImage) {
        invalidFiles.push(file.name)
        return
      }

      if (form.mediaType === 'video' && !isVideo) {
        invalidFiles.push(file.name)
        return
      }

      newItems.push({
        id: `${Date.now()}-${index}-${file.name}`,
        file,
        previewUrl: URL.createObjectURL(file),
        mediaType: form.mediaType,
        name: file.name,
      })
    })

    if (invalidFiles.length > 0) {
      setError(
        form.mediaType === 'image'
          ? `Skipped non-image files: ${invalidFiles.join(', ')}`
          : `Skipped non-video files: ${invalidFiles.join(', ')}`
      )
    } else {
      setError(null)
    }

    if (newItems.length > 0) {
      setForm((current) => ({
        ...current,
        mediaItems: [...current.mediaItems, ...newItems],
      }))
    }
  }

  const handleRemoveMedia = (id: string) => {
    setForm((current) => {
      const itemToRemove = current.mediaItems.find((item) => item.id === id)
      if (itemToRemove?.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(itemToRemove.previewUrl)
      }
      return {
        ...current,
        mediaItems: current.mediaItems.filter((item) => item.id !== id),
      }
    })
    setError(null)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!form.title.trim()) {
      setError('Title is required.')
      return
    }

    if (!form.basePrice || Number(form.basePrice) <= 0) {
      setError('Enter a valid base price.')
      return
    }

    if (!form.sellingPrice || Number(form.sellingPrice) <= 0) {
      setError('Enter a valid selling price.')
      return
    }

    if (form.status !== 'Out Of Stock' && (!form.quantity || Number(form.quantity) < 0)) {
      setError('Enter a valid quantity.')
      return
    }

    if (!product && !form.mediaItems.some((item) => item.mediaType === 'image')) {
      setError('Upload at least one product image.')
      return
    }

    setIsSubmitting(true)
    try {
      const gallery = await persistMediaItems(form.mediaItems)
      await onSubmit(buildProduct(form, existingProducts, brands, categories, collections.filter((collection) => form.collectionIds.includes(String(collection.id))), gallery, product))
      onClose()
    } catch (submitError: unknown) {
      const responseDetail = (submitError as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail
      const message =
        typeof responseDetail === 'string'
          ? responseDetail
          : Array.isArray(responseDetail) && responseDetail.length > 0
            ? responseDetail
                .map((detail) => {
                  if (typeof detail === 'object' && detail !== null && 'msg' in detail) {
                    const detailMessage = (detail as { msg?: unknown }).msg
                    return typeof detailMessage === 'string' ? detailMessage : JSON.stringify(detail)
                  }
                  return JSON.stringify(detail) ?? String(detail)
                })
                .join(', ')
            : submitError instanceof Error
              ? submitError.message
              : 'Product could not be saved.'
      setError(message)
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close dialog"
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-product-title"
        className="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-[32px] border border-slate-300 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-950"
      >
        <div className="flex items-start justify-between border-b border-slate-300 px-6 py-5 dark:border-slate-800 sm:px-8">
          <div>
            <p className="text-sm uppercase tracking-[0.35em] text-slate-600 dark:text-slate-400">
              {isEditing ? 'Edit product' : 'New product'}
            </p>
            <h2 id="add-product-title" className="mt-2 text-2xl font-semibold tracking-tight text-slate-950 dark:text-slate-100">
              {isEditing ? 'Update product' : 'Add product'}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-200 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-6 sm:px-8">
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Name</span>
              <input
                className={fieldClassName}
                placeholder="Product name"
                value={form.title}
                onChange={(event) => updateForm({ title: event.target.value })}
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Slug</span>
              <input
                className={fieldClassName}
                placeholder="Automatically generated from the name"
                value={form.slug}
                onChange={(event) => updateForm({ slug: event.target.value })}
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Brand</span>
              <select
                className={fieldClassName}
                value={form.brandId}
                onChange={(event) => updateForm({ brandId: event.target.value })}
              >
                <option value="">Unassigned</option>
                {brands.map((brand) => (
                  <option key={brand.id} value={String(brand.id)}>
                    {brand.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Category</span>
              <select
                className={fieldClassName}
                value={form.categoryId}
                onChange={(event) => updateForm({ categoryId: event.target.value })}
              >
                <option value="">Unassigned</option>
                {categories.map((category) => (
                  <option key={category.id} value={String(category.id)}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Collection
              </span>
              {collections.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
                  No collections yet. Create one from Admin &rarr; Collections to group this product for promotions.
                </p>
              ) : (
                <select
                  className={fieldClassName}
                  value={form.collectionIds[0] ?? ''}
                  onChange={(event) =>
                    updateForm({
                      collectionIds: event.target.value ? [event.target.value] : [],
                    })
                  }
                >
                  <option value="">Unassigned</option>
                  {collections.map((collection) => (
                    <option key={collection.id} value={String(collection.id)}>
                      {collection.name}
                      {collection.isActive ? '' : ' (inactive)'}
                    </option>
                  ))}
                </select>
              )}
            </label>

            <div className="block sm:col-span-2">
              <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Description
              </span>
              <RichTextEditor
                onChange={(description) => updateForm({ description })}
                value={form.description}
              />
            </div>

            <label className="block">
              <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Status</span>
              <select
                className={fieldClassName}
                value={form.status}
                onChange={(event) => updateForm({ status: event.target.value as ProductStatus })}
              >
                <option value="In Stock">In Stock</option>
                <option value="Out Of Stock">Out Of Stock</option>
              </select>
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Base price</span>
              <input
                className={fieldClassName}
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                value={form.basePrice}
                onChange={(event) => updateForm({ basePrice: event.target.value })}
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Selling price</span>
              <input
                className={fieldClassName}
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                value={form.sellingPrice}
                onChange={(event) => updateForm({ sellingPrice: event.target.value })}
              />
            </label>

            <label className="block sm:col-span-2">
              <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Quantity</span>
              <input
                className={fieldClassName}
                type="number"
                min="0"
                step="1"
                placeholder="0"
                value={form.quantity}
                disabled={form.status === 'Out Of Stock'}
                onChange={(event) => updateForm({ quantity: event.target.value })}
              />
              {form.status === 'Out Of Stock' && (
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">Quantity is set to 0 when status is Out Of Stock.</p>
              )}
            </label>

            <div className="flex flex-col gap-3 sm:col-span-2 sm:flex-row">
              <label className="flex flex-1 items-center gap-3 rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-slate-300 text-slate-950 focus:ring-slate-400"
                  checked={form.isActive}
                  onChange={(event) => updateForm({ isActive: event.target.checked })}
                />
                <span>Is Active</span>
              </label>
              <label className="flex flex-1 items-center gap-3 rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-slate-300 text-slate-950 focus:ring-slate-400"
                  checked={form.isFeatured}
                  onChange={(event) => updateForm({ isFeatured: event.target.checked })}
                />
                <span>Is Featured</span>
              </label>
            </div>

            {/* Product Variants (50ml, 100ml, 200ml) Section */}
            <div className="sm:col-span-2 rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-900/50">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-slate-200/60 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300">
                    <Layers size={15} />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100">
                      Product Variants &amp; Sizes
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Set up 50ml, 100ml, 200ml or other sizes with individual stock and optional custom descriptions.
                    </p>
                  </div>
                </div>

                {isEditing && product ? (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingVariant(null)
                      setVariantModalOpen(true)
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950"
                  >
                    <Plus size={13} />
                    Add Variant
                  </button>
                ) : null}
              </div>

              {isEditing && product ? (
                productVariants.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-500">
                    No variants created yet for this product.{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setEditingVariant(null)
                        setVariantModalOpen(true)
                      }}
                      className="font-semibold text-slate-900 underline dark:text-slate-100"
                    >
                      Click here to add the first variant (e.g. 50ml).
                    </button>
                  </div>
                ) : (
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200/60 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        <tr>
                          <th className="py-1.5 px-2">Size</th>
                          <th className="py-1.5 px-2">Stock</th>
                          <th className="py-1.5 px-2">Price Override</th>
                          <th className="py-1.5 px-2">Image</th>
                          <th className="py-1.5 px-2">Description</th>
                          <th className="py-1.5 px-2 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                        {productVariants.map((variant) => (
                          <tr key={variant.id} className="hover:bg-slate-100/50 dark:hover:bg-slate-800/30">
                            <td className="py-2 px-2 font-bold text-slate-900 dark:text-slate-100">
                              {variant.name}
                            </td>
                            <td className="py-2 px-2">
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  variant.stock > 0
                                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                    : 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300'
                                }`}
                              >
                                {variant.stock} units
                              </span>
                            </td>
                            <td className="py-2 px-2">
                              {variant.price !== undefined && variant.price !== null ? (
                                formatCurrency(variant.price)
                              ) : (
                                <span className="text-slate-400 italic">Inherits</span>
                              )}
                            </td>
                            <td className="py-2 px-2">
                              {variant.imageUrl ? (
                                <img
                                  src={variant.imageUrl}
                                  alt=""
                                  className="h-6 w-6 rounded object-cover border border-slate-200"
                                />
                              ) : (
                                <span className="text-slate-400 italic">Default</span>
                              )}
                            </td>
                            <td className="py-2 px-2">
                              {variant.description ? (
                                <span className="text-blue-600 font-medium">Custom</span>
                              ) : (
                                <span className="text-slate-400 italic">Default</span>
                              )}
                            </td>
                            <td className="py-2 px-2 text-right">
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingVariant(variant)
                                    setVariantModalOpen(true)
                                  }}
                                  className="p-1 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                                  title="Edit"
                                >
                                  <Pencil size={12} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteVariant(variant.id)}
                                  className="p-1 text-red-500 hover:text-red-700"
                                  title="Delete"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              ) : (
                <div className="py-3 text-xs text-slate-500">
                  Save this new product first, then you can add multiple volume variants (e.g. 50ml, 100ml, 200ml) with separate stock counts and descriptions.
                </div>
              )}
            </div>

            <div className="sm:col-span-2">
              <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Media</span>
              <div className="mb-4 inline-flex rounded-2xl border border-slate-300 bg-slate-50 p-1 dark:border-slate-800 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => handleMediaTypeChange('image')}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition ${
                    form.mediaType === 'image'
                      ? 'bg-white text-slate-950 shadow-sm dark:bg-slate-800 dark:text-slate-100'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <ImageIcon size={16} />
                  Image
                </button>
                <button
                  type="button"
                  onClick={() => handleMediaTypeChange('video')}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition ${
                    form.mediaType === 'video'
                      ? 'bg-white text-slate-950 shadow-sm dark:bg-slate-800 dark:text-slate-100'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Video size={16} />
                  Video
                </button>
              </div>

              <label className="flex cursor-pointer flex-col items-center justify-center rounded-[28px] border border-dashed border-slate-300 bg-slate-50 px-6 py-8 text-center transition hover:border-slate-400 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-slate-600 dark:hover:bg-slate-800">
                <input
                  type="file"
                  multiple
                  accept={form.mediaType === 'image' ? 'image/*' : 'video/*'}
                  className="hidden"
                  onChange={(event) => {
                    handleFilesChange(event.target.files)
                    event.target.value = ''
                  }}
                />
                <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-3xl bg-white text-slate-600 dark:bg-slate-950 dark:text-slate-400">
                  <Upload size={22} />
                </div>
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  {`Upload ${form.mediaType === 'image' ? 'images' : 'videos'}`}
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  {form.mediaType === 'image' ? 'Select one or more PNG, JPG, or WEBP files' : 'Select one or more MP4 or WEBM files'}
                </p>
              </label>

              {visibleMediaItems.length > 0 && (
                <div className="mt-4">
                  <p className="mb-3 text-xs font-medium uppercase tracking-[0.2em] text-slate-600 dark:text-slate-400">
                    Selected {form.mediaType === 'image' ? 'images' : 'videos'} ({visibleMediaItems.length})
                  </p>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {visibleMediaItems.map((item) => (
                      <div key={item.id} className="group relative overflow-hidden rounded-3xl border border-slate-300 bg-slate-50 dark:border-slate-800 dark:bg-slate-900">
                        {item.mediaType === 'image' ? (
                          <SmartImage
                            alt={item.name}
                            className="h-28 w-full"
                            imgClassName="h-full w-full object-cover"
                            src={resolveMediaUrl(item.previewUrl)}
                          />
                        ) : (
                          <video src={resolveMediaUrl(item.previewUrl)} className="h-28 w-full object-cover" muted />
                        )}
                        <button
                          type="button"
                          aria-label={`Remove ${item.name}`}
                          onClick={() => handleRemoveMedia(item.id)}
                          className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-red-600 text-white shadow-lg transition hover:bg-red-700"
                        >
                          <X size={14} />
                        </button>
                        <p className="truncate px-3 py-2 text-xs text-slate-600 dark:text-slate-400">{item.name}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {error && <p className="mt-5 text-sm text-red-600 dark:text-red-400">{error}</p>}

          <div className="mt-8 flex flex-col-reverse gap-3 border-t border-slate-300 pt-6 dark:border-slate-800 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-12 items-center justify-center rounded-3xl border border-slate-300 bg-white px-6 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex h-12 items-center justify-center rounded-3xl bg-slate-950 px-6 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
            >
              {isSubmitting ? 'Saving...' : isEditing ? 'Save changes' : 'Add product'}
            </button>
          </div>
        </form>
      </div>

      {variantModalOpen && (
        <VariantModal
          open={variantModalOpen}
          onClose={() => {
            setVariantModalOpen(false)
            setEditingVariant(null)
          }}
          onSubmit={handleVariantSubmit}
          variant={editingVariant}
          defaultProductId={product?.id}
        />
      )}
    </div>,
    document.body
  )
}
