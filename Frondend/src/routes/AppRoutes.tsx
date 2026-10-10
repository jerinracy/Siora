import { ReactElement } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AdminLayout } from '../layouts/AdminLayout'
import { StorefrontLayout } from '../layouts/StorefrontLayout'
import { AccountSettingsPage } from '../pages/AccountSettingsPage'
import { AdminSettingsPage } from '../pages/AdminSettingsPage'
import { AdminDashboardPage } from '../pages/AdminDashboardPage'
import { AdminDeliverySettingsPage } from '../pages/AdminDeliverySettingsPage'
import { AdminInventoryPage } from '../pages/AdminInventoryPage'
import { AdminNotificationsPage } from '../pages/AdminNotificationsPage'
import { AdminOrdersPage } from '../pages/AdminOrdersPage'
import { AdminProductsPage } from '../pages/AdminProductsPage'
import { AdminCategoriesPage } from '../pages/AdminCategoriesPage'
import { AdminBrandsPage } from '../pages/AdminBrandsPage'
import { AdminCollectionsPage } from '../pages/AdminCollectionsPage'
import { AdminCouponsPage } from '../pages/AdminCouponsPage'
import { AdminHomePageControlPage } from '../pages/AdminHomePageControlPage'
import { AdminReportsPage } from '../pages/AdminReportsPage'
import { CartDrawerPage } from '../pages/CartDrawerPage'
import { BrandsPage } from '../pages/BrandsPage'
import { CartPage } from '../pages/CartPage'
import { CheckoutPage } from '../pages/CheckoutPage'
import { CustomersPage } from '../pages/CustomersPage'
import { FavoritesPage } from '../pages/FavoritesPage'
import { HomePage } from '../pages/HomePage'
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage'
import { LoginPage } from '../pages/LoginPage'
import { RegisterPage } from '../pages/RegisterPage'
import { VerifyEmailPage } from '../pages/VerifyEmailPage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { OrderDetailsPage } from '../pages/OrderDetailsPage'
import { OrderHistoryPage } from '../pages/OrderHistoryPage'
import { ProductDetailsPage } from '../pages/ProductDetailsPage'
import { ProductsPage } from '../pages/ProductsPage'
import { ResetPasswordPage } from '../pages/ResetPasswordPage'
import { AdminUsersPage } from '../pages/AdminUsersPage'
import {
  CHECKOUT_AUTH_MESSAGE,
  ORDER_HISTORY_AUTH_MESSAGE,
  RequireAuth,
} from '../components/auth/AuthGuards'
import { useAuth } from '../context/AuthContext'
import { ACCESS_TOKEN_KEY } from '../constants/storage'
import { getAccessTokenRole, isAdminRole, isSuperAdminRole } from '../utils/auth'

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

  return <AdminLayout />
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
        <Route path="products" element={<AdminProductsPage />} />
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
        <Route path="reports" element={<AdminReportsPage />} />
        <Route path="delivery-charges" element={<AdminDeliverySettingsPage />} />
        <Route path="settings" element={<AdminSettingsPage />} />
      </Route>
      <Route path="reset-password" element={<ResetPasswordPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
