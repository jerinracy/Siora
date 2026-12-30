import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from 'axios'

/** In-browser fixture backend used only by explicitly selected demo sessions. */
export const DEMO_SESSION_KEY = 'siora.demoSession'
export const isDemoSession = () => Boolean(localStorage.getItem(DEMO_SESSION_KEY))

const image = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=80`
const brands = [
  { id: 1, name: 'Maison Lumière', slug: 'maison-lumiere', description: 'Modern French perfumery.' },
  { id: 2, name: 'Siora Atelier', slug: 'siora-atelier', description: 'Considered scents for every day.' },
  { id: 3, name: 'Noor Parfums', slug: 'noor-parfums', description: 'Warm, expressive compositions.' },
]
const categories = [
  { id: 1, name: 'Eau de Parfum', slug: 'eau-de-parfum' },
  { id: 2, name: 'Fresh & Citrus', slug: 'fresh-citrus' },
  { id: 3, name: 'Woody & Amber', slug: 'woody-amber' },
]
const collections = [
  { id: 1, name: 'Everyday Icons', slug: 'everyday-icons', description: 'Easy-to-wear favorites.', is_active: true },
  { id: 2, name: 'The Evening Edit', slug: 'evening-edit', description: 'Rich scents for after dark.', is_active: true },
]
const products: any[] = [
  { id: 1, slug: 'golden-hour', name: 'Golden Hour', brand: { id: 2, name: 'Siora Atelier' }, brand_id: 2, category: categories[2], category_id: 3, price: 4850, compare_at_price: 5600, image_url: image('photo-1594035910387-fea47794261f'), images: [{ image_url: image('photo-1594035910387-fea47794261f') }], gender: 'Unisex', concentration: 'Eau de Parfum', rating: 4.8, review_count: 36, stock: 24, is_active: true, is_featured: true, description: 'A glowing amber fragrance with soft spice, creamy woods, and a smooth vanilla finish. Made for long evenings and memorable entrances.', notes: { top: ['Bergamot', 'Pink pepper'], heart: ['Jasmine', 'Saffron'], base: ['Amber', 'Vanilla', 'Sandalwood'] }, variants: [{ id: 11, product_id: 1, name: '50ml', sku: 'SA-GH-50', stock: 12, price: 4850, is_active: true }, { id: 12, product_id: 1, name: '100ml', sku: 'SA-GH-100', stock: 12, price: 7900, is_active: true }], collections: [collections[0], collections[1]] },
  { id: 2, slug: 'citrus-veil', name: 'Citrus Veil', brand: { id: 1, name: 'Maison Lumière' }, brand_id: 1, category: categories[1], category_id: 2, price: 3200, image_url: image('photo-1592945403244-b3fbafd7f539'), images: [{ image_url: image('photo-1592945403244-b3fbafd7f539') }], gender: 'Women', concentration: 'Eau de Parfum', rating: 4.6, review_count: 21, stock: 18, is_active: true, is_featured: true, description: 'Bright mandarin and neroli open into delicate white florals, settling close to the skin with clean musk.', notes: { top: ['Mandarin', 'Neroli'], heart: ['Orange blossom', 'Peony'], base: ['White musk', 'Cedar'] }, variants: [{ id: 21, product_id: 2, name: '30ml', stock: 8, price: 3200, is_active: true }, { id: 22, product_id: 2, name: '75ml', stock: 10, price: 5900, is_active: true }], collections: [collections[0]] },
  { id: 3, slug: 'cedar-noir', name: 'Cedar Noir', brand: { id: 3, name: 'Noor Parfums' }, brand_id: 3, category: categories[2], category_id: 3, price: 6200, image_url: '/demo/cedar-noir.svg', images: [{ image_url: '/demo/cedar-noir.svg' }], gender: 'Men', concentration: 'Parfum', rating: 4.9, review_count: 48, stock: 9, is_active: true, is_featured: true, description: 'Polished cedar, smoky vetiver, and cardamom create a confident signature with lasting depth.', notes: { top: ['Cardamom', 'Lemon'], heart: ['Cypress', 'Violet'], base: ['Cedar', 'Vetiver', 'Patchouli'] }, variants: [{ id: 31, product_id: 3, name: '50ml', stock: 4, price: 6200, is_active: true }, { id: 32, product_id: 3, name: '100ml', stock: 5, price: 9800, is_active: true }], collections: [collections[1]] },
  { id: 4, slug: 'rosewater-silk', name: 'Rosewater Silk', brand: { id: 2, name: 'Siora Atelier' }, brand_id: 2, category: categories[0], category_id: 1, price: 3950, image_url: image('photo-1541643600914-78b084683601'), images: [{ image_url: image('photo-1541643600914-78b084683601') }], gender: 'Women', concentration: 'Eau de Parfum', rating: 4.7, review_count: 18, stock: 15, is_active: true, is_featured: false, description: 'A sheer rose and lychee accord softened with cashmere woods for a graceful, airy trail.', notes: { top: ['Lychee', 'Pink pepper'], heart: ['Rose', 'Magnolia'], base: ['Cashmere wood', 'Musk'] }, variants: [{ id: 41, product_id: 4, name: '50ml', stock: 15, price: 3950, is_active: true }], collections: [collections[0]] },
]
const customers = [
  { id: 101, first_name: 'Amina', last_name: 'Rahman', email: 'amina.rahman@example.com', phone: '+880 1712-345678', total_spent: 18400, total_orders: 4, is_active: true, created_at: '2025-11-12T09:00:00Z' },
  { id: 102, first_name: 'Tanvir', last_name: 'Hasan', email: 'tanvir.hasan@example.com', phone: '+880 1811-223344', total_spent: 9800, total_orders: 2, is_active: true, created_at: '2026-01-08T11:30:00Z' },
  { id: 103, first_name: 'Nadia', last_name: 'Islam', email: 'nadia.islam@example.com', phone: '+880 1914-556677', total_spent: 3200, total_orders: 1, is_active: false, created_at: '2026-02-18T07:15:00Z' },
]
const stamp = '2026-12-01T10:00:00Z'
const rawOrders: any[] = [
  { id: 501, order_number: 'SIO-DEMO-1051', customer_id: 101, customer_name: 'Amina Rahman', customer_email: 'amina.rahman@example.com', phone: '+880 1712-345678', items: [{ id: 1, product_id: 1, product_name: 'Golden Hour', quantity: 1, unit_price: 4850, subtotal: 4850, image_url: products[0].image_url }], subtotal: 4850, discount: 0, shipping_cost: 80, total: 4930, status: 'delivered', payment_status: 'paid', payment_method: 'Cash on delivery', shipping_address: 'House 12, Road 7, Dhanmondi', address_city: 'Dhaka', address_postal_code: '1209', delivery_area: 'inside_dhaka', created_at: stamp },
  { id: 502, order_number: 'SIO-DEMO-1052', customer_id: 101, customer_name: 'Amina Rahman', customer_email: 'amina.rahman@example.com', phone: '+880 1712-345678', items: [{ id: 2, product_id: 3, product_name: 'Cedar Noir', quantity: 1, unit_price: 6200, subtotal: 6200, image_url: products[2].image_url }], subtotal: 6200, discount: 0, total: 6200, status: 'in_transit', payment_status: 'pending', payment_method: 'Cash on delivery', shipping_address: 'House 12, Road 7, Dhanmondi', address_city: 'Dhaka', address_postal_code: '1209', delivery_area: 'inside_dhaka', created_at: '2026-12-08T10:00:00Z' },
  { id: 503, order_number: 'SIO-DEMO-1053', customer_id: 102, customer_name: 'Tanvir Hasan', customer_email: 'tanvir.hasan@example.com', phone: '+880 1811-223344', items: [{ id: 3, product_id: 2, product_name: 'Citrus Veil', quantity: 2, unit_price: 3200, subtotal: 6400, image_url: products[1].image_url }], subtotal: 6400, discount: 500, shipping_cost: 100, total: 6000, status: 'processing', payment_status: 'paid', payment_method: 'bKash', shipping_address: '22/A Banani, Dhaka', address_city: 'Dhaka', address_postal_code: '1213', delivery_area: 'inside_dhaka', created_at: '2026-12-10T10:00:00Z' },
]
let cart: any[] = []
let favorites: number[] = [2, 3]
let notifications: any[] = [{ id: 'n1', type: 'order', title: 'New demo order', message: 'Order SIO-DEMO-1053 is ready to process.', severity: 'info', is_read: false, created_at: stamp }]

const productWire = (p: any) => ({ ...p, brand: p.brand, category: p.category, images: p.images, variants: p.variants, collections: p.collections })
const cartWire = () => {
  const items = cart.map((item) => ({ ...item, product: productWire(products.find((p) => p.id === item.product_id)) }))
  return { items, subtotal: items.reduce((n, item) => n + item.unit_price * item.quantity, 0), shipping: 0 }
}
const orderWire = (order: any) => order
const response = (config: InternalAxiosRequestConfig, data: any, status = 200): AxiosResponse => ({ data, status, statusText: 'OK', headers: {}, config })
const pathOf = (config: InternalAxiosRequestConfig) => {
  try { return new URL(config.url ?? '/', config.baseURL ?? window.location.origin).pathname.replace(/^\/api/, '') } catch { return config.url ?? '/' }
}
const parseData = (data: any) => { if (typeof data !== 'string') return data ?? {}; try { return JSON.parse(data) } catch { return {} } }

export const demoAdapter: AxiosAdapter = async (config) => {
  if (!isDemoSession()) throw new Error('Demo session is not active')
  const path = pathOf(config).replace(/\/$/, '') || '/'
  const method = (config.method ?? 'get').toLowerCase()
  const body = parseData(config.data)
  const params = new URLSearchParams(config.url?.split('?')[1] ?? '')
  Object.entries((config.params ?? {}) as Record<string, unknown>).forEach(([key, value]) => {
    if (Array.isArray(value)) value.forEach((entry) => params.append(key, String(entry)))
    else if (value !== undefined && value !== null) params.set(key, String(value))
  })
  const byId = (prefix: string) => path.slice(prefix.length).split('/')[0]
  let data: any = {}
  if (path === '/auth/me') {
    const role = localStorage.getItem(DEMO_SESSION_KEY) === 'admin' ? 'super_admin' : 'customer'
    data = role === 'customer' ? { id: 101, first_name: 'Amina', last_name: 'Rahman', email: 'amina.rahman@example.com', role } : { id: 1, first_name: 'Siora', last_name: 'Admin', email: 'admin@siora.demo', role }
  } else if (path === '/auth/logout' || path === '/auth/refresh') data = { message: 'Demo session' }
  else if (path === '/products/filter-options') data = { genders: ['Men', 'Women', 'Unisex'], brands, collections, categories }
  else if (path === '/variants') data = products.flatMap((p) => p.variants.map((v: any) => ({ ...v, product_name: p.name, product_id: p.id })))
  else if (path === '/products' && method === 'get') {
    let list = products.filter((p) => p.is_active !== false)
    const q = (params.get('q') ?? '').toLowerCase(); if (q) list = list.filter((p) => `${p.name} ${p.brand.name} ${p.description}`.toLowerCase().includes(q))
    const brand = params.get('brand'); if (brand) list = list.filter((p) => p.brand.slug === brand || p.brand.name.toLowerCase() === brand.toLowerCase())
    const category = params.get('category'); if (category) list = list.filter((p) => p.category.slug === category)
    const gender = params.get('gender'); if (gender) list = list.filter((p) => p.gender.toLowerCase() === gender.toLowerCase())
    if (params.get('admin') === 'true') list = products
    if (params.get('featured') === 'true') list = list.filter((p) => p.is_featured)
    data = list.slice(0, Number(params.get('limit') ?? 100)).map(productWire)
  } else if (path.startsWith('/products/')) {
    const id = byId('/products/'); const p = products.find((item) => String(item.id) === id || item.slug === id)
    if (path.endsWith('/reviews')) data = [{ id: 1, name: 'Nusrat Jahan', rating: 5, title: 'Beautiful dry down', review: 'Warm, elegant, and lasts all day.', created_at: stamp }]
    else if (path.includes('/variants')) data = p?.variants ?? []
    else data = p ? productWire(p) : productWire(products[0])
  } else if (path === '/brands') data = brands
  else if (path.startsWith('/brands/')) data = brands.find((b) => String(b.id) === byId('/brands/')) ?? brands[0]
  else if (path === '/categories') data = categories
  else if (path.startsWith('/categories/')) data = categories.find((b) => String(b.id) === byId('/categories/')) ?? categories[0]
  else if (path === '/collections') data = collections
  else if (path.startsWith('/collections/')) data = path.endsWith('/products') ? products.filter((p) => p.collections.some((c: any) => String(c.id) === byId('/collections/'))).map(productWire) : collections.find((c) => String(c.id) === byId('/collections/')) ?? collections[0]
  else if (path === '/favorites') data = favorites.map((id) => products.find((p) => p.id === id)).filter(Boolean).map((p) => ({ product: productWire(p) }))
  else if (path.startsWith('/favorites/')) { const id = Number(byId('/favorites/')); if (method === 'post') favorites = [...new Set([...favorites, id])]; if (method === 'delete') favorites = favorites.filter((x) => x !== id); data = { product: productWire(products.find((p) => p.id === id) ?? products[0]) } }
  else if (path === '/cart') {
    if (method === 'get') data = cartWire()
    else if (method === 'post') { const p = products.find((x) => x.id === Number(body.product_id)) ?? products[0]; const v = p.variants.find((x: any) => x.id === Number(body.variant_id)) ?? p.variants.find((x: any) => x.name === body.size) ?? p.variants[0]; const existing = cart.find((x) => x.product_id === p.id && x.variant_id === v.id); existing ? existing.quantity += Number(body.quantity ?? 1) : cart.push({ id: Date.now(), product_id: p.id, variant_id: v.id, size: v.name, quantity: Number(body.quantity ?? 1), unit_price: v.price, product: p }); data = cartWire() }
  } else if (path.startsWith('/cart/items/')) { const id = Number(byId('/cart/items/')); if (method === 'put') { const item = cart.find((x) => x.id === id); if (item) item.quantity = Number(body.quantity) }; if (method === 'delete') cart = cart.filter((x) => x.id !== id); data = cartWire() }
  else if (path === '/delivery-charges' || path === '/admin/delivery-charges') data = { inside_dhaka_charge: '80', outside_dhaka_charge: '130', free_shipping_min_subtotal: '6000', delivery_areas: ['inside_dhaka', 'outside_dhaka'] }
  else if (path === '/geo/divisions') data = { divisions: [{ name: 'Dhaka', districts: ['Dhaka', 'Gazipur', 'Narayanganj'] }, { name: 'Chattogram', districts: ['Chattogram', 'Cox’s Bazar'] }, { name: 'Rajshahi', districts: ['Rajshahi', 'Bogura'] }] }
  else if (path === '/account' || path === '/account/addresses') data = path === '/account' ? { first_name: 'Amina', last_name: 'Rahman', email: 'amina.rahman@example.com', phone: '+880 1712-345678' } : [{ id: 1, full_name: 'Amina Rahman', phone: '+880 1712-345678', address_line: 'House 12, Road 7, Dhanmondi', division: 'Dhaka', district: 'Dhaka', postal_code: '1209', delivery_area: 'inside_dhaka', is_default: true }]
  else if (path.startsWith('/account/addresses/')) data = { id: 1, full_name: 'Amina Rahman', phone: '+880 1712-345678', address_line: 'House 12, Road 7, Dhanmondi', division: 'Dhaka', district: 'Dhaka', postal_code: '1209', delivery_area: 'inside_dhaka', is_default: true }
  else if (path === '/checkout' && method === 'post') { const lines = cart.map((x) => { const p = products.find((y) => y.id === x.product_id); return { id: x.id, product_id: p.id, product_name: p.name, quantity: x.quantity, unit_price: x.unit_price, subtotal: x.quantity * x.unit_price, image_url: p.image_url } }); const subtotal = lines.reduce((n, x) => n + x.subtotal, 0); const order = { id: Date.now(), order_number: `SIO-DEMO-${Date.now().toString().slice(-5)}`, customer_id: 101, customer_name: 'Amina Rahman', customer_email: 'amina.rahman@example.com', phone: '+880 1712-345678', items: lines, subtotal, discount: 0, shipping_cost: subtotal >= 6000 ? 0 : 80, total: subtotal + (subtotal >= 6000 ? 0 : 80), status: 'pending', payment_status: 'pending', shipping_address: 'House 12, Road 7, Dhanmondi', address_city: 'Dhaka', address_postal_code: '1209', delivery_area: 'inside_dhaka', created_at: new Date().toISOString() }; rawOrders.unshift(order); cart = []; data = order }
  else if (path === '/account/orders' || path === '/orders') data = path === '/account/orders' ? rawOrders.filter((o) => o.customer_id === 101).map(orderWire) : rawOrders.map(orderWire)
  else if (path.startsWith('/account/orders/') || path.startsWith('/orders/')) { const segments = path.split('/').filter(Boolean); const id = Number(segments[segments.length - 1]); data = rawOrders.find((o) => o.id === id) ?? rawOrders[0] }
  else if (path.startsWith('/account/orders/') && path.endsWith('/cancel')) data = rawOrders.find((o) => String(o.id) === byId('/account/orders/')) ?? rawOrders[0]
  else if (path === '/customers') data = customers
  else if (path.startsWith('/customers/')) data = customers.find((customer) => String(customer.id) === byId('/customers/')) ?? customers[0]
  else if (path === '/admin/dashboard/summary') data = { metrics: [{ label: 'Total Revenue', value: 245800, trend: '+12.4%', icon: 'billing' }, { label: 'Total Orders', value: 148, trend: '+8.2%', icon: 'shopping_bag' }, { label: 'Total Customers', value: 96, trend: '+5.1%', icon: 'group' }, { label: 'Low Stock Items', value: 4, trend: 'Needs attention', icon: 'inventory_2' }], revenueSeries: [{ name: 'Revenue', data: [18000, 24000, 21000, 32000, 29000, 42000] }], statusBreakdown: [{ name: 'Delivered', value: 86 }, { name: 'Processing', value: 34 }, { name: 'Pending', value: 18 }, { name: 'Canceled', value: 10 }], lowStockProducts: products.slice(0, 3).map(productWire), recentOrders: rawOrders.slice(0, 3) }
  else if (path === '/admin/inventory') data = products.map(productWire)
  else if (path === '/coupons') data = [{ id: 1, code: 'WELCOME10', discount_type: 'percent', discount_value: 10, used_count: 18, usage_limit: 100, created_at: '2026-01-01', expires_at: '2027-01-01', is_active: true }, { id: 2, code: 'SIORA500', discount_type: 'fixed', discount_value: 500, used_count: 7, usage_limit: null, created_at: '2026-02-01', expires_at: '2027-02-01', is_active: true }]
  else if (path === '/homepage') data = { hero_slides: [{ id: 1, image: products[0].image_url, eyebrow: 'THE SIORA EDIT', title: 'Find your signature', cta_enabled: true, cta_label: 'Explore collection', cta_destination_type: 'all_products', cta_filters: [] }], men_section_image: products[2].image_url, women_section_image: products[1].image_url, footer_content: { brandTitle: 'SIORA', description: 'A considered fragrance house.', copyright: '© SIORA', socialLinks: [], sections: [] } }
  else if (path === '/admin/notifications' || path === '/admin/notifications/unread-count') data = path.endsWith('unread-count') ? { unread_count: notifications.filter((n) => !n.is_read).length } : { items: notifications, total: notifications.length, unread_count: notifications.filter((n) => !n.is_read).length, skip: 0, limit: 20 }
  else if (path === '/admin/notifications/ws-ticket') data = { ticket: 'demo-ticket' }
  else if (path.startsWith('/pages/')) data = { id: 1, slug: path.slice(7), title: 'About SIORA', content: '<p>Thoughtful fragrance, selected for you.</p>', meta_description: 'Our story', is_published: true, created_at: stamp, updated_at: stamp }
  else if (path === '/admin/pages/inquiries') data = [{ id: 1, name: 'Samira Chowdhury', email: 'samira@example.com', phone: '+880 1711-111111', subject: 'Scent recommendation', message: 'Could you recommend a fresh scent for daytime?', is_read: false, created_at: stamp }]
  else if (path.startsWith('/admin/pages/inquiries/')) data = { id: 1, name: 'Samira Chowdhury', email: 'samira@example.com', phone: '+880 1711-111111', subject: 'Scent recommendation', message: 'Could you recommend a fresh scent for daytime?', is_read: false, created_at: stamp }
  else if (path === '/admin/pages' || path === '/pages') data = [{ id: 1, slug: 'about', title: 'About SIORA', meta_description: 'Our story', is_published: true, updated_at: stamp }]
  else if (path.startsWith('/admin/pages/')) data = { id: 1, slug: 'about', title: 'About SIORA', content: '<p>Thoughtful fragrance, selected for you.</p>', meta_description: 'Our story', is_published: true, created_at: stamp, updated_at: stamp }
  else if (path === '/superadmin/admins') data = [{ id: 1, first_name: 'Demo', last_name: 'Administrator', email: 'admin@siora.demo', phone: '+880 1700-000000', role: 'super_admin', is_active: true, created_at: stamp }]
  else if (path === '/v1/support/public-config') data = { is_ai_enabled: true, ai_system_base_url: '', enable_logged_in_chat: true, enable_logged_in_call: true, enable_guest_chat: true, enable_guest_call: false }
  else if (path === '/v1/support/widget-session') data = { token: 'demo-support-token', expires_in: 1800 }
  else if (path === '/v1/admin/support/config') data = { ai_system_base_url: 'https://ai-support.example.com', api_key_prefix: 'ecom_live_demo...', has_api_key: true, is_ai_enabled: true, enable_logged_in_chat: true, enable_logged_in_call: true, enable_guest_chat: true, enable_guest_call: false, updated_at: stamp }
  else if (path === '/v1/admin/support/api-key/generate') data = { api_key: 'ecom_live_demo_simulated_key_123456', api_key_prefix: 'ecom_live_demo...', updated_at: stamp }
  else if (path === '/v1/admin/support/tickets') data = { items: [{ id: 1, ticket_number: 'TKT-2026-0001', customer_id: null, customer_name: null, customer_email: null, guest_name: 'Amina Rahman', guest_email: 'amina@example.com', order_id: null, order_number: null, subject: 'Delivery window inquiry', note: 'Customer asked for evening delivery.', status: 'OPEN', priority: 'MEDIUM', created_by_type: 'AI', created_by_name: 'AI Support Agent', created_at: stamp, updated_at: stamp }], total: 1, page: 1, limit: 20 }
  else if (path === '/notifications') data = { items: [], total: 0, unread_count: 0, skip: 0, limit: 20 }
  else if (path.startsWith('/')) data = method === 'get' ? [] : { success: true, message: 'Simulated in demo mode' }
  const result = response(config, data)
  return result
}
