# Siora Frontend API Inventory

This file lists the API endpoints currently defined or used by the frontend. It is grouped by app area and page.

## API Client

- Base API client: `src/api/axios.ts`
- Endpoint constants: `src/api/endpoints.ts`
- Service files: `src/api/services/*`

## Global APIs

These APIs run through providers, layouts, or axios interceptors and may affect multiple pages.

| API | Method | Frontend usage |
|---|---:|---|
| `/auth/me` | GET | `AuthProvider` loads current user when an access token exists |
| `/auth/logout` | POST | `AuthProvider.logout`, used from admin and storefront headers |
| `/auth/refresh` | POST | Axios interceptor retries after `401` |
| `/cart` | GET | `CartProvider` loads cart on app start |
| `/cart` | POST | Add product to cart |
| `/cart/items/:id` | PUT | Update cart item quantity |
| `/cart/items/:id` | DELETE | Remove or clear cart items |
| `/favorites` | GET | `FavoritesProvider` loads authenticated user favorites |
| `/favorites/:id` | POST | Add product to favorites |
| `/favorites/:id` | DELETE | Remove product from favorites |
| `/homepage` | GET | `HomePageContentProvider`, storefront homepage, storefront footer |

## Storefront Pages

| Page / route | APIs used |
|---|---|
| `/` - `HomePage` | `GET /homepage`, `GET /products`, `GET /brands` |
| `/brands` - `BrandsPage` | `GET /brands` |
| `/products` - `ProductsPage` | `GET /products`, `GET /brands` |
| `/products/:slug` - `ProductDetailsPage` | `GET /products/:id`, `GET /products/:id/reviews`, `POST /products/:id/reviews`, `POST /media/upload`, cart APIs, favorite APIs |
| `/favorites` - `FavoritesPage` | Favorites context: `GET /favorites`, `DELETE /favorites/:id`; product cards can also call favorite/cart APIs |
| `/cart` - `CartPage` | Cart context: `GET /cart`, `PUT /cart/items/:id`, `DELETE /cart/items/:id` |
| `/cart-drawer` - `CartDrawerPage` | Cart context: `GET /cart` |
| `/checkout` - `CheckoutPage` | `POST /checkout`, then `GET /cart` through cart refresh |
| `/profile` - `AccountSettingsPage` | No account API currently wired; reads user from auth context |
| `/settings` - `AccountSettingsPage` | No account API currently wired; reads user from auth context |
| `/login` - `LoginPage` | `POST /auth/login` |
| Storefront auth modal | No real auth API; uses local design tokens for login/signup/forgot-password |

## Admin Pages

`AdminLayout` wraps admin pages with `AdminCatalogProvider` and `NotificationProvider`, so `GET /products` can load for admin routes even when the current page does not visibly use product data, and one notifications WebSocket is shared by every admin page.

| Page / route | APIs used |
|---|---|
| `/admin/dashboard` - `AdminDashboardPage` | `GET /admin/dashboard/summary`, admin catalog `GET /products` |
| `/admin/products` - `AdminProductsPage` | `GET /products`, `POST /products`, `PUT /products/:id`, `POST /media/upload` |
| `/admin/inventory` - `AdminInventoryPage` | `GET /products`, `POST /products`, `PUT /products/:id`, `DELETE /products/:id`, `POST /media/upload`; opens a product when deep-linked as `/admin/inventory?product=<id>` |
| `/admin/notifications` - `AdminNotificationsPage` | `GET /admin/notifications` (paged/filtered), `PATCH /admin/notifications/:id/read`, `PATCH /admin/notifications/read-all` |
| `/admin/orders` - `AdminOrdersPage` | `GET /orders`, `PATCH /orders/:id/status` |
| `/admin/customers` - `CustomersPage` | `GET /customers` |
| `/admin/coupons` - `AdminCouponsPage` | `GET /coupons`, `POST /coupons` |
| `/admin/home-page` - `AdminHomePageControlPage` | `GET /homepage`, `PUT /homepage`, likely `POST /media/upload` through media upload fields |
| `/admin/reports` - `AdminReportsPage` | `GET /admin/dashboard/summary`, admin catalog `GET /products` |
| `/admin/settings` - `AccountSettingsPage` | No account API currently wired; reads user from auth context |

## Service-by-Service Endpoint List

### AuthService

| Service method | API | Method |
|---|---|---:|
| `login` | `/auth/login` | POST |
| `register` | `/auth/register` | POST |
| `logout` | `/auth/logout` | POST |
| `me` | `/auth/me` | GET |

