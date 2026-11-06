import type { Coupon } from '../components/admin/AddCouponModal'
import type { AccountProfile } from './services/AccountService'
import type { Review, ReviewPayload } from './services/ReviewService'
import type { AuthResponse } from './services/AuthService'
import type { DashboardSummary } from './services/DashboardService'
import { resolveMediaUrl } from './utils/mediaUrl'
import { formatCurrency } from '../utils/format'
import { displayOrderStatus } from '../utils/orderStatus'
import type {
  Brand,
  Cart,
  CartItem,
  Category,
  Collection,
  Customer,
  DashboardMetric,
  DeliveryArea,
  DeliveryCharges,
  HeroSlide,
  HomePageContent,
  ID,
  Order,
  OrderItem,
  Payment,
  Product,
  ProductVariant,
  SavedAddress,
  SavedAddressInput,
  User,
} from '../types/models'

const BRAND_ACCENTS = [
  'from-amber-500 to-yellow-600',
  'from-slate-600 to-slate-800',
  'from-rose-400 to-pink-600',
  'from-teal-400 to-cyan-600',
  'from-purple-500 to-indigo-600',
]
const BRAND_DEFAULT_ACCENT = 'from-amber-400 to-orange-600'

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

function mapOrderStatus(status: string): Order['status'] {
  return displayOrderStatus(status)
}

function mapPaymentStatus(status: unknown): Payment['status'] {
  const normalized = String(status ?? '').toLowerCase()
  return normalized === 'paid' || normalized === 'refunded' || normalized === 'failed'
    ? normalized
    : 'pending'
}

/**
 * The API stores the British spelling `cancelled`, while the UI works with
 * `Canceled`, so every outgoing status is mapped to the canonical value.
 */
const BACKEND_ORDER_STATUSES: Record<string, string> = {
  canceled: 'cancelled',
  'order placed': 'pending',
  'in transit': 'in_transit',
  'out for delivery': 'out_for_delivery',
}

export function toBackendStatus(status: string): string {
  const normalized = status.toLowerCase()
  return BACKEND_ORDER_STATUSES[normalized] ?? normalized
}

export function mapCollection(data: any): Collection {
  return {
    id: data.id,
    name: data.name ?? '',
    slug: data.slug ?? '',
    description: data.description ?? undefined,
    isActive: data.is_active !== false,
    createdAt: data.created_at ?? undefined,
    updatedAt: data.updated_at ?? undefined,
  }
}

export function mapProductVariant(data: any): ProductVariant {
  return {
    id: data.id,
    productId: data.product_id ?? data.productId,
    name: data.name ?? '',
    sku: data.sku ?? undefined,
    stock: Number(data.stock ?? 0),
    price: data.price !== null && data.price !== undefined ? Number(data.price) : undefined,
    compareAtPrice: data.compare_at_price !== null && data.compare_at_price !== undefined ? Number(data.compare_at_price) : undefined,
    imageUrl: data.image_url ? resolveMediaUrl(data.image_url) : undefined,
    description: data.description ?? undefined,
    isActive: data.is_active !== false,
    createdAt: data.created_at ?? undefined,
    updatedAt: data.updated_at ?? undefined,
  }
}

export function mapProductVariantPayload(variant: Partial<ProductVariant>): any {
  const payload: any = {}
  if (variant.name !== undefined) payload.name = variant.name.trim()
  if (variant.sku !== undefined) payload.sku = variant.sku ? variant.sku.trim() : null
  if (variant.stock !== undefined) payload.stock = Number(variant.stock)
  if (variant.price !== undefined) payload.price = variant.price !== undefined && variant.price !== null ? variant.price : null
  if (variant.compareAtPrice !== undefined) payload.compare_at_price = variant.compareAtPrice !== undefined && variant.compareAtPrice !== null ? variant.compareAtPrice : null
  if (variant.imageUrl !== undefined) payload.image_url = variant.imageUrl ? variant.imageUrl.trim() : null
  if (variant.description !== undefined) payload.description = variant.description ? variant.description.trim() : null
  if (variant.isActive !== undefined) payload.is_active = variant.isActive
  return payload
}

