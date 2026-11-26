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
        <div className="siora-hero-frame relative aspect-[1.91/1] w-full max-h-[580px] min-h-[320px] overflow-hidden rounded-2xl border border-[#d8d3c8] bg-onyx-black shadow-xs md:min-h-[460px]">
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
                  <div className="absolute inset-y-0 left-0 flex w-full items-center px-5 sm:px-8 md:px-14">
                    <div className="max-w-xl space-y-3 sm:space-y-4">
                      <span className="block text-xs font-medium uppercase tracking-[0.08em] text-[#d4af37]">{slide.eyebrow}</span>
                      <h1 className="font-display-lg text-2xl font-medium leading-tight text-pure-white sm:text-4xl md:text-6xl">{slide.title}</h1>
                      {hasSliderCta(slide) ? (
                        <Link
                          className="inline-block rounded-control bg-pure-white px-5 py-2.5 text-xs font-medium text-onyx-black transition-colors duration-150 hover:bg-stone-100 sm:px-6 sm:text-sm"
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
            className="absolute left-5 top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-white/10 text-pure-white backdrop-blur-sm transition-colors hover:bg-white hover:text-onyx-black md:flex"
            aria-label="Previous slide"
            onClick={() => swiperRef.current?.slidePrev()}
          >
            <MaterialIcon name="chevron_left" />
          </button>
          <button
            type="button"
            className="absolute right-5 top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-white/10 text-pure-white backdrop-blur-sm transition-colors hover:bg-white hover:text-onyx-black md:flex"
            aria-label="Next slide"
            onClick={() => swiperRef.current?.slideNext()}
          >
            <MaterialIcon name="chevron_right" />
          </button>
          <div className="absolute bottom-6 left-1/2 z-10 flex -translate-x-1/2 gap-2">
            {heroSlides.map((slide, index) => (
              <button
                type="button"
                aria-label={`Go to slide ${index + 1}`}
                className={`h-1.5 rounded-full transition-all duration-200 ${index === activeSlide ? 'w-6 bg-pure-white' : 'w-1.5 bg-pure-white/50'}`}
                key={slide.id}
                onClick={() => swiperRef.current?.slideToLoop(index)}
              />
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-container-max px-margin-mobile py-12 md:px-margin-desktop md:py-24">
        <div className="mb-6 border-b border-outline-variant/30 pb-4 md:mb-stack-lg md:pb-stack-md">
          <p className="text-xs font-medium uppercase tracking-[0.06em] text-stone-500">Featured collections</p>
          <h2 className="mt-1.5 font-headline-lg text-2xl font-medium text-onyx-black sm:text-3xl md:text-4xl">Curated for every signature mood</h2>
        </div>
        <div className="grid gap-4 sm:gap-6 md:grid-cols-2 md:gap-gutter">
          <Link className="group relative aspect-[4/3] overflow-hidden rounded-card border border-stone-200/90 bg-onyx-black shadow-xs transition-colors duration-150 sm:aspect-[1.95/1]" to="/products?gender=men">
            <HomePageMedia
              alt="For Men collection"
              autoPlay
              className="h-full w-full object-cover opacity-70 transition-opacity duration-300 group-hover:opacity-80"
              loop
              muted
              src={menSectionImage}
            />
            <div className="absolute inset-0 flex items-end bg-gradient-to-t from-onyx-black/80 via-onyx-black/20 to-transparent p-5 sm:p-7">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.06em] text-[#d4af37]">Collections</p>
                <h3 className="mt-1 font-headline-lg text-2xl font-medium text-pure-white md:text-3xl">For Men</h3>
                <span className="mt-3 inline-flex rounded-control border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-medium text-pure-white backdrop-blur-sm transition-colors hover:bg-white/20">
                  Explore collection
                </span>
              </div>
            </div>
          </Link>
          <Link className="group relative aspect-[4/3] overflow-hidden rounded-card border border-stone-200/90 bg-onyx-black shadow-xs transition-colors duration-150 sm:aspect-[1.95/1]" to="/products?gender=women">
            <HomePageMedia
              alt="For Women collection"
              autoPlay
              className="h-full w-full object-cover opacity-70 transition-opacity duration-300 group-hover:opacity-80"
              loop
              muted
              src={womenSectionImage}
            />
            <div className="absolute inset-0 flex items-end bg-gradient-to-t from-onyx-black/80 via-onyx-black/20 to-transparent p-5 sm:p-7">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.06em] text-[#d4af37]">Collections</p>
                <h3 className="mt-1 font-headline-lg text-2xl font-medium text-pure-white md:text-3xl">For Women</h3>
                <span className="mt-3 inline-flex rounded-control border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-medium text-pure-white backdrop-blur-sm transition-colors hover:bg-white/20">
                  Explore collection
                </span>
              </div>
            </div>
          </Link>
        </div>
      </section>


      <section className="mx-auto max-w-container-max px-margin-mobile pb-12 md:px-margin-desktop md:pb-24">
        <div className="mb-6 flex items-end justify-between gap-4 border-b border-outline-variant/30 pb-4 md:mb-stack-lg md:pb-stack-md">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.06em] text-champagne-gold">New arrivals</p>
            <h2 className="mt-1 font-headline-lg text-2xl font-medium text-onyx-black sm:text-3xl md:text-headline-lg">Signature fragrances</h2>
          </div>
          <Button
            className="hidden md:inline-flex"
            onClick={() => navigate(NEW_ARRIVAL_PATH)}
            variant="secondary"
          >
            View all
          </Button>
          <Link
            className="shrink-0 text-xs font-medium text-onyx-black underline underline-offset-4 md:hidden"
            to={NEW_ARRIVAL_PATH}
          >
            View all
          </Link>
        </div>
        {productsQuery.isLoading ? (
          <div className="grid grid-cols-2 gap-3.5 sm:gap-gutter lg:grid-cols-4">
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
              640: { slidesPerView: 2, spaceBetween: 24 },
              1024: { slidesPerView: 4, spaceBetween: 32 },
            }}
            loop
            modules={[Autoplay]}
            slidesPerView={1.35}
            spaceBetween={16}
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

      <section className="mx-auto max-w-container-max px-margin-mobile pb-16 md:px-margin-desktop md:pb-section-gap">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-outline-variant/30 pb-4 md:mb-stack-lg md:pb-stack-md">
          <h2 className="font-body-md text-xl font-medium tracking-tight text-onyx-black sm:text-2xl md:text-3xl">
            Featured brands
          </h2>
          <Link
            className="text-xs font-medium text-onyx-black underline underline-offset-4 transition-colors hover:text-champagne-gold sm:text-sm"
            to="/brands"
          >
            View all brands
          </Link>
        </div>
        <BrandLogoMarquee brands={brands} />
      </section>
    </main>
  )
}
