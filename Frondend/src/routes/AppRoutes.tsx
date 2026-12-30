import { lazy, Suspense, type ReactElement } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { StorefrontLayout } from '../layouts/StorefrontLayout'
import { LoginPage } from '../pages/LoginPage'
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage'
import { RegisterPage } from '../pages/RegisterPage'
import { VerifyEmailPage } from '../pages/VerifyEmailPage'
import { ResetPasswordPage } from '../pages/ResetPasswordPage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { DemoModePage } from '../pages/DemoModePage'
import { AdminPageSkeleton } from '../components/ui/Skeleton'
import {
  CHECKOUT_AUTH_MESSAGE,
  ORDER_HISTORY_AUTH_MESSAGE,
  RequireAuth,
} from '../components/auth/AuthGuards'
import { useAuth } from '../context/AuthContext'
import { ACCESS_TOKEN_KEY } from '../constants/storage'
import { getAccessTokenRole, isAdminRole, isSuperAdminRole } from '../utils/auth'

/**
 * Storefront and admin pages are split into route chunks. The storefront shell
 * stays eager (so the header never disappears during navigation) and each
 * layout owns its own Suspense boundary around the outlet.
 *
 * This keeps the initial download free of the admin dashboard's charting
 * library and the TipTap editor, which together dominated the old single
 * 1.7 MB bundle.
 */
const AdminLayout = lazy(() =>
  import('../layouts/AdminLayout').then((module) => ({ default: module.AdminLayout })),
)

const HomePage = lazy(() =>
  import('../pages/HomePage').then((module) => ({ default: module.HomePage })),
)
const BrandsPage = lazy(() =>
  import('../pages/BrandsPage').then((module) => ({ default: module.BrandsPage })),
)
const ProductsPage = lazy(() =>
  import('../pages/ProductsPage').then((module) => ({ default: module.ProductsPage })),
)
const ProductDetailsPage = lazy(() =>
  import('../pages/ProductDetailsPage').then((module) => ({ default: module.ProductDetailsPage })),
)
const FavoritesPage = lazy(() =>
  import('../pages/FavoritesPage').then((module) => ({ default: module.FavoritesPage })),
)
const CartPage = lazy(() =>
  import('../pages/CartPage').then((module) => ({ default: module.CartPage })),
)
const CartDrawerPage = lazy(() =>
  import('../pages/CartDrawerPage').then((module) => ({ default: module.CartDrawerPage })),
)
const CheckoutPage = lazy(() =>
  import('../pages/CheckoutPage').then((module) => ({ default: module.CheckoutPage })),
)
const OrderConfirmationPage = lazy(() =>
  import('../pages/OrderConfirmationPage').then((module) => ({ default: module.OrderConfirmationPage })),
)
const AccountSettingsPage = lazy(() =>
  import('../pages/AccountSettingsPage').then((module) => ({ default: module.AccountSettingsPage })),
)
const OrderHistoryPage = lazy(() =>
  import('../pages/OrderHistoryPage').then((module) => ({ default: module.OrderHistoryPage })),
)
const OrderDetailsPage = lazy(() =>
  import('../pages/OrderDetailsPage').then((module) => ({ default: module.OrderDetailsPage })),
)
const ContentPage = lazy(() =>
  import('../pages/ContentPage').then((module) => ({ default: module.ContentPage })),
)
const ContactPage = lazy(() =>
  import('../pages/ContactPage').then((module) => ({ default: module.ContactPage })),
)