export function mapProduct(data: any): Product {
  const brandName = data.brand?.name ?? data.brand_name ?? ''
  const categoryName = data.category?.name ?? data.category_name ?? ''
  const gallery: string[] = (data.images ?? [])
    .map((img: any) => resolveMediaUrl(img.image_url))
    .filter(Boolean)
  // Brief payloads (favorites, cart) carry a single `image_url` instead of `images`.
  const primaryImage = resolveMediaUrl(data.image_url ?? data.image ?? data.imageUrl)
  if (gallery.length === 0 && primaryImage) gallery.push(primaryImage)
  const imageUrl = gallery[0] ?? primaryImage
  const collections: Collection[] = (data.collections ?? []).map(mapCollection)
  const variants: ProductVariant[] = (data.variants ?? []).map(mapProductVariant)
  const sizes = variants.length > 0
    ? variants.filter((v) => v.isActive).map((v) => v.name)
    : (data.sizes ?? ['100ml'])

  return {
    id: data.id,
    slug: data.slug ?? '',
    name: data.name ?? '',
    brand: brandName,
    price: Number(data.price ?? 0),
    compareAtPrice: data.compare_at_price ? Number(data.compare_at_price) : undefined,
    imageUrl,
    gallery,
    category: categoryName,
    brandId: data.brand_id ?? data.brand?.id,
    categoryId: data.category_id ?? data.category?.id,
    collectionIds: collections.map((collection) => collection.id),
    collections,
    isActive: data.is_active !== false,
    isFeatured: Boolean(data.is_featured),
    gender: data.gender ?? '',
    concentration: data.concentration ?? '',
    rating: data.rating ?? 0,
    reviewCount: data.review_count ?? 0,
    stock: Number(data.stock ?? 0),
    description: data.description ?? '',
    notes: data.notes ?? { top: [], heart: [], base: [] },
    sizes,
    variants,
  }
}

export function mapCartItem(data: any, product: Product): CartItem {
  const variantId = data.variant_id ?? data.variantId
  const size = data.size ?? 'Standard'
  const matchedVariant =
    (variantId ? product.variants?.find((v) => String(v.id) === String(variantId)) : null) ||
    (size ? product.variants?.find((v) => v.name.toLowerCase() === size.toLowerCase()) : null)

  const unitPrice =
    data.unit_price !== undefined && data.unit_price !== null
      ? Number(data.unit_price)
      : (matchedVariant?.price !== undefined && matchedVariant?.price !== null
        ? matchedVariant.price
        : product.price)

  return {
    id: data.id,
    product,
    variantId: variantId ?? matchedVariant?.id,
    size,
    quantity: data.quantity,
    unitPrice,
    variant: matchedVariant || undefined,
  }
}

export function mapCart(data: any): Cart {
  const items = (data.items ?? []).map((item: any) =>
    mapCartItem(item, mapProduct(item.product)),
  )
  const subtotal = Number(data.subtotal ?? 0)
  // Delivery is priced per delivery area at checkout, so the cart itself never
  // carries a charge - it must not fall back to a hardcoded amount here.
  const shipping = Number(data.shipping ?? 0)

  return {
    items,
    subtotal,
    shipping,
    discount: 0,
    total: subtotal + shipping,
  }
}

function mapDeliveryArea(value: unknown): DeliveryArea {
  return value === 'outside_dhaka' ? 'outside_dhaka' : 'inside_dhaka'
}

export function mapSavedAddress(data: any): SavedAddress {
  return {
    id: data.id,
    fullName: data.full_name ?? '',
    phone: data.phone ?? '',
    addressLine: data.address_line ?? '',
    city: data.city ?? undefined,
    division: data.division ?? null,
    district: data.district ?? null,
    postalCode: data.postal_code ?? '',
    deliveryArea: mapDeliveryArea(data.delivery_area),
    isDefault: Boolean(data.is_default),
  }
}

