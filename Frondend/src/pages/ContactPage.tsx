import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { PageService } from '../api/services/PageService'
import { MaterialIcon } from '../components/ui/MaterialIcon'
import { PageSkeleton } from '../components/ui/Skeleton'
import { useApiQuery } from '../hooks/useApiQuery'
import { ContactInquiryPayload } from '../types/models'

const INQUIRY_SUBJECTS = [
  'Order Status & Tracking',
  'Fragrance Recommendation',
  'Returns & Exchanges',
  'Corporate Gifting & Events',
  'Press & Collaboration',
  'General Inquiry',
]

export function ContactPage() {
  const { data: page, isLoading } = useApiQuery({
    queryKey: ['cms-page', 'contact'],
    queryFn: () => PageService.getBySlug('contact'),
  })

  const [formData, setFormData] = useState<ContactInquiryPayload>({
    name: '',
    email: '',
    phone: '',
    subject: INQUIRY_SUBJECTS[0],
    order_id: '',
    message: '',
  })

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)
    setErrorMessage(null)
    setSuccessMessage(null)

    try {
      const response = await PageService.submitContactInquiry(formData)
      setSuccessMessage(response.message || 'Thank you! Your message has been sent to our concierge team.')
      setFormData({
        name: '',
        email: '',
        phone: '',
        subject: INQUIRY_SUBJECTS[0],
        order_id: '',
        message: '',
      })
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Unable to send message. Please try again or reach us via email.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoading) {
    return <PageSkeleton />
  }

  return (
    <main className="min-h-[75vh] bg-ivory-cream pb-24 pt-4 md:pt-8">
      <div className="mx-auto max-w-6xl px-margin-mobile md:px-margin-desktop">
        {/* Breadcrumb Navigation */}
        <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center space-x-2 text-xs uppercase tracking-widest text-on-surface-variant">
          <Link to="/" className="transition hover:text-champagne-gold">
            Home
          </Link>
          <span>/</span>
          <span className="font-medium text-onyx-black">Contact Concierge</span>
        </nav>

        {/* Page Header */}
        <header className="mb-12 border-b border-outline-variant/40 pb-8 text-center md:text-left">
          <p className="font-label-lg text-xs uppercase tracking-[0.3em] text-champagne-gold">
            Dedicated Customer Care
          </p>
          <h1 className="mt-2 font-display-lg text-3xl text-onyx-black md:text-5xl">
            Client Care Concierge
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-on-surface-variant">
            Whether seeking a signature fragrance consultation or inquiring about an order, our advisors are delighted to assist.
          </p>
        </header>

        {/* Two-Column Layout */}
        <div className="grid gap-12 lg:grid-cols-12">
          {/* Left Column: Admin-Managed Information & Atelier Details */}
          <section className="space-y-8 lg:col-span-5">
            <div className="rounded-2xl border border-[#e6e0d5] bg-pure-white p-6 shadow-sm sm:p-8">
              <h2 className="font-headline-md text-xl text-onyx-black">Atelier & Direct Assistance</h2>
              {page?.content ? (
                <div
                  className="siora-rich-text mt-4 text-sm text-slate-700"
                  dangerouslySetInnerHTML={{ __html: page.content }}
                />
              ) : (
                <div className="mt-4 space-y-4 text-sm text-slate-700">
                  <div>
                    <h3 className="font-semibold text-onyx-black">Flagship Atelier</h3>
                    <p className="mt-1">Gulshan Avenue, Dhaka 1212, Bangladesh</p>
                  </div>
                  <div>
                    <h3 className="font-semibold text-onyx-black">Direct Contacts</h3>
                    <p className="mt-1">Hotline: +880 1700-000000</p>
                    <p>Email: concierge@siora.com</p>
                  </div>
                </div>
              )}

              <div className="mt-8 border-t border-outline-variant/30 pt-6">
                <h3 className="text-xs font-semibold uppercase tracking-widest text-on-surface-variant">
                  Quick Actions
                </h3>
                <div className="mt-3 flex flex-wrap gap-3">
                  <a
                    href="mailto:concierge@siora.com"
                    className="flex items-center gap-2 rounded-full border border-outline-variant/60 bg-ivory-cream px-4 py-2 text-xs font-medium text-onyx-black transition hover:border-champagne-gold"
                  >
                    <MaterialIcon name="mail" className="text-sm text-champagne-gold" />
                    Send Email
                  </a>
                  <a
                    href="tel:+8801700000000"
                    className="flex items-center gap-2 rounded-full border border-outline-variant/60 bg-ivory-cream px-4 py-2 text-xs font-medium text-onyx-black transition hover:border-champagne-gold"
                  >
                    <MaterialIcon name="call" className="text-sm text-champagne-gold" />
                    Call Hotline
                  </a>
                </div>
              </div>
            </div>

            {/* Reassurance Card */}
            <div className="rounded-2xl border border-champagne-gold/30 bg-[#f9f5ed] p-6">
              <div className="flex items-start gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-champagne-gold/20 text-champagne-gold">
                  <MaterialIcon name="verified" className="text-xl" />
                </div>
                <div>
                  <h3 className="font-headline-md text-base text-onyx-black">Bespoke Fragrance Advice</h3>
                  <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">
                    Unsure which perfume accord compliments your season or personality? Mention your preferred notes in the form and our certified noses will craft custom recommendations.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Right Column: Inquiry Form */}
          <section className="lg:col-span-7">
            <div className="rounded-2xl border border-[#e6e0d5] bg-pure-white p-6 shadow-sm sm:p-10">
              <h2 className="font-headline-md text-2xl text-onyx-black">Send a Message</h2>
              <p className="mt-1 text-xs text-on-surface-variant">
                Our concierge desk typically responds within 24 hours.
              </p>

              {successMessage ? (
                <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-emerald-800">
                  <div className="flex items-center gap-3">
                    <MaterialIcon name="check_circle" className="text-2xl text-emerald-600" />
                    <h3 className="font-semibold">Message Delivered</h3>
                  </div>
                  <p className="mt-2 text-sm">{successMessage}</p>
                  <button
                    type="button"
                    onClick={() => setSuccessMessage(null)}
                    className="mt-4 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
                  >
                    Send Another Message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-6 space-y-5">
                  {errorMessage ? (
                    <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-700">
                      {errorMessage}
                    </div>
                  ) : null}

                  <div className="grid gap-5 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium uppercase tracking-wider text-onyx-black" htmlFor="contact-name">
                        Full Name *
                      </label>
                      <input
                        id="contact-name"
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="e.g. Eleanor Vance"
                        className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-onyx-black transition focus:border-champagne-gold focus:outline-none focus:ring-1 focus:ring-champagne-gold"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium uppercase tracking-wider text-onyx-black" htmlFor="contact-email">
                        Email Address *
                      </label>
                      <input
                        id="contact-email"
                        type="email"
                        required
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="e.g. eleanor@example.com"
                        className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-onyx-black transition focus:border-champagne-gold focus:outline-none focus:ring-1 focus:ring-champagne-gold"
                      />
                    </div>
                  </div>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium uppercase tracking-wider text-onyx-black" htmlFor="contact-phone">
                        Phone Number (Optional)
                      </label>
                      <input
                        id="contact-phone"
                        type="tel"
                        value={formData.phone ?? ''}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        placeholder="e.g. +880 1700-000000"
                        className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-onyx-black transition focus:border-champagne-gold focus:outline-none focus:ring-1 focus:ring-champagne-gold"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium uppercase tracking-wider text-onyx-black" htmlFor="contact-order-id">
                        Order Number (If applicable)
                      </label>
                      <input
                        id="contact-order-id"
                        type="text"
                        value={formData.order_id ?? ''}
                        onChange={(e) => setFormData({ ...formData, order_id: e.target.value })}
                        placeholder="e.g. #ORD-1042"
                        className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-onyx-black transition focus:border-champagne-gold focus:outline-none focus:ring-1 focus:ring-champagne-gold"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium uppercase tracking-wider text-onyx-black" htmlFor="contact-subject">
                      Subject *
                    </label>
                    <select
                      id="contact-subject"
                      required
                      value={formData.subject}
                      onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-onyx-black transition focus:border-champagne-gold focus:outline-none focus:ring-1 focus:ring-champagne-gold"
                    >
                      {INQUIRY_SUBJECTS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium uppercase tracking-wider text-onyx-black" htmlFor="contact-message">
                      Message *
                    </label>
                    <textarea
                      id="contact-message"
                      rows={5}
                      required
                      value={formData.message}
                      onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                      placeholder="Please describe how our concierge can assist you..."
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-4 text-sm text-onyx-black transition focus:border-champagne-gold focus:outline-none focus:ring-1 focus:ring-champagne-gold"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full rounded-full bg-onyx-black py-3.5 text-xs font-semibold uppercase tracking-[0.2em] text-pure-white transition hover:bg-champagne-gold hover:text-onyx-black disabled:opacity-60"
                  >
                    {isSubmitting ? 'Transmitting to Concierge...' : 'Send Inquiry'}
                  </button>
                </form>
              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  )
}
export default ContactPage

