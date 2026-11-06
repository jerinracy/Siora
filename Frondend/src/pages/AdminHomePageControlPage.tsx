import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { ImagePlus, Pencil, Trash2 } from 'lucide-react'
import { MediaUploadField, SlideMediaPreview } from '../components/admin/MediaUploadField'
import { LoadingState, StateView } from '../components/common/StateView'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { SocialIcon, getDefaultSocialIcon, socialPlatformOptions } from '../components/ui/SocialIcon'
import { useHomePageContent } from '../context/HomePageContentContext'
import { useApiQuery } from '../hooks/useApiQuery'
import { CategoryService } from '../api/services/CategoryService'
import { CollectionService } from '../api/services/CollectionService'
import { resolveSliderDestination } from '../utils/sliderDestination'
import type {
  FooterLink,
  FooterSection,
  FooterSocialLink,
  HeroSlide,
  HomePageContent,
  ID,
  SlideFilter,
  SlideFilterType,
  SliderDestinationType,
} from '../types/models'

import { AdminPageHeader } from '../components/admin/AdminPageHeader'
import { AdminStatCard } from '../components/admin/AdminStatCard'
import { Sliders, Share2, PanelBottom } from 'lucide-react'

interface SlideFormValues {
  image: string
  eyebrow: string
  title: string
  ctaEnabled: boolean
  ctaLabel: string
  ctaDestinationType: SliderDestinationType
  ctaFilters: SlideFilter[]
}

const emptySlideForm: SlideFormValues = {
  image: '',
  eyebrow: '',
  title: '',
  ctaEnabled: true,
  ctaLabel: '',
  ctaDestinationType: 'all_products',
  ctaFilters: [],
}

const inputClass =
  'w-full rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 text-xs text-slate-900 outline-none transition focus:border-champagne-gold focus:bg-white dark:border-slate-800 dark:bg-slate-800 dark:text-slate-100'

const labelClass = 'mb-1.5 block text-xs font-semibold uppercase tracking-[0.15em] text-slate-600 dark:text-slate-400'

function SectionCard({ title, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-5">
      <h2 className="border-b border-slate-100 pb-2.5 mb-4 text-sm font-bold tracking-tight text-slate-900 dark:border-slate-800 dark:text-slate-100 sm:text-base">
        {title}
      </h2>
      {children}
    </section>
  )
}

export function AdminHomePageControlPage() {
  const {
    content,
    isLoading,
    isError,
    refetch,
    ...actions
  } = useHomePageContent()

  if (isLoading) {
    return (
      <div className="mx-auto max-w-container-max space-y-6">
        <LoadingState />
      </div>
    )
  }

  if (isError || !content) {
    return (
      <div className="mx-auto max-w-container-max space-y-6">
        <StateView
          title="Could not load homepage"
          description="Unable to load homepage content from the API."
          actionLabel="Retry"
          onAction={() => void refetch()}
          icon="error"
        />
      </div>
    )
  }

  return <AdminHomePageControlForm content={content} {...actions} />
}

interface AdminHomePageControlFormProps {
  content: HomePageContent
  addHeroSlide: (slide: Omit<HeroSlide, 'id'>) => Promise<void>
  updateHeroSlide: (slide: HeroSlide) => Promise<void>
  removeHeroSlide: (id: ID) => Promise<void>
  setMenSectionImage: (url: string) => Promise<void>
  setWomenSectionImage: (url: string) => Promise<void>
  updateHomePageContent: (patch: Partial<HomePageContent>) => Promise<void>
  updateFooter: (footer: HomePageContent['footer']) => Promise<void>
  addSocialLink: (link: Omit<FooterSocialLink, 'id'>) => Promise<void>
  updateSocialLink: (link: FooterSocialLink) => Promise<void>
  removeSocialLink: (id: ID) => Promise<void>
}