/**
 * Address writes carry geography only - no delivery area, which the backend
 * derives from the district.
 */
export function mapSavedAddressPayload(payload: Partial<SavedAddressInput>): any {
  const body: any = {}
  if (payload.fullName !== undefined) body.full_name = payload.fullName.trim()
  if (payload.phone !== undefined) body.phone = payload.phone.trim()
  if (payload.addressLine !== undefined) body.address_line = payload.addressLine.trim()
  if (payload.division !== undefined) body.division = payload.division
  if (payload.district !== undefined) body.district = payload.district
  if (payload.postalCode !== undefined) body.postal_code = payload.postalCode.trim()
  if (payload.isDefault !== undefined) body.is_default = payload.isDefault
  return body
}

export function mapDeliveryCharges(data: any): DeliveryCharges {
  const areas: DeliveryArea[] = Array.isArray(data?.delivery_areas)
    ? data.delivery_areas.map(mapDeliveryArea)
    : ['inside_dhaka', 'outside_dhaka']

  return {
    insideDhakaCharge: Number(data?.inside_dhaka_charge ?? 0),
    outsideDhakaCharge: Number(data?.outside_dhaka_charge ?? 0),
    freeShippingMinSubtotal: Number(data?.free_shipping_min_subtotal ?? 0),
    deliveryAreas: areas,
  }
}

export function mapDeliveryChargesPayload(payload: {
  insideDhakaCharge: number
  outsideDhakaCharge: number
  freeShippingMinSubtotal?: number
}): any {
  return {
    inside_dhaka_charge: String(payload.insideDhakaCharge),
    outside_dhaka_charge: String(payload.outsideDhakaCharge),
    ...(payload.freeShippingMinSubtotal === undefined
      ? {}
      : { free_shipping_min_subtotal: String(payload.freeShippingMinSubtotal) }),
  }
}

export function mapFavorite(data: any): Product {
  return mapProduct(data.product ?? data)
}

export function mapOrder(data: any): Order {
  return {
    id: data.id,
    number: data.order_number ?? '',
    customer: {
      id: data.customer_id ?? 0,
      name: data.customer_name ?? '',
      email: data.customer_email ?? '',
      phone: data.phone ?? '',
      totalSpent: 0,
      ordersCount: 0,
      status: 'Active',
      joinDate: data.created_at ?? '',
    },
    items: (data.items ?? []).map(
      (item: any): OrderItem => ({
        id: item.id,
        productId: item.product_id ?? '',
        productName: item.product_name ?? '',
        quantity: item.quantity,
        price: Number(item.unit_price ?? 0),
        lineTotal: Number(item.subtotal ?? 0),
        imageUrl: item.image_url ? resolveMediaUrl(item.image_url) : undefined,
      }),
    ),
    subtotal: Number(data.subtotal ?? 0),
    discount: Number(data.discount ?? 0),
    deliveryCharge: Number(data.shipping_cost ?? 0),
    total: Number(data.total ?? 0),
    status: mapOrderStatus(data.status ?? 'pending'),
    payment: {
      method: 'cash_on_delivery',
      status: mapPaymentStatus(data.payment_status),
      methodLabel: data.payment_method ?? undefined,
      transactionId: data.payment_transaction_id ?? undefined,
    },
    shippingAddress: {
      name: data.customer_name ?? '',
      line1: data.shipping_address ?? '',
      city: data.address_city ?? '',
      postalCode: data.address_postal_code ?? '',
      country: '',
      phone: data.phone,
      ...(data.delivery_area
        ? { deliveryArea: mapDeliveryArea(data.delivery_area) }
        : {}),
    },
    note: data.note ?? undefined,
    couponCode: data.coupon_code ?? undefined,
    createdAt: data.created_at ?? '',
  }
}

export function mapCustomer(data: any): Customer {
  return {
    id: data.id,
    name:
      [data.first_name, data.last_name].filter(Boolean).join(' ') ||
      data.email,
    email: data.email ?? '',
    phone: data.phone ?? '',
    totalSpent: Number(data.total_spent ?? 0),
    ordersCount: Number(data.total_orders ?? 0),
    status: data.is_active ? 'Active' : 'Inactive',
    joinDate: data.created_at ?? '',
  }
}

