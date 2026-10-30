import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Swiper, SwiperSlide } from 'swiper/react'
import { Autoplay } from 'swiper/modules'
import type { Swiper as SwiperInstance } from 'swiper'
import 'swiper/css'
import { ProductCard } from '../components/common/ProductCard'
import { BrandLogoMarquee } from '../components/common/BrandLogoMarquee'
import { HomePageMedia } from '../components/common/HomePageMedia'
import { StateView } from '../components/common/StateView'
import { HomePageSkeleton, ProductCardSkeleton } from '../components/ui/Skeleton'
import { Button } from '../components/ui/Button'
import { MaterialIcon } from '../components/ui/MaterialIcon'
import { useHomePageContent } from '../context/HomePageContentContext'
import { useApiQuery } from '../hooks/useApiQuery'
import { ProductService } from '../api/services/ProductService'
import { BrandService } from '../api/services/BrandService'
import { CategoryService } from '../api/services/CategoryService'
import { CollectionService } from '../api/services/CollectionService'
import { hasSliderCta, resolveSliderDestination } from '../utils/sliderDestination'

/** Existing "New Arrival" destination, matching the storefront nav link. */
const NEW_ARRIVAL_PATH = '/products?sort=new'

export function HomePage() {
  const { content, isLoading: homepageLoading, isError: homepageError, refetch } = useHomePageContent()
  const productsQuery = useApiQuery({ queryKey: ['products', 'home'], queryFn: () => ProductService.getAll({ limit: 10 }) })
  const brandsQuery = useApiQuery({ queryKey: ['brands'], queryFn: () => BrandService.getAll() })
  const categoriesQuery = useApiQuery({ queryKey: ['categories'], queryFn: () => CategoryService.getAll() })
  const collectionsQuery = useApiQuery({ queryKey: ['collections'], queryFn: () => CollectionService.getAll() })
  const navigate = useNavigate()
  const swiperRef = useRef<SwiperInstance | null>(null)
  const [activeSlide, setActiveSlide] = useState(0)

  const slideLookup = {
    category: (id: number | string) => {
      const match = categoriesQuery.data?.find((category) => String(category.id) === String(id))
      return match ? { slug: match.slug, name: match.name } : undefined
    },
    collection: (id: number | string) => {
      const match = collectionsQuery.data?.find((collection) => String(collection.id) === String(id))
      return match ? { slug: match.slug, name: match.name } : undefined
    },
  }

  if (homepageLoading) {
    return <HomePageSkeleton />
  }

  if (homepageError || !content) {
    return (
      <main>
        <StateView title="Could not load homepage" description="Unable to load homepage content from the API." actionLabel="Retry" onAction={() => void refetch()} icon="error" />
      </main>
    )
  }

  const { heroSlides, menSectionImage, womenSectionImage } = content
  const products = productsQuery.data ?? []
  const brands = brandsQuery.data ?? []

  return (
    <main>
      <section className="mx-auto max-w-container-max px-margin-mobile pt-4 md:px-margin-desktop md:pt-6">
        <div className="siora-hero-frame relative aspect-[1.91/1] w-full max-h-[582px] min-h-[322px] overflow-hidden rounded-[28px] border border-[#d8d3c8] bg-onyx-black shadow-siora md:min-h-[462px]">
          <Swiper
            autoplay={{ delay: 5500, disableOnInteraction: true, pauseOnMouseEnter: true }}
            className="h-full"
            loop
            modules={[Autoplay]}
            onSlideChange={(swiper) => setActiveSlide(swiper.realIndex)}
            onSwiper={(swiper) => {
              swiperRef.current = swiper
            }}
            speed={500}
          >
            {heroSlides.map((slide, index) => (
              <SwiperSlide key={slide.id}>
                <div className="relative h-full w-full overflow-hidden">
                  <HomePageMedia
                    alt={slide.title}
                    autoPlay
                    className="h-full w-full object-cover opacity-85"
                    eager={index === 0}
                    loop
                    muted
                    src={slide.image}
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-onyx-black/70 via-onyx-black/15 to-transparent" />
                  <div className="absolute inset-y-0 left-0 flex w-full items-center px-8 md:px-14">
                    <div className="max-w-xl space-y-5">
                      <span className="block font-label-lg text-label-lg uppercase tracking-[0.32em] text-champagne-gold">{slide.eyebrow}</span>
                      <h1 className="font-display-lg text-4xl leading-tight text-pure-white md:text-6xl">{slide.title}</h1>
                      {hasSliderCta(slide) ? (
                        <Link
                          className="inline-block bg-pure-white px-8 py-3 font-label-lg text-label-lg uppercase tracking-widest text-onyx-black transition-all duration-300 hover:bg-champagne-gold hover:text-pure-white"
                          to={resolveSliderDestination(slide, slideLookup).to}
                        >
                          {resolveSliderDestination(slide, slideLookup).label}
                        </Link>
                      ) : null}
                    </div>
                  </div>
                </div>
              </SwiperSlide>
            ))}
          </Swiper>
          <button
            type="button"
            className="absolute left-5 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/40 bg-white/15 text-pure-white backdrop-blur-sm transition-colors hover:bg-white hover:text-onyx-black md:flex"
            aria-label="Previous slide"
            onClick={() => swiperRef.current?.slidePrev()}
          >
            <MaterialIcon name="chevron_left" />
          </button>
          <button
            type="button"
            className="absolute right-5 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/40 bg-white/15 text-pure-white backdrop-blur-sm transition-colors hover:bg-white hover:text-onyx-black md:flex"
            aria-label="Next slide"
            onClick={() => swiperRef.current?.slideNext()}
          >
            <MaterialIcon name="chevron_right" />
          </button>
          <div className="absolute bottom-6 left-1/2 z-10 flex -translate-x-1/2 gap-2.5">
            {heroSlides.map((slide, index) => (
              <button
                type="button"
                aria-label={`Go to slide ${index + 1}`}
                className={`h-2 rounded-full transition-all duration-300 ${index === activeSlide ? 'w-8 bg-pure-white' : 'w-2 bg-pure-white/55'}`}
                key={slide.id}
                onClick={() => swiperRef.current?.slideToLoop(index)}
              />
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-container-max px-margin-mobile py-section-gap md:px-margin-desktop">
        <div className="mb-stack-lg border-b border-outline-variant/30 pb-stack-md">
          <p className="font-label-lg text-label-lg uppercase tracking-[0.3em] text-champagne-gold">Featured Collections</p>
          <h2 className="mt-2 font-headline-lg text-headline-lg text-onyx-black">Curated for every signature mood</h2>
        </div>
        <div className="grid gap-gutter md:grid-cols-2">
          <Link className="group relative aspect-[1.95/1] overflow-hidden rounded-[28px] border border-[#d8d3c8] bg-onyx-black shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg" to="/products?gender=men">
            <HomePageMedia
              alt="For Men collection"
              autoPlay
              className="h-full w-full object-cover opacity-70 transition-transform duration-700 group-hover:scale-105"
              loop
              muted
              src={menSectionImage}
            />
            <div className="absolute inset-0 flex items-end bg-gradient-to-t from-onyx-black/80 via-onyx-black/20 to-transparent p-8">
              <div>
                <p className="font-label-lg text-label-lg uppercase tracking-[0.3em] text-champagne-gold">Collections</p>
                <h3 className="mt-2 font-headline-lg text-headline-lg text-pure-white">For Men</h3>
                <span className="mt-4 inline-flex rounded-full border border-white/30 bg-white/10 px-4 py-2 text-sm font-semibold uppercase tracking-[0.24em] text-pure-white backdrop-blur-sm">
                  Explore Collection
                </span>
              </div>
            </div>
          </Link>
          <Link className="group relative aspect-[1.95/1] overflow-hidden rounded-[28px] border border-[#d8d3c8] bg-onyx-black shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg" to="/products?gender=women">
            <HomePageMedia
              alt="For Women collection"
              autoPlay
              className="h-full w-full object-cover opacity-70 transition-transform duration-700 group-hover:scale-105"
              loop
              muted
              src={womenSectionImage}
            />
            <div className="absolute inset-0 flex items-end bg-gradient-to-t from-onyx-black/80 via-onyx-black/20 to-transparent p-8">
              <div>
                <p className="font-label-lg text-label-lg uppercase tracking-[0.3em] text-champagne-gold">Collections</p>
                <h3 className="mt-2 font-headline-lg text-headline-lg text-pure-white">For Women</h3>
                <span className="mt-4 inline-flex rounded-full border border-white/30 bg-white/10 px-4 py-2 text-sm font-semibold uppercase tracking-[0.24em] text-pure-white backdrop-blur-sm">
                  Explore Collection
                </span>
              </div>
            </div>
          </Link>
        </div>
      </section>


      <section className="mx-auto max-w-container-max px-margin-mobile pb-section-gap md:px-margin-desktop">
        <div className="mb-stack-lg flex items-end justify-between border-b border-outline-variant/30 pb-stack-md">
          <div>
            <p className="font-label-lg text-label-lg uppercase tracking-[0.3em] text-champagne-gold">New Arrivals</p>
            <h2 className="font-headline-lg text-headline-lg text-onyx-black">Signature Fragrances</h2>
          </div>
          <Button
            className="hidden md:inline-flex"
            onClick={() => navigate(NEW_ARRIVAL_PATH)}
            variant="secondary"
          >
            View All
          </Button>
        </div>
        {productsQuery.isLoading ? (
          <div className="grid gap-gutter sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <ProductCardSkeleton key={index} />
            ))}
          </div>
        ) : null}
        {productsQuery.isError ? <StateView title="Could not load products" description="Unable to load new arrivals." actionLabel="Retry" onAction={() => void productsQuery.refetch()} icon="error" /> : null}
        {products.length > 0 ? (
          <Swiper
            autoplay={{ delay: 4500, disableOnInteraction: true, pauseOnMouseEnter: true }}
            breakpoints={{
              640: { slidesPerView: 2 },
              1024: { slidesPerView: 4 },
            }}
            loop
            modules={[Autoplay]}
            slidesPerView={1}
            spaceBetween={32}
            speed={650}
          >
            {products.map((product) => (
              <SwiperSlide className="h-auto" key={product.id}>
                <ProductCard product={product} />
              </SwiperSlide>
            ))}
          </Swiper>
        ) : null}
      </section>

      <section className="mx-auto max-w-container-max px-margin-mobile pb-section-gap md:px-margin-desktop">
        <div className="mb-stack-lg flex flex-wrap items-center justify-between gap-4 border-b border-outline-variant/30 pb-stack-md">
          <h2 className="font-body-md text-2xl font-semibold tracking-tight text-onyx-black md:text-3xl">
            Featured Brands
          </h2>
          <Link
            className="font-label-sm text-label-sm uppercase tracking-widest text-onyx-black underline underline-offset-4 transition-colors hover:text-champagne-gold"
            to="/brands"
          >
            View All Brands
          </Link>
        </div>
        <BrandLogoMarquee brands={brands} />
      </section>
    </main>
  )
}