const AdminDashboardPage = lazy(() =>
  import('../pages/AdminDashboardPage').then((module) => ({ default: module.AdminDashboardPage })),
)
const AdminProductsPage = lazy(() =>
  import('../pages/AdminProductsPage').then((module) => ({ default: module.AdminProductsPage })),
)
const AdminVariantsPage = lazy(() =>
  import('../pages/AdminVariantsPage').then((module) => ({ default: module.AdminVariantsPage })),
)
const AdminCategoriesPage = lazy(() =>
  import('../pages/AdminCategoriesPage').then((module) => ({ default: module.AdminCategoriesPage })),
)
const AdminBrandsPage = lazy(() =>
  import('../pages/AdminBrandsPage').then((module) => ({ default: module.AdminBrandsPage })),
)
const AdminCollectionsPage = lazy(() =>
  import('../pages/AdminCollectionsPage').then((module) => ({ default: module.AdminCollectionsPage })),
)
const AdminInventoryPage = lazy(() =>
  import('../pages/AdminInventoryPage').then((module) => ({ default: module.AdminInventoryPage })),
)
const AdminNotificationsPage = lazy(() =>
  import('../pages/AdminNotificationsPage').then((module) => ({ default: module.AdminNotificationsPage })),
)
const AdminOrdersPage = lazy(() =>
  import('../pages/AdminOrdersPage').then((module) => ({ default: module.AdminOrdersPage })),
)
const CustomersPage = lazy(() =>
  import('../pages/CustomersPage').then((module) => ({ default: module.CustomersPage })),
)
const AdminUsersPage = lazy(() =>
  import('../pages/AdminUsersPage').then((module) => ({ default: module.AdminUsersPage })),
)
const AdminCouponsPage = lazy(() =>
  import('../pages/AdminCouponsPage').then((module) => ({ default: module.AdminCouponsPage })),
)
const AdminHomePageControlPage = lazy(() =>
  import('../pages/AdminHomePageControlPage').then((module) => ({ default: module.AdminHomePageControlPage })),
)
const AdminReportsPage = lazy(() =>
  import('../pages/AdminReportsPage').then((module) => ({ default: module.AdminReportsPage })),
)
const AdminDeliverySettingsPage = lazy(() =>
  import('../pages/AdminDeliverySettingsPage').then((module) => ({ default: module.AdminDeliverySettingsPage })),
)
const AdminSettingsPage = lazy(() =>
  import('../pages/AdminSettingsPage').then((module) => ({ default: module.AdminSettingsPage })),
)
const AdminPagesPage = lazy(() =>
  import('../pages/AdminPagesPage').then((module) => ({ default: module.AdminPagesPage })),
)
const AdminSupportSettingsPage = lazy(() =>
  import('../pages/AdminSupportSettingsPage').then((module) => ({ default: module.AdminSupportSettingsPage })),
)
const AdminSupportApiKeyPage = lazy(() =>
  import('../pages/AdminSupportApiKeyPage').then((module) => ({ default: module.AdminSupportApiKeyPage })),
)
const AdminSupportTicketsPage = lazy(() =>
  import('../pages/AdminSupportTicketsPage').then((module) => ({ default: module.AdminSupportTicketsPage })),
)

function SuperAdminRouteGuard({ children }: { children: ReactElement }) {
  const { user, isLoading } = useAuth()
  const role = user?.role ?? getAccessTokenRole(localStorage.getItem(ACCESS_TOKEN_KEY))

  if (isLoading) {
    return null
  }

  if (!isSuperAdminRole(role)) {
    return <Navigate to="/admin/dashboard" replace />
  }

  return children
}

function AdminRouteGuard() {
  const { user, isLoading } = useAuth()
  const role = user?.role ?? getAccessTokenRole(localStorage.getItem(ACCESS_TOKEN_KEY))

  if (isLoading) {
    return null
  }

  if (!isAdminRole(role)) {
    return <Navigate to="/" replace />
  }

  return (
    <Suspense
      fallback={(
        <div className="min-h-screen bg-slate-100 p-6 dark:bg-slate-950">
          <AdminPageSkeleton />
        </div>
      )}
    >
      <AdminLayout />
    </Suspense>
  )
}