export function mapCoupon(data: any): Coupon {
  return {
    id: data.id,
    code: data.code ?? '',
    discount:
      data.discount_type === 'percent'
        ? `${data.discount_value}%`
        : `৳${data.discount_value}`,
    type: data.discount_type === 'percent' ? 'Percentage' : 'Fixed',
    uses: data.usage_limit
      ? `${data.used_count ?? 0} / ${data.usage_limit}`
      : `${data.used_count ?? 0} / unlimited`,
    activeDate: data.created_at?.slice(0, 10) ?? '',
    expiry: data.expires_at?.slice(0, 10) ?? '',
    status: data.is_active ? 'Active' : 'Inactive',
  }
}

export function mapReview(data: any): Review {
  return {
    id: data.id,
    name: data.reviewer_name ?? 'Anonymous',
    rating: data.rating ?? 0,
    title: data.comment ?? '',
    review: data.comment ?? '',
    date: data.created_at ?? '',
  }
}

export function mapReviewPayload(payload: ReviewPayload): {
  rating: number
  comment: string
} {
  return {
    rating: payload.rating,
    comment: payload.title
      ? `${payload.title}: ${payload.review}`
      : payload.review,
  }
}

export interface AdminAccount {
  id: ID
  name: string
  firstName: string
  lastName: string
  email: string
  phone: string
  role: string
  isActive: boolean
  createdAt: string
}

export function mapAdminAccount(data: any): AdminAccount {
  return {
    id: data.id,
    firstName: data.first_name ?? '',
    lastName: data.last_name ?? '',
    name:
      [data.first_name, data.last_name].filter(Boolean).join(' ') ||
      data.email,
    email: data.email ?? '',
    phone: data.phone ?? '',
    role: data.role ?? 'admin',
    isActive: Boolean(data.is_active),
    createdAt: data.created_at ?? '',
  }
}

export function mapUser(data: any): User {
  return {
    id: data.id,
    name:
      [data.first_name, data.last_name].filter(Boolean).join(' ') ||
      data.email,
    email: data.email ?? '',
    role: data.role ?? 'customer',
  }
}

export function mapAuthResponse(data: any): AuthResponse {
  return {
    user: mapUser(data.user),
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
  }
}

export function mapHomePage(data: any): HomePageContent {
  return {
    heroSlides: (data.hero_slides ?? []).map(
      (slide: any, index: number): HeroSlide => ({
        id: slide.id ?? index,
        image: resolveMediaUrl(slide.image),
        eyebrow: slide.eyebrow ?? '',
        title: slide.title ?? '',
        ctaEnabled: slide.cta_enabled !== false,
        ctaLabel: slide.cta_label ?? null,
        ctaDestinationType: slide.cta_destination_type ?? 'all_products',
        ctaFilters: (slide.cta_filters ?? []).map((filter: any) => ({
          id: filter.id,
          filterType: filter.filter_type,
          categoryId: filter.category_id ?? undefined,
          collectionId: filter.collection_id ?? undefined,
        })),
      }),
    ),
    menSectionImage: resolveMediaUrl(data.men_section_image),
    womenSectionImage: resolveMediaUrl(data.women_section_image),
    footer:
      (data.footer_content as HomePageContent['footer']) ?? {
        brandTitle: '',
        description: '',
        copyright: '',
        socialLinks: [],
        sections: [],
      },
  }
}