### AccountService

| Service method | API | Method |
|---|---|---:|
| `get` | `/account` | GET |
| `update` | `/account` | PUT |
| `updatePassword` | `/settings/password` | PUT |

### ProductService

| Service method | API | Method |
|---|---|---:|
| `getAll` | `/products` | GET |
| `getById` | `/products/:id` | GET |
| `create` | `/products` | POST |
| `update` | `/products/:id` | PUT |
| `delete` | `/products/:id` | DELETE |
| `search` | `/products?q=:query` | GET |

### ReviewService

| Service method | API | Method |
|---|---|---:|
| `getByProduct` | `/products/:id/reviews` | GET |
| `create` | `/products/:id/reviews` | POST |

### BrandService

| Service method | API | Method |
|---|---|---:|
| `getAll` | `/brands` | GET |

### CartService

| Service method | API | Method |
|---|---|---:|
| `get` | `/cart` | GET |
| `add` | `/cart` | POST |
| `update` | `/cart/items/:id` | PUT |
| `delete` | `/cart/items/:id` | DELETE |
| `checkout` | `/checkout` | POST |

### FavoriteService

| Service method | API | Method |
|---|---|---:|
| `getAll` | `/favorites` | GET |
| `add` | `/favorites/:id` | POST |
| `remove` | `/favorites/:id` | DELETE |

### OrderService

| Service method | API | Method |
|---|---|---:|
| `getAll` | `/orders` | GET |
| `getById` | `/orders/:id` | GET |
| `create` | `/orders` | POST |
| `update` | `/orders/:id` | PUT |
| `delete` | `/orders/:id` | DELETE |
| `search` | `/orders?q=:query` | GET |
| `updateStatus` | `/orders/:id/status` | PATCH |
| `getMyOrders` | `/account/orders` | GET |
| `getMyOrder` | `/account/orders/:id` | GET |
| `cancelMyOrder` | `/account/orders/:id/cancel` | POST |

`/orders*` is the staff surface. The customer-scoped order history lives under
`/account/orders` so it is never routed through the staff auth guard. All three
resolve the customer from the bearer token, are scoped by `user_id` in the query,
and return 404 for an order the caller does not own. `cancelMyOrder` only
succeeds while the order is still `pending`; it answers 409 otherwise, and the
status change is a conditional `UPDATE` so a concurrently confirmed order is
never overwritten.

### CustomerService

| Service method | API | Method |
|---|---|---:|
| `getAll` | `/customers` | GET |
| `getById` | `/customers/:id` | GET |
| `create` | `/customers` | POST |
| `update` | `/customers/:id` | PUT |
| `delete` | `/customers/:id` | DELETE |
| `search` | `/customers?q=:query` | GET |

### CouponService

| Service method | API | Method |
|---|---|---:|
| `getAll` | `/coupons` | GET |
| `create` | `/coupons` | POST |

### DashboardService

| Service method | API | Method |
|---|---|---:|
| `getSummary` | `/admin/dashboard/summary` | GET |

### NotificationService

| Service method | API | Method |
|---|---|---:|
| `getAll` | `/admin/notifications` | GET |
| `getUnreadCount` | `/admin/notifications/unread-count` | GET |
| `markAsRead` | `/admin/notifications/:id/read` | PATCH |
| `markAllAsRead` | `/admin/notifications/read-all` | PATCH |
| `createWsTicket` | `/admin/notifications/ws-ticket` | POST |

Plus the WebSocket `GET /admin/notifications/ws?ticket=<short-lived ticket>` (not an axios call), which pushes
`{"event": "notification.created", "data": {...}}` envelopes to connected admins.

### HomePageService

| Service method | API | Method |
|---|---|---:|
| `get` | `/homepage` | GET |
| `update` | `/homepage` | PUT |

### MediaService

| Service method | API | Method |
|---|---|---:|
| `upload` | `/media/upload` | POST |

## Defined But Not Currently Used By Pages

These endpoints or service methods exist in the frontend API layer but are not currently wired into active page behavior.

- `POST /auth/register`
- `GET /account`
- `PUT /account`
- `PUT /settings/password`
- `GET /customers/:id`
- `POST /customers`
- `PUT /customers/:id`
- `DELETE /customers/:id`
- `GET /customers?q=:query`
- `GET /orders/:id`
- `POST /orders`
- `PUT /orders/:id`
- `DELETE /orders/:id`
- `GET /orders?q=:query`
- `GET /products?q=:query`
- `/categories`
- `/admin/inventory`