function RedirectAdminAwayFromStorefront({ children }: { children: ReactElement }) {
  const { user, isLoading } = useAuth()
  const role = user?.role ?? getAccessTokenRole(localStorage.getItem(ACCESS_TOKEN_KEY))

  if (isLoading) {
    return null
  }

  if (isAdminRole(role)) {
    return <Navigate to="/admin/dashboard" replace />
  }

  return children
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="demo" element={<DemoModePage />} />
      <Route element={<StorefrontLayout />}>
        <Route
          index
          element={(
            <RedirectAdminAwayFromStorefront>
              <HomePage />
            </RedirectAdminAwayFromStorefront>
          )}
        />
        <Route path="brands" element={<BrandsPage />} />
        <Route path="products" element={<ProductsPage />} />
        <Route path="products/:slug" element={<ProductDetailsPage />} />
        <Route path="favorites" element={<FavoritesPage />} />
        <Route path="cart" element={<CartPage />} />
        <Route path="cart-drawer" element={<CartDrawerPage />} />
        <Route
          path="checkout"
          element={(
            <RequireAuth notice={CHECKOUT_AUTH_MESSAGE}>
              <CheckoutPage />
            </RequireAuth>
          )}
        />
        <Route
          path="order-confirmation/:orderId"
          element={(
            <RequireAuth notice={ORDER_HISTORY_AUTH_MESSAGE}>
              <OrderConfirmationPage />
            </RequireAuth>
          )}
        />
        <Route path="profile" element={<AccountSettingsPage />} />
        <Route path="settings" element={<AccountSettingsPage />} />
        {/* Customer order history. Auth-guarded like checkout: the API scopes every
            response to the bearer token's user, but the route should not render an
            empty shell for a signed-out visitor. */}
        <Route
          path="settings/history"
          element={(
            <RequireAuth notice={ORDER_HISTORY_AUTH_MESSAGE}>
              <OrderHistoryPage />
            </RequireAuth>
          )}
        />
        <Route
          path="settings/history/:orderId"
          element={(
            <RequireAuth notice={ORDER_HISTORY_AUTH_MESSAGE}>
              <OrderDetailsPage />
            </RequireAuth>
          )}
        />
        {/* Dynamic & Policy Pages */}
        <Route path="privacy-policy" element={<ContentPage slug="privacy-policy" />} />
        <Route path="terms" element={<ContentPage slug="terms" />} />
        <Route path="terms-and-conditions" element={<ContentPage slug="terms" />} />
        <Route path="refund-policy" element={<ContentPage slug="refund-policy" />} />
        <Route path="returns" element={<ContentPage slug="refund-policy" />} />
        <Route path="shipping-policy" element={<ContentPage slug="shipping-policy" />} />
        <Route path="delivery-info" element={<ContentPage slug="shipping-policy" />} />
        <Route path="about" element={<ContentPage slug="about" />} />
        <Route path="our-story" element={<ContentPage slug="about" />} />
        <Route path="authenticity-guarantee" element={<ContentPage slug="authenticity-guarantee" />} />
        <Route path="faq" element={<ContentPage slug="faq" />} />
        <Route path="contact" element={<ContactPage />} />
        <Route path="contact-us" element={<ContactPage />} />
        <Route path="pages/:slug" element={<ContentPage />} />
      </Route>
      <Route
        path="login"
        element={(
          <RedirectAdminAwayFromStorefront>
            <LoginPage />
          </RedirectAdminAwayFromStorefront>
        )}
      />
      <Route path="forgot-password" element={<ForgotPasswordPage />} />
      <Route path="register" element={<RegisterPage />} />
      <Route path="verify-email" element={<VerifyEmailPage />} />
      <Route path="dashboard" element={<Navigate to="/admin/dashboard" replace />} />
      <Route path="orders" element={<Navigate to="/admin/orders" replace />} />
      <Route path="customers" element={<Navigate to="/admin/customers" replace />} />
      <Route path="admin" element={<AdminRouteGuard />}>
        <Route index element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="dashboard" element={<AdminDashboardPage />} />
        <Route path="products" element={<AdminProductsPage />} />
        <Route path="variants" element={<AdminVariantsPage />} />
        <Route path="categories" element={<AdminCategoriesPage />} />
        <Route path="brands" element={<AdminBrandsPage />} />
        <Route path="collections" element={<AdminCollectionsPage />} />
        <Route path="inventory" element={<AdminInventoryPage />} />
        <Route path="notifications" element={<AdminNotificationsPage />} />
        <Route path="orders" element={<AdminOrdersPage />} />
        <Route path="customers" element={<CustomersPage />} />
        <Route
          path="admins"
          element={(
            <SuperAdminRouteGuard>
              <AdminUsersPage />
            </SuperAdminRouteGuard>
          )}
        />
        <Route path="coupons" element={<AdminCouponsPage />} />
        <Route path="home-page" element={<AdminHomePageControlPage />} />
        <Route path="pages" element={<AdminPagesPage />} />
        <Route path="reports" element={<AdminReportsPage />} />
        <Route path="delivery-charges" element={<AdminDeliverySettingsPage />} />
        <Route path="support" element={<Navigate to="/admin/support/settings" replace />} />
        <Route path="support/settings" element={<AdminSupportSettingsPage />} />
        <Route path="support/api-key" element={<AdminSupportApiKeyPage />} />
        <Route path="support/tickets" element={<AdminSupportTicketsPage />} />
        <Route path="settings" element={<AdminSettingsPage />} />
      </Route>
      <Route path="reset-password" element={<ResetPasswordPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