export function mapHomePagePayload(content: HomePageContent): any {
  return {
    hero_slides: content.heroSlides.map((slide, index) => ({
      title: slide.title,
      eyebrow: slide.eyebrow,
      image: slide.image,
      position: index,
      is_active: true,
      cta_enabled: slide.ctaEnabled !== false,
      cta_label: slide.ctaLabel?.trim() ? slide.ctaLabel.trim() : null,
      cta_destination_type: slide.ctaDestinationType ?? 'all_products',
      cta_filters: (slide.ctaFilters ?? []).map((filter) => ({
        filter_type: filter.filterType,
        category_id: filter.filterType === 'category' ? filter.categoryId ?? null : null,
        collection_id: filter.filterType === 'collection' ? filter.collectionId ?? null : null,
      })),
    })),
    men_section_image: content.menSectionImage,
    women_section_image: content.womenSectionImage,
    footer_content: content.footer,
  }
}

/** Revenue metrics arrive as raw floats; the rest are counts. */
function formatDashboardMetric(label: unknown, value: unknown): string {
  const amount = Number(value)
  if (!Number.isFinite(amount)) return value == null ? '' : String(value)

  return /revenue/i.test(String(label ?? ''))
    ? formatCurrency(amount)
    : new Intl.NumberFormat('en-BD').format(amount)
}

/** Metric icons must be real Material Symbols names, or the ligature renders as text. */
const DASHBOARD_METRIC_ICONS: Record<string, string> = {
  billing: 'account_balance_wallet',
}

function resolveDashboardMetricIcon(icon: unknown): string {
  const name = String(icon ?? '')
  return DASHBOARD_METRIC_ICONS[name] ?? name
}

export function mapDashboardSummary(data: any): DashboardSummary {
  return {
    metrics: (data.metrics ?? []).map(
      (m: any): DashboardMetric => ({
        label: m.label,
        value: formatDashboardMetric(m.label, m.value),
        trend: m.trend ?? '',
        icon: resolveDashboardMetricIcon(m.icon),
      }),
    ),
    revenueSeries: data.revenueSeries ?? [],
    statusBreakdown: data.statusBreakdown ?? [],
    lowStockProducts: (data.lowStockProducts ?? []).map(mapProduct),
    recentOrders: (data.recentOrders ?? []).map(mapOrder),
  }
}

export function mapBrand(data: any): Brand {
  const name = data.name ?? ''
  const slug = data.slug ?? ''
  return {
    id: data.id,
    name,
    slug,
    route: `/products?brand=${encodeURIComponent(slug || name.toLowerCase())}`,
    description: data.description ?? '',
    logoUrl: data.logo_url ?? undefined,
    accent: BRAND_ACCENTS[Number(data.id) % BRAND_ACCENTS.length] ?? BRAND_DEFAULT_ACCENT,
    initials: getInitials(name),
  }
}

export function mapBrandPayload(brand: Partial<Brand>): any {
  const payload: any = {}
  if (brand.name !== undefined) payload.name = brand.name
  if (brand.slug !== undefined && brand.slug.trim()) payload.slug = brand.slug.trim()
  if (brand.description !== undefined) payload.description = brand.description
  if (brand.logoUrl !== undefined) payload.logo_url = brand.logoUrl?.trim() || null
  return payload
}

export function mapCategory(data: any): Category {
  return {
    id: data.id,
    name: data.name ?? '',
    slug: data.slug ?? '',
    description: data.description ?? '',
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  }
}

export function mapCategoryPayload(category: Partial<Category>): any {
  const payload: any = {}
  if (category.name !== undefined) payload.name = category.name
  if (category.slug !== undefined && category.slug.trim()) payload.slug = category.slug.trim()
  if (category.description !== undefined) payload.description = category.description
  return payload
}

export function mapCollectionPayload(collection: Partial<Collection>): any {
  const payload: any = {}
  if (collection.name !== undefined) payload.name = collection.name
  if (collection.slug !== undefined && collection.slug.trim()) payload.slug = collection.slug.trim()
  if (collection.description !== undefined) payload.description = collection.description
  if (collection.isActive !== undefined) payload.is_active = collection.isActive
  return payload
}

export function mapAccountProfile(data: any): AccountProfile {
  return {
    name: [data.first_name, data.last_name].filter(Boolean).join(' '),
    email: data.email,
    phone: data.phone,
  }
}

