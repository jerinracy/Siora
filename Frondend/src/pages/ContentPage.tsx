import { Link, useParams } from 'react-router-dom'
import { PageService } from '../api/services/PageService'
import { StateView } from '../components/common/StateView'
import { PageSkeleton } from '../components/ui/Skeleton'
import { useApiQuery } from '../hooks/useApiQuery'

interface ContentPageProps {
  slug?: string
}

export function ContentPage({ slug: propSlug }: ContentPageProps) {
  const params = useParams<{ slug: string }>()
  const resolvedSlug = propSlug ?? params.slug ?? ''

  const {
    data: page,
    isLoading,
    isError,
    refetch,
  } = useApiQuery({
    queryKey: ['cms-page', resolvedSlug],
    queryFn: () => PageService.getBySlug(resolvedSlug),
    enabled: Boolean(resolvedSlug),
  })

  if (isLoading) {
    return <PageSkeleton />
  }

  if (isError || !page) {
    return (
      <main className="mx-auto max-w-container-max px-margin-mobile py-16 md:px-margin-desktop">
        <StateView
          title="Page Not Found"
          description="The requested page could not be found or is currently not available."
          actionLabel="Return to Catalog"
          icon="error"
          onAction={() => {
            window.location.href = '/products'
          }}
        />
      </main>
    )
  }

  const formattedDate = new Date(page.updatedAt).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

  return (
    <main className="min-h-[70vh] bg-ivory-cream pb-24 pt-4 md:pt-8">
      <div className="mx-auto max-w-4xl px-margin-mobile md:px-margin-desktop">
        {/* Breadcrumb Navigation */}
        <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center space-x-2 text-xs uppercase tracking-widest text-on-surface-variant">
          <Link to="/" className="transition hover:text-champagne-gold">
            Home
          </Link>
          <span>/</span>
          <span className="font-medium text-onyx-black">{page.title}</span>
        </nav>

        {/* Page Header */}
        <header className="mb-10 border-b border-outline-variant/40 pb-8">
          <p className="font-label-lg text-xs uppercase tracking-[0.3em] text-champagne-gold">
            The House of SIORA
          </p>
          <h1 className="mt-2 font-display-lg text-3xl text-onyx-black md:text-5xl">
            {page.title}
          </h1>
          <div className="mt-4 flex flex-wrap items-center gap-4 text-xs tracking-wider text-on-surface-variant">
            <span>Last Updated: {formattedDate}</span>
          </div>
        </header>

        {/* Main Content Body */}
        <article className="rounded-2xl border border-[#e6e0d5] bg-pure-white p-6 shadow-sm md:p-12">
          <div
            className="siora-rich-text max-w-none text-slate-800"
            dangerouslySetInnerHTML={{ __html: page.content }}
          />
        </article>

        {/* Help & Support Footer Prompt */}
        <div className="mt-12 flex flex-col items-center justify-between gap-4 rounded-xl border border-champagne-gold/30 bg-[#f7f2ea] p-6 text-center sm:flex-row sm:text-left">
          <div>
            <h4 className="font-headline-md text-base text-onyx-black">
              Need personalized assistance?
            </h4>
            <p className="mt-1 text-xs text-on-surface-variant">
              Our fragrance advisors are available to answer inquiries regarding your orders and scent selection.
            </p>
          </div>
          <Link
            to="/contact"
            className="shrink-0 rounded-full bg-onyx-black px-6 py-2.5 text-xs font-semibold uppercase tracking-widest text-pure-white transition hover:bg-champagne-gold hover:text-pure-white"
          >
            Contact Concierge
          </Link>
        </div>
      </div>
    </main>
  )
}
export default ContentPage
