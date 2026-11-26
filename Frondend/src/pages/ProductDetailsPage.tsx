import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { MaterialIcon } from '../components/ui/MaterialIcon'
import { SmartImage } from '../components/ui/SmartImage'
import { ProductDetailsSkeleton, Skeleton } from '../components/ui/Skeleton'
import { StateView } from '../components/common/StateView'
import { ImageLightbox } from '../components/common/ImageLightbox'
import { useCart } from '../context/CartContext'
import { useToast } from '../context/ToastContext'
import { useFavoriteToggle } from '../hooks/useFavoriteToggle'
import { useApiQuery } from '../hooks/useApiQuery'
import { ProductService } from '../api/services/ProductService'
import { ReviewService } from '../api/services/ReviewService'
import { MediaService } from '../api/services/MediaService'
import { resolveMediaUrl } from '../api/utils/mediaUrl'
import { preloadImages } from '../utils/imageCache'
import {
  addToCartThenNavigate,
  extractCartError,
  validatePurchaseSelection,
} from '../utils/cartPurchase'
import { formatCurrency } from '../utils/format'
import { hasRichTextContent } from '../utils/richText'
import { useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'

const CHECKOUT_PATH = '/checkout'

function RatingStars({ rating, sizeClass = 'text-sm' }: { rating: number; sizeClass?: string }) {
  return (
    <div className="flex items-center">
      {Array.from({ length: 5 }).map((_, index) => {
        const starNumber = index + 1
        if (rating >= starNumber) {
          return <MaterialIcon key={index} name="star" className={`${sizeClass} text-champagne-gold`} fill />
        }
        if (rating >= starNumber - 0.5) {
          return <MaterialIcon key={index} name="star_half" className={`${sizeClass} text-champagne-gold`} fill />
        }
        return <MaterialIcon key={index} name="star_border" className={`${sizeClass} text-stone-300`} />
      })}
    </div>
  )
}

export function ProductDetailsPage() {
  const { slug } = useParams()
  const queryClient = useQueryClient()
  const productQuery = useApiQuery({
    queryKey: ['product', slug],
    queryFn: () => ProductService.getById(slug ?? ''),
    enabled: Boolean(slug),
  })
  const reviewsQuery = useApiQuery({
    queryKey: ['reviews', productQuery.data?.id],
    queryFn: () => ReviewService.getByProduct(productQuery.data!.id),
    enabled: Boolean(productQuery.data?.id),
  })

  const product = productQuery.data
  const reviews = reviewsQuery.data ?? []
  const reviewCount = reviews.length
  const averageRating =
    reviewCount > 0
      ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount
      : 0
  const { addToCart } = useCart()
  const { notify } = useToast()
  const navigate = useNavigate()
  const { isFavorite, handleFavoriteToggle } = useFavoriteToggle()
  const [activeImage, setActiveImage] = useState<string | null>(null)
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)
  const [size, setSize] = useState<string | null>(null)
  const [quantity, setQuantity] = useState(1)
  const [cartAction, setCartAction] = useState<'idle' | 'adding' | 'buying'>('idle')
  // Ref guard: `cartAction` state is not yet updated on a second click that
  // lands in the same tick, which is exactly how a double-click double-adds.
  const cartActionInFlight = useRef(false)
  const [cartError, setCartError] = useState<string | null>(null)
  const [showReviewForm, setShowReviewForm] = useState(false)
  const [rating, setRating] = useState(5)
  const [reviewText, setReviewText] = useState('')
  const [reviewTitle, setReviewTitle] = useState('')
  const [reviewImage, setReviewImage] = useState('')
  const [submittingReview, setSubmittingReview] = useState(false)
  const [reviewError, setReviewError] = useState<string | null>(null)

  // The gallery is small and immutable per product; warming it makes thumbnail
  // switching instant and lets the lightbox open without a blank frame.
  useEffect(() => {
    const gallery = (product?.gallery ?? []).filter((url) => url !== product?.imageUrl)
    if (gallery.length) preloadImages(gallery)
  }, [product?.id, product?.gallery, product?.imageUrl])

  if (productQuery.isLoading) {
    return <ProductDetailsSkeleton />
  }

  if (productQuery.isError || !product) {
    return (
      <main className="mx-auto max-w-container-max px-margin-mobile pb-section-gap pt-4 md:px-margin-desktop md:pt-6">
        <StateView title="Product not found" description="This product could not be loaded from the catalog." actionLabel="Retry" onAction={() => void productQuery.refetch()} icon="error" />
      </main>
    )
  }

  const availableVariants = (product.variants ?? []).filter((v) => v.isActive)
  const sizesList =
    availableVariants.length > 0
      ? availableVariants.map((v) => v.name)
      : product.sizes.length > 0
      ? product.sizes
      : ['100ml']

  const selectedSize = size ?? sizesList[0] ?? '100ml'

  const selectedVariant =
    product.variants?.find((v) => v.name.toLowerCase() === selectedSize.toLowerCase()) ?? null

  const effectiveStock = selectedVariant ? selectedVariant.stock : product.stock
  const effectivePrice =
    selectedVariant?.price !== undefined && selectedVariant?.price !== null
      ? selectedVariant.price
      : product.price
  const effectiveCompareAtPrice =
    selectedVariant?.compareAtPrice !== undefined && selectedVariant?.compareAtPrice !== null
      ? selectedVariant.compareAtPrice
      : product.compareAtPrice

  const displayImage = activeImage ?? selectedVariant?.imageUrl ?? product.imageUrl
  const galleryImages = product.gallery.length > 0 ? product.gallery : [product.imageUrl]
  const favorite = isFavorite(product.id)
  const isPurchasable =
    product.isActive !== false &&
    (selectedVariant ? selectedVariant.isActive && effectiveStock > 0 : effectiveStock > 0)
  const maxQuantity = Math.max(1, effectiveStock)
  const isCartBusy = cartAction !== 'idle'

  // Description fallback logic:
  // If variant has its own description, show variant description.
  // Otherwise show product base description.
  const effectiveDescription =
    selectedVariant?.description && hasRichTextContent(selectedVariant.description)
      ? selectedVariant.description
      : product.description

  const openLightbox = () => {
    const currentIndex = galleryImages.indexOf(displayImage)
    setLightboxIndex(currentIndex === -1 ? 0 : currentIndex)
  }

  /** Shared pre-flight checks for both bag actions; returns an error or null. */
  const validateSelection = (): string | null =>
    validatePurchaseSelection(
      {
        isActive: product.isActive && (selectedVariant ? selectedVariant.isActive : true),
        stock: effectiveStock,
      },
      quantity
    )

  const handleAddToBag = async () => {
    if (cartActionInFlight.current) return

    const validationError = validateSelection()
    if (validationError) {
      setCartError(validationError)
      notify(validationError, 'error')
      return
    }

    cartActionInFlight.current = true
    setCartAction('adding')
    setCartError(null)
    try {
      await addToCart(product, selectedSize, quantity, selectedVariant?.id)
      notify(`${product.name} added to your bag.`)
    } catch (error) {
      const message = extractCartError(error, 'Could not add this fragrance to your bag.')
      setCartError(message)
      notify(message, 'error')
    } finally {
      cartActionInFlight.current = false
      setCartAction('idle')
    }
  }

  /**
   * Buy Now adds the selected fragrance to the bag first and only navigates
   * once the cart write has completed, so the checkout summary can never render
   * an empty or stale bag. The cart keeps any other items the customer already
   * had, matching Siora's single shared checkout flow.
   */
  const handleBuyNow = async () => {
    if (cartActionInFlight.current) return

    const validationError = validateSelection()
    if (validationError) {
      setCartError(validationError)
      notify(validationError, 'error')
      return
    }

    cartActionInFlight.current = true
    setCartAction('buying')
    setCartError(null)
    try {
      await addToCartThenNavigate({
        add: () => addToCart(product, selectedSize, quantity, selectedVariant?.id),
        contains: (cart) => cart.items.some((item) => String(item.product.id) === String(product.id)),
        navigate: () => navigate(CHECKOUT_PATH),
        onError: (message) => {
          setCartError(message)
          notify(message, 'error')
        },
        fallbackMessage: 'Could not start checkout. Please try again.',
      })
    } finally {
      cartActionInFlight.current = false
      setCartAction('idle')
    }
  }

  const handleReviewImageChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) {
      setReviewImage('')
      return
    }

    try {
      const uploadedUrl = await MediaService.upload(file)
      setReviewImage(uploadedUrl)
    } catch {
      setReviewError('Could not upload review image')
    }
  }

  const submitReview = async () => {
    setSubmittingReview(true)
    setReviewError(null)
    try {
      await ReviewService.create(product.id, {
        rating,
        title: reviewTitle,
        review: reviewText,
        image: reviewImage || undefined,
      })
      await queryClient.invalidateQueries({ queryKey: ['reviews', product.id] })
      await queryClient.invalidateQueries({ queryKey: ['product', slug] })
      setShowReviewForm(false)
      setReviewTitle('')
      setReviewText('')
      setReviewImage('')
      notify('Thank you for your review!', 'success')
    } catch {
      setReviewError('Could not submit review')
    } finally {
      setSubmittingReview(false)
    }
  }

  return (
    <main className="mx-auto max-w-container-max px-margin-mobile pb-16 pt-4 md:px-margin-desktop md:pb-section-gap md:pt-6">
      <nav className="mb-6 md:mb-8" aria-label="Breadcrumb">
        <ol className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-on-surface-variant">
          <li>Home</li>
          <li><MaterialIcon name="chevron_right" className="text-[14px]" /></li>
          <li>Siora Collection</li>
          <li><MaterialIcon name="chevron_right" className="text-[14px]" /></li>
          <li className="text-onyx-black">{product.name}</li>
        </ol>
      </nav>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,520px)_minmax(0,1fr)] md:items-start lg:gap-10">
        <div className="flex flex-col space-y-3 md:justify-self-center">
          <button
            type="button"
            aria-label="View full size image"
            className="group relative mx-auto block aspect-[4/5] w-full max-w-[360px] cursor-zoom-in overflow-hidden rounded-card bg-pure-white shadow-[0_12px_30px_rgba(17,17,17,0.04)]"
            onClick={openLightbox}
          >
            <SmartImage
              alt={product.name}
              className="h-full w-full transition-opacity duration-300 group-hover:opacity-95"
              eager
              imgClassName="h-full w-full object-cover"
              src={displayImage}
            />
            <span className="pointer-events-none absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-onyx-black/60 text-pure-white opacity-0 transition-opacity duration-300 group-hover:opacity-100">
              <MaterialIcon name="zoom_out_map" className="text-[20px]" />
            </span>
          </button>
          <div className="flex gap-2 overflow-x-auto pb-1.5 custom-scrollbar sm:grid sm:grid-cols-6">
            {product.gallery.map((image) => (
              <button
                className={`h-16 w-16 shrink-0 sm:h-auto sm:w-auto aspect-square overflow-hidden bg-pure-white ${displayImage === image ? 'border border-champagne-gold' : 'transition-opacity hover:opacity-80'}`}
                key={image}
                onClick={() => setActiveImage(image)}
              >
                <SmartImage
                  alt=""
                  className="h-full w-full"
                  imgClassName="h-full w-full object-cover"
                  src={image}
                />
              </button>
            ))}
            <button className="flex h-16 w-16 shrink-0 sm:h-auto sm:w-auto aspect-square items-center justify-center border border-outline-variant/30 bg-pure-white">
              <MaterialIcon name="play_circle" className="text-on-surface-variant" />
            </button>
          </div>
        </div>
        <div className="flex flex-col pt-0 md:pt-1">
          <span className="mb-1.5 text-xs font-medium uppercase tracking-[0.06em] text-on-surface-variant">{product.brand}</span>
          <h1 className="mb-2 font-headline-lg text-2xl font-medium text-onyx-black sm:text-3xl md:text-headline-lg">{product.name}</h1>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const el = document.getElementById('reviews')
                if (el) {
                  el.scrollIntoView({ behavior: 'smooth' })
                }
              }}
              className="group inline-flex min-h-[36px] items-center gap-2 text-left transition-opacity hover:opacity-85"
              aria-label={
                reviewCount > 0
                  ? `${averageRating.toFixed(1)} out of 5 stars based on ${reviewCount} review${reviewCount === 1 ? '' : 's'}. Scroll to reviews.`
                  : 'No reviews yet. Scroll to write a review.'
              }
            >
              <RatingStars rating={averageRating} sizeClass="text-sm" />
              <span className="text-xs font-medium text-on-surface-variant transition-colors group-hover:text-onyx-black tabular-nums">
                {reviewCount > 0 ? (
                  <>
                    ({averageRating.toFixed(1)}/5) · {reviewCount} {reviewCount === 1 ? 'review' : 'reviews'}
                  </>
                ) : (
                  'No reviews yet'
                )}
              </span>
            </button>
          </div>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="text-2xl font-medium tracking-tight text-stone-900 tabular-nums sm:text-[2rem]">{formatCurrency(effectivePrice)}</span>
              {effectiveCompareAtPrice ? <span className="text-base text-stone-400 line-through tabular-nums">{formatCurrency(effectiveCompareAtPrice)}</span> : null}
              {effectiveCompareAtPrice && effectiveCompareAtPrice > effectivePrice ? <span className="rounded-md bg-secondary-container px-2 py-0.5 text-xs font-medium text-on-secondary-fixed-variant">Sale</span> : null}
            </div>
            <button
              className={`flex h-10 w-10 items-center justify-center rounded-control border transition-colors ${favorite ? 'border-champagne-gold bg-champagne-gold/10 text-champagne-gold' : 'border-outline-variant bg-white text-on-surface-variant hover:border-champagne-gold hover:text-champagne-gold'}`}
              aria-label={favorite ? 'Remove from favorites' : 'Add to favorites'}
              onClick={() => void handleFavoriteToggle(product)}
              type="button"
            >
              <MaterialIcon name="favorite" fill={favorite} className="text-[20px]" />
            </button>
          </div>
          {hasRichTextContent(effectiveDescription) ? (
            <div
              className="siora-rich-text mb-6"
              // Description HTML is sanitised server-side before it is stored.
              dangerouslySetInnerHTML={{ __html: effectiveDescription }}
            />
          ) : null}
          <div className="mb-6">
            <div className="mb-3 flex items-center justify-between">
              <label className="block text-sm font-medium text-onyx-black">Select size</label>
              <span className={`text-xs font-medium tabular-nums ${effectiveStock > 0 ? 'text-emerald-700' : 'text-error'}`}>
                {effectiveStock > 0 ? `${effectiveStock} units available` : 'Out of stock'}
              </span>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {sizesList.map((item) => {
                const matchedVariant = product.variants?.find(
                  (v) => v.name.toLowerCase() === item.toLowerCase()
                )
                const isOutOfStock = matchedVariant ? matchedVariant.stock <= 0 : false

                return (
                  <button
                    className={`flex min-h-[44px] items-center gap-2 rounded-control px-4 py-2 text-sm font-medium transition-colors ${
                      selectedSize.toLowerCase() === item.toLowerCase()
                        ? 'border-2 border-champagne-gold bg-champagne-gold/5 text-onyx-black'
                        : 'border border-outline-variant text-on-surface-variant hover:border-champagne-gold'
                    } ${isOutOfStock ? 'opacity-50 line-through' : ''}`}
                    key={item}
                    onClick={() => {
                      setSize(item)
                      setActiveImage(null)
                    }}
                  >
                    <span>{item}</span>
                  </button>
                )
              })}
            </div>
          </div>
          <div className="mb-6 flex flex-col space-y-3">
            <div className="flex items-center gap-3">
              <div className="flex shrink-0 items-center rounded-control border border-outline-variant bg-white">
                <button
                  className="flex h-11 w-11 items-center justify-center rounded-l-control transition-colors hover:bg-surface-variant disabled:cursor-not-allowed disabled:opacity-40"
                  disabled={isCartBusy || quantity <= 1}
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  type="button"
                >
                  <MaterialIcon name="remove" />
                </button>
                <span className="w-10 text-center text-sm font-medium tabular-nums">{quantity}</span>
                <button
                  className="flex h-11 w-11 items-center justify-center rounded-r-control transition-colors hover:bg-surface-variant disabled:cursor-not-allowed disabled:opacity-40"
                  disabled={isCartBusy || quantity >= maxQuantity}
                  onClick={() => setQuantity(Math.min(maxQuantity, quantity + 1))}
                  type="button"
                >
                  <MaterialIcon name="add" />
                </button>
              </div>
              <Button
                className="h-11 flex-1"
                disabled={isCartBusy || !isPurchasable}
                onClick={() => void handleAddToBag()}
              >
                {cartAction === 'adding' ? 'Adding…' : 'Add to bag'}
              </Button>
            </div>
            <Button
              variant="secondary"
              className="h-11 w-full"
              disabled={isCartBusy || !isPurchasable}
              onClick={() => void handleBuyNow()}
            >
              {cartAction === 'buying' ? 'Preparing checkout…' : 'Buy now'}
            </Button>
            {!isPurchasable ? (
              <p className="text-sm text-error">
                {effectiveStock <= 0 ? `This variant (${selectedSize}) is currently out of stock.` : 'This fragrance is unavailable.'}
              </p>
            ) : null}
            {cartError ? (
              <p className="text-sm text-error" role="alert">
                {cartError}
              </p>
            ) : null}
          </div>
        </div>
      </div>

      <section id="reviews" className="mt-12 border-t border-stone-200 pt-8 md:mt-16 md:pt-10">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4 md:mb-8">
          <div>
            <p className="mb-1.5 text-xs font-medium uppercase tracking-[0.06em] text-stone-500">Customer reviews</p>
            <h2 className="text-xl font-medium tracking-tight text-stone-900 sm:text-2xl">What people are saying</h2>
          </div>
          <div className="flex items-center gap-2">
            <RatingStars rating={averageRating} sizeClass="text-[18px]" />
            <span className="ml-1 text-sm font-medium text-stone-600 tabular-nums">
              {reviewCount > 0 ? `${averageRating.toFixed(1)}/5 (${reviewCount})` : 'No reviews yet'}
            </span>
          </div>
        </div>

        <div className="mb-6 flex justify-end">
          <button
            type="button"
            onClick={() => setShowReviewForm(true)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-control border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-800 transition-colors hover:border-stone-400 hover:bg-stone-50"
          >
            <MaterialIcon name="edit" className="text-[18px]" />
            Write a review
          </button>
        </div>

        {reviewsQuery.isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton className="h-40 w-full rounded-card" key={index} />
            ))}
          </div>
        ) : null}
        {reviewsQuery.isError ? <StateView title="Could not load reviews" description="Unable to load product reviews." icon="error" /> : null}

        {!reviewsQuery.isLoading && reviews.length === 0 ? (
          <div className="rounded-card border border-dashed border-stone-200 bg-stone-50/50 p-8 text-center">
            <MaterialIcon name="reviews" className="mx-auto mb-2 text-3xl text-stone-400" />
            <p className="text-sm font-medium text-stone-800">No reviews yet</p>
            <p className="mt-1 text-xs text-stone-500">Be the first to share your thoughts on this fragrance.</p>
            {!showReviewForm && (
              <button
                type="button"
                onClick={() => setShowReviewForm(true)}
                className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-control border border-stone-300 bg-white px-4 py-2 text-xs font-medium text-stone-800 transition-colors hover:border-stone-400 hover:bg-stone-50"
              >
                <MaterialIcon name="edit" className="text-[16px]" />
                Write the first review
              </button>
            )}
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
          {reviews.map((review) => (
            <article key={review.id} className="rounded-card border border-stone-200 bg-white p-5 shadow-2xs">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-stone-900">{review.name}</p>
                  <p className="text-xs text-stone-500">{review.date}</p>
                </div>
                <div className="flex items-center gap-0.5">
                  <RatingStars rating={review.rating} sizeClass="text-[15px]" />
                </div>
              </div>

              <h3 className="mb-3 text-lg font-semibold text-stone-900">{review.title}</h3>
              <p className="text-sm leading-7 text-stone-600">{review.review}</p>

              {review.image ? (
                <SmartImage
                  alt={`${review.name} review`}
                  className="mt-5 h-40 w-full rounded-2xl"
                  imgClassName="h-full w-full object-cover"
                  src={resolveMediaUrl(review.image)}
                />
              ) : null}
            </article>
          ))}
        </div>
      </section>

      {showReviewForm ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 backdrop-blur-sm">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-[28px] bg-white p-6 shadow-[0_25px_70px_rgba(0,0,0,0.18)]">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.2em] text-stone-500">Share your experience</p>
                <h3 className="mt-2 text-2xl font-semibold text-stone-900">Write a review</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowReviewForm(false)}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-stone-200 text-stone-600 transition hover:bg-stone-100"
                aria-label="Close review form"
              >
                <MaterialIcon name="close" className="text-[20px]" />
              </button>
            </div>

            <div className="space-y-5">
              <div>
                <label className="mb-2 block text-sm font-medium text-stone-700">Your rating</label>
                <div className="flex items-center gap-2 text-2xl text-champagne-gold">
                  {Array.from({ length: 5 }).map((_, index) => {
                    const value = index + 1
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setRating(value)}
                        className="transition-colors hover:text-champagne-gold"
                        aria-label={`Rate ${value} star${value > 1 ? 's' : ''}`}
                      >
                        <MaterialIcon name={value <= rating ? 'star' : 'star_border'} fill={value <= rating ? true : false} className="text-[28px]" />
                      </button>
                    )
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="review-title" className="mb-2 block text-sm font-medium text-stone-700">Review title</label>
                <input
                  id="review-title"
                  value={reviewTitle}
                  onChange={(event) => setReviewTitle(event.target.value)}
                  placeholder="A scent I’ll keep buying"
                  className="w-full border border-stone-300 bg-stone-50 px-4 py-3 text-sm text-stone-900 outline-none transition focus:border-stone-500"
                />
              </div>

              <div>
                <label htmlFor="review-comment" className="mb-2 block text-sm font-medium text-stone-700">Your comment</label>
                <textarea
                  id="review-comment"
                  value={reviewText}
                  onChange={(event) => setReviewText(event.target.value)}
                  rows={5}
                  placeholder="Tell others what you loved about this fragrance..."
                  className="w-full resize-none border border-stone-300 bg-stone-50 px-4 py-3 text-sm text-stone-900 outline-none transition focus:border-stone-500"
                />
              </div>

              <div>
                <label htmlFor="review-image" className="mb-2 block text-sm font-medium text-stone-700">Add image</label>
                <input
                  id="review-image"
                  type="file"
                  accept="image/*"
                  onChange={(event) => void handleReviewImageChange(event)}
                  className="w-full rounded-lg border border-dashed border-stone-300 bg-stone-50 px-4 py-3 text-sm text-stone-700 file:mr-4 file:rounded-full file:border-0 file:bg-stone-200 file:px-3 file:py-2 file:text-sm file:font-medium file:text-stone-700 hover:file:bg-stone-300"
                />
                {reviewImage ? (
                  <SmartImage
                    alt="Selected review preview"
                    className="mt-4 h-32 w-full rounded-2xl"
                    imgClassName="h-full w-full object-cover"
                    src={resolveMediaUrl(reviewImage)}
                  />
                ) : null}
              </div>

              {reviewError ? <p className="text-sm text-red-600">{reviewError}</p> : null}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowReviewForm(false)}
                  className="rounded-full border border-stone-300 px-5 py-2.5 text-sm font-medium text-stone-700 transition hover:bg-stone-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={submittingReview || !reviewTitle.trim() || !reviewText.trim()}
                  onClick={() => void submitReview()}
                  className="rounded-full bg-onyx-black px-5 py-2.5 text-sm font-medium text-white transition hover:bg-stone-800 disabled:opacity-50"
                >
                  Submit review
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {lightboxIndex !== null ? (
        <ImageLightbox
          alt={product.name}
          images={galleryImages}
          index={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onIndexChange={setLightboxIndex}
        />
      ) : null}
    </main>
  )
}