export function mapAccountPayload(payload: Partial<AccountProfile>): any {
  const names = (payload.name ?? '').split(' ').filter(Boolean)
  return {
    first_name: names[0] ?? '',
    last_name: (names.slice(1).join(' ') || names[0]) ?? '',
    email: payload.email,
    phone: payload.phone,
  }
}

export function mapPasswordPayload(payload: {
  currentPassword: string
  newPassword: string
}): { current_password: string; new_password: string } {
  return {
    current_password: payload.currentPassword,
    new_password: payload.newPassword,
  }
}

/**
 * Checkout body: the delivery *selection* only.
 *
 * Recipient name, phone, address, delivery zone, email, charge and total are
 * all resolved server-side from the saved address, the session and the current
 * configuration, so nothing the browser sends can change what an order costs.
 */
export function toCheckoutPayload(payload: {
  addressId: ID
  note?: string | null
  couponCode?: string | null
}): any {
  return {
    address_id: payload.addressId,
    note: payload.note ?? null,
    coupon_code: payload.couponCode ?? null,
  }
}

export function toOrderPayload(
  payload: any,
  subtotal: number,
  shipping: number,
  total: number,
  cart: Cart,
): any {
  return {
    customer_name: [payload.firstName, payload.lastName]
      .filter(Boolean)
      .join(' '),
    phone: payload.phone,
    shipping_address: [payload.address, payload.city, payload.postalCode]
      .filter(Boolean)
      .join(', '),
    note: null,
    coupon_code: null,
    status: toBackendStatus(payload.status ?? 'Pending'),
    subtotal: String(subtotal),
    shipping_cost: String(shipping),
    discount: String(cart.discount ?? 0),
    total: String(total),
    items: cart.items.map((item) => ({
      product_id:
        typeof item.product.id === 'number' ? item.product.id : undefined,
      quantity: item.quantity,
    })),
  }
}

export function mapCustomerPayload(
  payload: Partial<Customer>,
  password?: string,
): any {
  const names = (payload.name ?? '').split(' ').filter(Boolean)
  return {
    first_name: names[0] ?? payload.email,
    last_name: (names.slice(1).join(' ') || names[0]) ?? 'User',
    email: payload.email,
    phone: payload.phone,
    is_active:
      payload.status === undefined ? true : payload.status !== 'Inactive',
    password,
  }
}

export function mapProductPayload(product: Product): any {
  const firstImage = product.gallery?.[0] ?? product.imageUrl
  const payload: any = {
    name: product.name,
    slug: product.slug,
    description:
      product.description ||
      `${product.name} — curated for the Siora catalog.`,
    price: product.price,
    compare_at_price: product.compareAtPrice,
    stock: product.stock,
    image_urls:
      product.gallery.length > 0
        ? product.gallery
        : [firstImage].filter(Boolean),
    is_active: product.isActive !== false,
    is_featured: Boolean(product.isFeatured),
  }
  if (product.brandId !== undefined) payload.brand_id = product.brandId
  if (product.categoryId !== undefined) payload.category_id = product.categoryId
  if (product.collectionIds !== undefined) payload.collection_ids = product.collectionIds
  return payload
}

export function mapCouponPayload(payload: Omit<Coupon, 'id'>): any {
  const limitMatch = (payload.uses ?? '').match(/(\d+)\s*\/\s*(.+)/)
  const percentMatch = (payload.discount ?? '').match(/(\d+)%/)
  const numericMatch = (payload.discount ?? '').match(/(\d+)/)

  return {
    code: payload.code.toUpperCase(),
    discount_type: payload.type === 'Percentage' ? 'percent' : 'fixed',
    discount_value: percentMatch
      ? Number(percentMatch[1])
      : numericMatch
        ? Number(numericMatch[1])
        : 0,
    usage_limit:
      limitMatch && limitMatch[2] !== 'unlimited'
        ? Number(limitMatch[2])
        : null,
    expires_at: payload.expiry
      ? new Date(`${payload.expiry}T00:00:00Z`).toISOString()
      : null,
    is_active: payload.status === 'Active',
  }
}
