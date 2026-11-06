export type ID = number | string

export interface User {
  id: ID
  name: string
  email: string
  role: 'customer' | 'admin' | 'super_admin' | 'superadmin'
  avatarUrl?: string
}

export interface Category {
  id: ID
  name: string
  slug: string
  description?: string
  createdAt?: string
  updatedAt?: string
}

export interface Brand {
  id: ID
  name: string
  slug: string
  route: string
  description?: string
  logoUrl?: string | null
  accent?: string
  initials?: string
}

/** Reusable merchandising group applied on top of (never instead of) a category. */
export interface Collection {
  id: ID
  name: string
  slug: string
  description?: string
  isActive: boolean
  createdAt?: string
  updatedAt?: string
}

export interface ProductVariant {
  id: ID
  productId: ID
  name: string
  sku?: string
  stock: number
  price?: number
  compareAtPrice?: number
  imageUrl?: string
  description?: string
  isActive: boolean
  createdAt?: string
  updatedAt?: string
}

export interface Product {
  id: ID
  slug: string
  name: string
  brand: string
  price: number
  compareAtPrice?: number
  imageUrl: string
  gallery: string[]
  category: string
  brandId?: ID
  categoryId?: ID
  collectionIds: ID[]
  collections: Collection[]
  isActive?: boolean
  isFeatured?: boolean
  gender: 'Men' | 'Women' | 'Unisex'
  concentration: string
  rating: number
  reviewCount: number
  stock: number
  description: string
  notes: {
    top: string[]
    heart: string[]
    base: string[]
  }
  sizes: string[]
  variants?: ProductVariant[]
}

export interface Customer {
  id: ID
  name: string
  email: string
  phone: string
  totalSpent: number
  ordersCount: number
  status: 'Active' | 'VIP' | 'Inactive'
  joinDate: string
}

export interface OrderItem {
  id: ID
  productId: ID
  productName: string
  quantity: number
  price: number
  lineTotal: number
  imageUrl?: string
}

export interface Address {
  name: string
  line1: string
  line2?: string
  city: string
  state?: string
  postalCode: string
  country: string
  phone?: string
  deliveryArea?: DeliveryArea
}

/** Delivery zones the backend prices; the ids match the stored `delivery_area`. */
export type DeliveryArea = 'inside_dhaka' | 'outside_dhaka'

/** An entry in the customer's saved address book. */
export interface SavedAddress {
  id: ID
  fullName: string
  phone: string
  addressLine: string
  /** Legacy locality column; mirrors `district` for addresses saved today. */
  city?: string
  /** Official Bangladesh administrative units; null on pre-district rows. */
  division?: string | null
  district?: string | null
  postalCode: string
  /** Derived by the backend from the district - never chosen by the customer. */
  deliveryArea: DeliveryArea
  isDefault: boolean
}

/** A division and the districts it contains. */
export interface DivisionOption {
  name: string
  districts: string[]
}

export interface SavedAddressInput {
  fullName: string
  phone: string
  addressLine: string
  division: string
  district: string
  postalCode: string
  isDefault: boolean
}

/** Admin-configured delivery pricing, fetched from the backend. */
export interface DeliveryCharges {
  insideDhakaCharge: number
  outsideDhakaCharge: number
  freeShippingMinSubtotal: number
  deliveryAreas: DeliveryArea[]
}

export interface Payment {
  method: 'card' | 'cash_on_delivery' | 'mobile_banking'
  status: 'pending' | 'paid' | 'failed' | 'refunded'
  /** Free text recorded by staff, e.g. "bKash" or "Cash on delivery". */
  methodLabel?: string
  transactionId?: string
}

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Packaging'
  | 'Shipped'
  | 'In Transit'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Canceled'
  | 'Refunded'

export interface Order {
  id: ID
  number: string
  customer: Customer
  items: OrderItem[]
  subtotal: number
  discount: number
  deliveryCharge: number
  total: number
  status: OrderStatus
  payment: Payment
  shippingAddress: Address
  note?: string
  couponCode?: string
  createdAt: string
}

export interface CartItem {
  id: ID
  product: Product
  size: string
  quantity: number
  variantId?: ID
  unitPrice?: number
  variant?: ProductVariant
}

export interface Cart {
  items: CartItem[]
  subtotal: number
  shipping: number
  discount: number
  total: number
}

export interface DashboardMetric {
  label: string
  value: string
  trend: string
  icon: string
}

export type SliderDestinationType = 'all_products' | 'filtered_products'

export type SlideFilterType = 'category' | 'collection'

export interface SlideFilter {
  id?: ID
  filterType: SlideFilterType
  categoryId?: ID
  collectionId?: ID
}

export interface HeroSlide {
  id: ID
  image: string
  eyebrow: string
  title: string
  ctaEnabled?: boolean
  ctaLabel?: string | null
  ctaDestinationType?: SliderDestinationType
  ctaFilters?: SlideFilter[]
}

export interface FooterSocialLink {
  id: ID
  platform: string
  url: string
  icon: string
}

export interface FooterLink {
  id: ID
  label: string
  url: string
}

export interface FooterSection {
  id: ID
  title: string
  links: FooterLink[]
}

export interface FooterContent {
  brandTitle: string
  description: string
  copyright: string
  socialLinks: FooterSocialLink[]
  sections: FooterSection[]
}

export interface HomePageContent {
  heroSlides: HeroSlide[]
  menSectionImage: string
  womenSectionImage: string
  footer: FooterContent
}

/* ---------- Admin notifications ---------- */

export type NotificationType = 'new_order' | 'low_stock' | 'out_of_stock'

export type NotificationSeverity = 'info' | 'warning' | 'critical'

/**
 * A persisted business event from the backend (order created, stock alert).
 * `id` is the database id and is only used as a React key / dedupe key - it is
 * never rendered as a label.
 */
export interface Notification {
  id: string
  type: NotificationType
  title: string
  message: string
  severity: NotificationSeverity
  relatedType?: string | null
  relatedId?: string | null
  isRead: boolean
  readAt?: string | null
  createdAt: string
  metadata?: Record<string, unknown> | null
}

export interface NotificationList {
  items: Notification[]
  total: number
  unreadCount: number
  skip: number
  limit: number
}

export interface NotificationFilters {
  type?: NotificationType
  isRead?: boolean
  skip?: number
  limit?: number
}

export interface CmsPage {
  id: number
  slug: string
  title: string
  content: string
  metaDescription?: string | null
  isPublished: boolean
  createdAt: string
  updatedAt: string
}

export interface CmsPageListItem {
  id: number
  slug: string
  title: string
  metaDescription?: string | null
  isPublished: boolean
  updatedAt: string
}

export interface ContactInquiryPayload {
  name: string
  email: string
  phone?: string
  subject: string
  order_id?: string
  message: string
}

export interface ContactInquiryRecord {
  id: number
  name: string
  email: string
  phone?: string | null
  subject: string
  orderId?: string | null
  message: string
  isRead: boolean
  createdAt: string
}