function AdminHomePageControlForm({
  content,
  addHeroSlide,
  updateHeroSlide,
  removeHeroSlide,
  updateHomePageContent,
  updateFooter,
  addSocialLink,
  updateSocialLink,
  removeSocialLink,
}: AdminHomePageControlFormProps) {

  const [slideForm, setSlideForm] = useState<SlideFormValues>(emptySlideForm)
  const [editingSlide, setEditingSlide] = useState<HeroSlide | null>(null)
  const [slideToRemove, setSlideToRemove] = useState<ID | null>(null)
  const [isSavingSlide, setIsSavingSlide] = useState(false)
  const [slideFeedback, setSlideFeedback] = useState<{ error?: string; success?: string }>({})

  const categoriesQuery = useApiQuery({ queryKey: ['categories'], queryFn: () => CategoryService.getAll() })
  const collectionsQuery = useApiQuery({ queryKey: ['collections'], queryFn: () => CollectionService.getAll() })
  const categories = categoriesQuery.data ?? []
  const collections = collectionsQuery.data ?? []

  const [menImage, setMenImage] = useState(content.menSectionImage)
  const [womenImage, setWomenImage] = useState(content.womenSectionImage)
  const [isSavingCollection, setIsSavingCollection] = useState(false)
  const [collectionFeedback, setCollectionFeedback] = useState<{ error?: string; success?: string }>({})

  const [footerDraft, setFooterDraft] = useState(content.footer)
  const [isSavingFooter, setIsSavingFooter] = useState(false)
  const [footerFeedback, setFooterFeedback] = useState<{ error?: string; success?: string }>({})

  const [socialForm, setSocialForm] = useState({ platform: 'Facebook', url: '', icon: 'facebook' })
  const [editingSocial, setEditingSocial] = useState<FooterSocialLink | null>(null)
  const [socialToRemove, setSocialToRemove] = useState<ID | null>(null)
  const [isSavingSocial, setIsSavingSocial] = useState(false)
  const [socialFeedback, setSocialFeedback] = useState<{ error?: string; success?: string }>({})

  useEffect(() => {
    setMenImage(content.menSectionImage)
    setWomenImage(content.womenSectionImage)
  }, [content.menSectionImage, content.womenSectionImage])

  useEffect(() => {
    setFooterDraft(content.footer)
  }, [content.footer])

  const resetSlideForm = () => {
    setSlideForm(emptySlideForm)
    setEditingSlide(null)
  }

  const updateSlideForm = (patch: Partial<SlideFormValues>) => {
    setSlideForm((current) => ({ ...current, ...patch }))
  }

  const updateFilter = (index: number, patch: Partial<SlideFilter>) => {
    setSlideForm((current) => ({
      ...current,
      ctaFilters: current.ctaFilters.map((filter, position) => {
        if (position !== index) return filter
        // Switching the type clears the other reference so the payload stays valid.
        if (patch.filterType) {
          return patch.filterType === 'category'
            ? { filterType: 'category', categoryId: undefined, collectionId: undefined }
            : { filterType: 'collection', categoryId: undefined, collectionId: undefined }
        }
        return { ...filter, ...patch }
      }),
    }))
  }

  const addFilter = () => {
    setSlideForm((current) => ({
      ...current,
      ctaDestinationType: 'filtered_products',
      ctaFilters: [...current.ctaFilters, { filterType: 'category' }],
    }))
  }

  const removeFilter = (index: number) => {
    setSlideForm((current) => ({
      ...current,
      ctaFilters: current.ctaFilters.filter((_, position) => position !== index),
    }))
  }

  const handleSlideSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!slideForm.image.trim() || !slideForm.title.trim()) {
      setSlideFeedback({ error: 'Image URL and Title are required.' })
      return
    }
    if (slideForm.ctaDestinationType === 'filtered_products' && slideForm.ctaFilters.length === 0) {
      setSlideFeedback({ error: 'Add at least one filter for a filtered destination.' })
      return
    }
    const incompleteFilter = slideForm.ctaFilters.some((filter) =>
      filter.filterType === 'category' ? !filter.categoryId : !filter.collectionId,
    )
    if (slideForm.ctaDestinationType === 'filtered_products' && incompleteFilter) {
      setSlideFeedback({ error: 'Every filter needs a selected value.' })
      return
    }

    setIsSavingSlide(true)
    setSlideFeedback({})

    try {
      if (editingSlide) {
        await updateHeroSlide({ ...editingSlide, ...slideForm })
        setSlideFeedback({ success: 'Hero slide updated successfully.' })
      } else {
        await addHeroSlide(slideForm)
        setSlideFeedback({ success: 'Hero slide added successfully.' })
      }
      resetSlideForm()
    } catch (error) {
      setSlideFeedback({ error: error instanceof Error ? error.message : 'Failed to save slide.' })
    } finally {
      setIsSavingSlide(false)
    }
  }

  const handleConfirmRemoveSlide = async () => {
    if (slideToRemove === null) return
    setIsSavingSlide(true)
    setSlideFeedback({})
    try {
      await removeHeroSlide(slideToRemove)
      setSlideFeedback({ success: 'Slide removed successfully.' })
    } catch (error) {
      setSlideFeedback({ error: error instanceof Error ? error.message : 'Failed to remove slide.' })
    } finally {
      setIsSavingSlide(false)
      setSlideToRemove(null)
    }
  }

  const startEditSlide = (slide: HeroSlide) => {
    setEditingSlide(slide)
    setSlideForm({
      image: slide.image,
      eyebrow: slide.eyebrow,
      title: slide.title,
      ctaEnabled: slide.ctaEnabled !== false,
      ctaLabel: slide.ctaLabel ?? '',
      ctaDestinationType: slide.ctaDestinationType ?? 'all_products',
      ctaFilters: (slide.ctaFilters ?? []).map((filter) => ({
        filterType: filter.filterType,
        categoryId: filter.categoryId,
        collectionId: filter.collectionId,
      })),
    })
    setSlideFeedback({})
  }

  const saveCollectionImages = async () => {
    setIsSavingCollection(true)
    setCollectionFeedback({})

    try {
      await updateHomePageContent({
        menSectionImage: menImage.trim(),
        womenSectionImage: womenImage.trim(),
      })
      setCollectionFeedback({ success: 'Collection images saved successfully.' })
    } catch (error) {
      setCollectionFeedback({ error: error instanceof Error ? error.message : 'Failed to save collection images.' })
    } finally {
      setIsSavingCollection(false)
    }
  }

  const saveFooterContent = async () => {
    setIsSavingFooter(true)
    setFooterFeedback({})

    try {
      await updateFooter(footerDraft)
      setFooterFeedback({ success: 'Footer content saved successfully.' })
    } catch (error) {
      setFooterFeedback({ error: error instanceof Error ? error.message : 'Failed to save footer content.' })
    } finally {
      setIsSavingFooter(false)
    }
  }

  const updateFooterSection = (sectionId: ID, patch: Partial<FooterSection>) => {
    setFooterDraft((current) => ({
      ...current,
      sections: current.sections.map((section) => (section.id === sectionId ? { ...section, ...patch } : section)),
    }))
  }

  const updateFooterLink = (sectionId: ID, linkId: ID, patch: Partial<FooterLink>) => {
    setFooterDraft((current) => ({
      ...current,
      sections: current.sections.map((section) =>
        section.id === sectionId
          ? {
              ...section,
              links: section.links.map((link) => (link.id === linkId ? { ...link, ...patch } : link)),
            }
          : section
      ),
    }))
  }

  const resetSocialForm = () => {
    setSocialForm({ platform: 'Facebook', url: '', icon: 'facebook' })
    setEditingSocial(null)
  }

  const handleSocialSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!socialForm.url.trim()) {
      setSocialFeedback({ error: 'Social link URL is required.' })
      return
    }

    setIsSavingSocial(true)
    setSocialFeedback({})

    const option = socialPlatformOptions.find((item) => item.value === socialForm.icon)
    const payload = {
      platform: option?.label ?? socialForm.platform,
      url: socialForm.url.trim(),
      icon: socialForm.icon,
    }

    try {
      if (editingSocial) {
        await updateSocialLink({ ...editingSocial, ...payload })
        setSocialFeedback({ success: 'Social link updated successfully.' })
      } else {
        await addSocialLink(payload)
        setSocialFeedback({ success: 'Social link added successfully.' })
      }
      resetSocialForm()
    } catch (error) {
      setSocialFeedback({ error: error instanceof Error ? error.message : 'Failed to save social link.' })
    } finally {
      setIsSavingSocial(false)
    }
  }

  const handleConfirmDeleteSocial = async () => {
    if (socialToRemove === null) return
    setIsSavingSocial(true)
    setSocialFeedback({})
    try {
      await removeSocialLink(socialToRemove)
      setSocialFeedback({ success: 'Social link deleted successfully.' })
    } catch (error) {
      setSocialFeedback({ error: error instanceof Error ? error.message : 'Failed to delete social link.' })
    } finally {
      setIsSavingSocial(false)
      setSocialToRemove(null)
    }
  }

  const startEditSocial = (link: FooterSocialLink) => {
    setEditingSocial(link)
    setSocialForm({
      platform: link.platform,
      url: link.url,
      icon: getDefaultSocialIcon(link.icon || link.platform),
    })
    setSocialFeedback({})
  }

  return (
    <div className="mx-auto flex max-w-container-max flex-col gap-4 pb-8">
      {/* ── Page Header (Clean, no hint text) ─────────────────────────────── */}
      <AdminPageHeader eyebrow="Storefront" title="Home Page Control" />

      {/* ── Prominent KPI Cards ───────────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <AdminStatCard
          label="Hero Slides"
          value={content.heroSlides.length}
          variant="purple"
          icon={<Sliders />}
        />
        <AdminStatCard
          label="Social Links"
          value={content.footer.socialLinks.length}
          variant="blue"
          icon={<Share2 />}
        />
        <AdminStatCard
          label="Footer Link Sections"
          value={content.footer.sections.length}
          variant="peach"
          icon={<PanelBottom />}
        />
      </div>

      <SectionCard title="Hero Slider">
        {slideFeedback.error ? (
          <div className="mb-4 rounded-2xl bg-red-50 p-4 text-sm text-red-600 dark:bg-red-950/50 dark:text-red-400">
            {slideFeedback.error}
          </div>
        ) : null}
        {slideFeedback.success ? (
          <div className="mb-4 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
            {slideFeedback.success}
          </div>
        ) : null}

        <div className="space-y-4">
          {content.heroSlides.map((slide) => (
            <div
              key={slide.id}
              className="flex flex-col gap-3 rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center"
            >
              <SlideMediaPreview alt={slide.title} src={slide.image} />
              <div className="flex-1 min-w-0">
                <p className="text-[10px] uppercase font-bold tracking-wider text-slate-400">{slide.eyebrow}</p>
                <p className="mt-0.5 text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">{slide.title}</p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => startEditSlide(slide)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-2xs hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Pencil size={13} />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setSlideToRemove(slide.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50/50 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-100/50 dark:border-red-900/50 dark:bg-red-950/20 dark:text-red-400"
                >
                  <Trash2 size={13} />
                  Remove
                </button>
              </div>
            </div>
          ))}

          {content.heroSlides.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500 dark:border-slate-700">
              No slider images yet. Add your first slide below.
            </p>
          ) : null}
        </div>

        <form className="mt-5 grid gap-3.5 border-t border-slate-100 pt-5 dark:border-slate-800 md:grid-cols-2" onSubmit={(e) => void handleSlideSubmit(e)}>
          <div className="md:col-span-2">
            <MediaUploadField
              label="Slide Media"
              description="Upload an image or video for this carousel slide."
              folder="homepage"
              value={slideForm.image}
              onChange={(nextValue) => setSlideForm((current) => ({ ...current, image: nextValue }))}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="slide-eyebrow">
              Eyebrow Text
            </label>
            <input
              id="slide-eyebrow"
              className={inputClass}
              placeholder="Signature Fragrances"
              value={slideForm.eyebrow}
              onChange={(event) => setSlideForm((current) => ({ ...current, eyebrow: event.target.value }))}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="slide-title">
              Title
            </label>
            <input
              id="slide-title"
              className={inputClass}
              placeholder="The Art of Fragrance"
              value={slideForm.title}
              onChange={(event) => setSlideForm((current) => ({ ...current, title: event.target.value }))}
            />
          </div>
          <div className="md:col-span-2 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 dark:border-slate-800 dark:bg-slate-900/50">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Button &amp; Product Destination
            </h3>

            <label className="mt-3 flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
              <input
                checked={slideForm.ctaEnabled}
                className="h-3.5 w-3.5 rounded border-slate-300 text-slate-900"
                onChange={(event) => updateSlideForm({ ctaEnabled: event.target.checked })}
                type="checkbox"
              />
              Enable Button
            </label>

            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <div>
                <label className={labelClass} htmlFor="slide-cta-label">
                  Button Label
                </label>
                <input
                  className={inputClass}
                  disabled={!slideForm.ctaEnabled}
                  id="slide-cta-label"
                  onChange={(event) => updateSlideForm({ ctaLabel: event.target.value })}
                  placeholder="Shop Men"
                  value={slideForm.ctaLabel}
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="slide-cta-destination">
                  Destination Type
                </label>
                <select
                  className={inputClass}
                  disabled={!slideForm.ctaEnabled}
                  id="slide-cta-destination"
                  onChange={(event) =>
                    updateSlideForm({ ctaDestinationType: event.target.value as SliderDestinationType })
                  }
                  value={slideForm.ctaDestinationType}
                >
                  <option value="all_products">All Products</option>
                  <option value="filtered_products">Filtered Products</option>
                </select>
              </div>
            </div>

            {slideForm.ctaEnabled && slideForm.ctaDestinationType === 'filtered_products' ? (
              <div className="mt-3 space-y-2.5">
                {slideForm.ctaFilters.map((filter, index) => (
                  <div className="flex flex-wrap items-end gap-2.5" key={index}>
                    <div className="min-w-40 flex-1">
                      <label className={labelClass} htmlFor={`slide-filter-type-${index}`}>
                        Filter Type
                      </label>
                      <select
                        className={inputClass}
                        id={`slide-filter-type-${index}`}
                        onChange={(event) => updateFilter(index, { filterType: event.target.value as SlideFilterType })}
                        value={filter.filterType}
                      >
                        <option value="category">Category</option>
                        <option value="collection">Collection</option>
                      </select>
                    </div>
                    <div className="min-w-40 flex-1">
                      <label className={labelClass} htmlFor={`slide-filter-value-${index}`}>
                        Value
                      </label>
                      <select
                        className={inputClass}
                        id={`slide-filter-value-${index}`}
                        onChange={(event) =>
                          updateFilter(
                            index,
                            filter.filterType === 'category'
                              ? { categoryId: Number(event.target.value) || undefined }
                              : { collectionId: Number(event.target.value) || undefined },
                          )
                        }
                        value={
                          filter.filterType === 'category'
                            ? (filter.categoryId ?? '')
                            : (filter.collectionId ?? '')
                        }
                      >
                        <option value="">Select...</option>
                        {filter.filterType === 'category'
                          ? categories.map((category) => (
                              <option key={category.id} value={category.id}>
                                {category.name}
                              </option>
                            ))
                          : collections.map((collection) => (
                              <option key={collection.id} value={collection.id}>
                                {collection.name}
                              </option>
                            ))}
                      </select>
                    </div>
                    <button
                      className="rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-600 transition hover:bg-red-50 dark:border-red-900 dark:text-red-400"
                      onClick={() => removeFilter(index)}
                      type="button"
                    >
                      Remove
                    </button>
                  </div>
                ))}
                <button
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900"
                  onClick={addFilter}
                  type="button"
                >
                  Add Filter
                </button>
              </div>
            ) : null}

            {slideForm.ctaEnabled ? (
              <p className="mt-3 rounded-lg bg-slate-100 p-2 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                Destination preview:{' '}
                <span className="font-mono text-slate-800 dark:text-slate-200">
                  {resolveSliderDestination(
                    {
                      id: editingSlide?.id ?? 0,
                      image: slideForm.image,
                      eyebrow: slideForm.eyebrow,
                      title: slideForm.title,
                      ctaEnabled: slideForm.ctaEnabled,
                      ctaLabel: slideForm.ctaLabel,
                      ctaDestinationType: slideForm.ctaDestinationType,
                      ctaFilters: slideForm.ctaFilters,
                    },
                    {
                      category: (id) => {
                        const match = categories.find((item) => item.id === id)
                        return match ? { slug: match.slug, name: match.name } : undefined
                      },
                      collection: (id) => {
                        const match = collections.find((item) => item.id === id)
                        return match ? { slug: match.slug, name: match.name } : undefined
                      },
                    },
                  ).to}
                </span>
              </p>
            ) : null}
          </div>

          <div className="flex gap-2.5 md:col-span-2">
            <button
              type="submit"
              disabled={isSavingSlide}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
            >
              <ImagePlus size={14} />
              {isSavingSlide ? 'Saving...' : editingSlide ? 'Update Slide' : 'Add Slide'}
            </button>
            {editingSlide ? (
              <button
                type="button"
                onClick={resetSlideForm}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900"
              >
                Cancel
              </button>
            ) : null}
          </div>
        </form>
      </SectionCard>

      <SectionCard title="Collection Backgrounds">
        {collectionFeedback.error ? (
          <div className="mb-3 rounded-lg bg-red-50 p-3 text-xs text-red-600 dark:bg-red-950/50 dark:text-red-400">
            {collectionFeedback.error}
          </div>
        ) : null}
        {collectionFeedback.success ? (
          <div className="mb-3 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
            {collectionFeedback.success}
          </div>
        ) : null}

        <div className="grid gap-4 md:grid-cols-2">
          <MediaUploadField
            label="For Men Section"
            folder="homepage"
            value={menImage}
            onChange={setMenImage}
          />
          <MediaUploadField
            label="For Women Section"
            folder="homepage"
            value={womenImage}
            onChange={setWomenImage}
          />
        </div>
        <button
          type="button"
          disabled={isSavingCollection}
          onClick={() => void saveCollectionImages()}
          className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
        >
          {isSavingCollection ? 'Saving...' : 'Save Collection Images'}
        </button>
      </SectionCard>

      <SectionCard title="Footer Content">
        {footerFeedback.error ? (
          <div className="mb-3 rounded-lg bg-red-50 p-3 text-xs text-red-600 dark:bg-red-950/50 dark:text-red-400">
            {footerFeedback.error}
          </div>
        ) : null}
        {footerFeedback.success ? (
          <div className="mb-3 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
            {footerFeedback.success}
          </div>
        ) : null}

        <div className="grid gap-3.5 md:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="footer-brand">
              Brand Title
            </label>
            <input
              id="footer-brand"
              className={inputClass}
              value={footerDraft.brandTitle}
              onChange={(event) => setFooterDraft((current) => ({ ...current, brandTitle: event.target.value }))}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="footer-copyright">
              Copyright
            </label>
            <input
              id="footer-copyright"
              className={inputClass}
              value={footerDraft.copyright}
              onChange={(event) => setFooterDraft((current) => ({ ...current, copyright: event.target.value }))}
            />
          </div>
          <div className="md:col-span-2">
            <label className={labelClass} htmlFor="footer-description">
              Description
            </label>
            <textarea
              id="footer-description"
              rows={3}
              className={inputClass}
              value={footerDraft.description}
              onChange={(event) => setFooterDraft((current) => ({ ...current, description: event.target.value }))}
            />
          </div>
        </div>

        <div className="mt-5 space-y-4">
          {footerDraft.sections.map((section) => (
            <div key={section.id} className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 dark:border-slate-800 dark:bg-slate-900/50">
              <label className={labelClass} htmlFor={`section-title-${section.id}`}>
                Section Title
              </label>
              <input
                id={`section-title-${section.id}`}
                className={`${inputClass} mb-3`}
                value={section.title}
                onChange={(event) => updateFooterSection(section.id, { title: event.target.value })}
              />
              <div className="space-y-2.5">
                {section.links.map((link) => (
                  <div key={link.id} className="grid gap-2.5 md:grid-cols-2">
                    <input
                      className={inputClass}
                      placeholder="Link label"
                      value={link.label}
                      onChange={(event) => updateFooterLink(section.id, link.id, { label: event.target.value })}
                    />
                    <input
                      className={inputClass}
                      placeholder="Link URL"
                      value={link.url}
                      onChange={(event) => updateFooterLink(section.id, link.id, { url: event.target.value })}
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          disabled={isSavingFooter}
          onClick={() => void saveFooterContent()}
          className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
        >
          {isSavingFooter ? 'Saving...' : 'Save Footer Content'}
        </button>
      </SectionCard>

      <SectionCard title="Footer Social Media">
        {socialFeedback.error ? (
          <div className="mb-3 rounded-lg bg-red-50 p-3 text-xs text-red-600 dark:bg-red-950/50 dark:text-red-400">
            {socialFeedback.error}
          </div>
        ) : null}
        {socialFeedback.success ? (
          <div className="mb-3 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
            {socialFeedback.success}
          </div>
        ) : null}

        <div className="space-y-2.5">
          {content.footer.socialLinks.map((link) => (
            <div
              key={link.id}
              className="flex flex-col gap-2.5 rounded-xl border border-slate-200/80 bg-white p-3 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800">
                <SocialIcon icon={link.icon} platform={link.platform} className="text-slate-700 dark:text-slate-200" size={15} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{link.platform}</p>
                <p className="text-xs text-slate-500 truncate dark:text-slate-400">{link.url}</p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => startEditSocial(link)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-2xs hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Pencil size={13} />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setSocialToRemove(link.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50/50 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-100/50 dark:border-red-900/50 dark:bg-red-950/20 dark:text-red-400"
                >
                  <Trash2 size={13} />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>

        <form className="mt-5 grid gap-3.5 border-t border-slate-100 pt-5 dark:border-slate-800 md:grid-cols-2" onSubmit={(e) => void handleSocialSubmit(e)}>
          <div>
            <label className={labelClass} htmlFor="social-platform">
              Platform
            </label>
            <select
              id="social-platform"
              className={inputClass}
              value={socialForm.icon}
              onChange={(event) => {
                const icon = event.target.value
                const option = socialPlatformOptions.find((item) => item.value === icon)
                setSocialForm((current) => ({
                  ...current,
                  icon,
                  platform: option?.label ?? current.platform,
                }))
              }}
            >
              {socialPlatformOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="social-url">
              URL
            </label>
            <input
              id="social-url"
              className={inputClass}
              placeholder="https://instagram.com/siora"
              value={socialForm.url}
              onChange={(event) => setSocialForm((current) => ({ ...current, url: event.target.value }))}
            />
          </div>
          <div className="flex items-end gap-2.5 md:col-span-2">
            <button
              type="submit"
              disabled={isSavingSocial}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
            >
              {isSavingSocial ? 'Saving...' : editingSocial ? 'Update Social Link' : 'Add Social Link'}
            </button>
            {editingSocial ? (
              <button
                type="button"
                onClick={resetSocialForm}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900"
              >
                Cancel
              </button>
            ) : null}
          </div>
        </form>
      </SectionCard>

      <ConfirmDialog
        open={slideToRemove !== null}
        title="Remove slide?"
        description="This slide will be removed from the homepage carousel."
        confirmLabel="Remove"
        variant="danger"
        onCancel={() => setSlideToRemove(null)}
        onConfirm={() => void handleConfirmRemoveSlide()}
      />

      <ConfirmDialog
        open={socialToRemove !== null}
        title="Delete social link?"
        description="This social media link will be removed from the footer."
        confirmLabel="Delete"
        variant="danger"
        onCancel={() => setSocialToRemove(null)}
        onConfirm={() => void handleConfirmDeleteSocial()}
      />
    </div>
  )
}
