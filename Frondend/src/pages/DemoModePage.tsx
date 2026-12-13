import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { DEMO_SESSION_KEY } from '../api/demo'

function makeDemoToken(role: 'customer' | 'admin') {
  const payload = btoa(JSON.stringify({ role: role === 'admin' ? 'super_admin' : 'customer' }))
    .replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_')
  return `demo.${payload}.session`
}

export function DemoModePage() {
  const navigate = useNavigate()
  const { loginWithTokens } = useAuth()

  const enter = (role: 'customer' | 'admin') => {
    localStorage.setItem(DEMO_SESSION_KEY, role)
    loginWithTokens(
      role === 'admin'
        ? { id: 1, name: 'Siora Admin', email: 'admin@siora.demo', role: 'super_admin' }
        : { id: 101, name: 'Amina Rahman', email: 'amina.rahman@example.com', role: 'customer' },
      makeDemoToken(role),
      `demo-${role}-refresh`,
    )
    navigate(role === 'admin' ? '/admin/dashboard' : '/products', { replace: true })
  }

  return (
    <main className="min-h-screen bg-[#f8f5ef] px-5 py-16 text-[#191816] sm:py-24">
      <div className="mx-auto max-w-4xl">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#92764a]">SIORA · Interactive preview</p>
        <h1 className="mt-4 max-w-2xl font-serif text-4xl leading-tight sm:text-6xl">Explore the whole store, safely.</h1>
        <p className="mt-5 max-w-2xl text-base leading-7 text-[#69645d]">Choose a sample account to explore the customer storefront or the complete admin workspace. Products, orders, and dashboard data are provided locally for this preview.</p>
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          <button onClick={() => enter('customer')} className="group rounded-[28px] border border-[#e4dacb] bg-white p-7 text-left shadow-sm transition hover:-translate-y-1 hover:border-[#b89a67] hover:shadow-xl" type="button">
            <span className="text-xs uppercase tracking-[0.22em] text-[#92764a]">Shopper account</span>
            <h2 className="mt-3 text-2xl font-semibold">Customer experience</h2>
            <p className="mt-3 text-sm leading-6 text-[#69645d]">Browse products and variants, save favorites, manage your bag, complete a sample checkout, then follow order history and delivery tracking.</p>
            <span className="mt-7 inline-flex rounded-full bg-[#191816] px-5 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-white transition group-hover:bg-[#92764a]">Enter as customer →</span>
          </button>
          <button onClick={() => enter('admin')} className="group rounded-[28px] border border-[#e4dacb] bg-white p-7 text-left shadow-sm transition hover:-translate-y-1 hover:border-[#b89a67] hover:shadow-xl" type="button">
            <span className="text-xs uppercase tracking-[0.22em] text-[#92764a]">Staff account</span>
            <h2 className="mt-3 text-2xl font-semibold">Admin workspace</h2>
            <p className="mt-3 text-sm leading-6 text-[#69645d]">Explore dashboard analytics, catalog, variants, inventory, orders, customers, admin users, coupons, content, reports, and settings.</p>
            <span className="mt-7 inline-flex rounded-full bg-[#191816] px-5 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-white transition group-hover:bg-[#92764a]">Enter as admin →</span>
          </button>
        </div>
        <p className="mt-7 text-center text-xs text-[#827c72]">Demo activity is simulated in your browser. No changes are sent to the store.</p>
      </div>
    </main>
  )
}
