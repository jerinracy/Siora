import { createContext, useCallback, useContext, useMemo, type PropsWithChildren } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { HomePageService } from '../api/services/HomePageService'
import { getDefaultSocialIcon } from '../utils/socialIcons'
import type { FooterContent, FooterSocialLink, HeroSlide, HomePageContent, ID } from '../types/models'

interface HomePageContentContextValue {
  content: HomePageContent | null
  isLoading: boolean
  isError: boolean
  addHeroSlide: (slide: Omit<HeroSlide, 'id'>) => Promise<void>
  updateHeroSlide: (slide: HeroSlide) => Promise<void>
  removeHeroSlide: (id: ID) => Promise<void>
  setMenSectionImage: (url: string) => Promise<void>
  setWomenSectionImage: (url: string) => Promise<void>
  updateHomePageContent: (patch: Partial<HomePageContent>) => Promise<void>
  updateFooter: (footer: FooterContent) => Promise<void>
  addSocialLink: (link: Omit<FooterSocialLink, 'id'>) => Promise<void>
  updateSocialLink: (link: FooterSocialLink) => Promise<void>
  removeSocialLink: (id: ID) => Promise<void>
  refetch: () => Promise<void>
}

const HomePageContentContext = createContext<HomePageContentContextValue | null>(null)

function normalizeContent(content: HomePageContent): HomePageContent {
  return {
    ...content,
    footer: {
      ...content.footer,
      socialLinks: content.footer.socialLinks.map((link) => ({
        ...link,
        icon: getDefaultSocialIcon(link.icon || link.platform),
      })),
    },
  }
}

export function HomePageContentProvider({ children }: PropsWithChildren) {
  const queryClient = useQueryClient()
  const homepageQuery = useQuery({
    queryKey: ['homepage'],
    queryFn: async () => normalizeContent(await HomePageService.get()),
  })

  const saveContent = useCallback(
    async (next: HomePageContent) => {
      const saved = normalizeContent(await HomePageService.update(next))
      queryClient.setQueryData(['homepage'], saved)
    },
    [queryClient],
  )

  const content = homepageQuery.data ?? null

  const value = useMemo<HomePageContentContextValue>(
    () => ({
      content,
      isLoading: homepageQuery.isLoading,
      isError: homepageQuery.isError,
      addHeroSlide: async (slide) => {
        if (!content) return
        const id = Date.now()
        await saveContent({ ...content, heroSlides: [...content.heroSlides, { ...slide, id }] })
      },
      updateHeroSlide: async (slide) => {
        if (!content) return
        await saveContent({
          ...content,
          heroSlides: content.heroSlides.map((item) => (item.id === slide.id ? slide : item)),
        })
      },
      removeHeroSlide: async (id) => {
        if (!content) return
        await saveContent({ ...content, heroSlides: content.heroSlides.filter((slide) => slide.id !== id) })
      },
      setMenSectionImage: async (url) => {
        if (!content) return
        await saveContent({ ...content, menSectionImage: url })
      },
      setWomenSectionImage: async (url) => {
        if (!content) return
        await saveContent({ ...content, womenSectionImage: url })
      },
      updateHomePageContent: async (patch) => {
        if (!content) return
        await saveContent({ ...content, ...patch })
      },
      updateFooter: async (footer) => {
        if (!content) return
        await saveContent({ ...content, footer })
      },
      addSocialLink: async (link) => {
        if (!content) return
        const id = Date.now()
        await saveContent({
          ...content,
          footer: {
            ...content.footer,
            socialLinks: [...content.footer.socialLinks, { ...link, id }],
          },
        })
      },
      updateSocialLink: async (link) => {
        if (!content) return
        await saveContent({
          ...content,
          footer: {
            ...content.footer,
            socialLinks: content.footer.socialLinks.map((item) => (item.id === link.id ? link : item)),
          },
        })
      },
      removeSocialLink: async (id) => {
        if (!content) return
        await saveContent({
          ...content,
          footer: {
            ...content.footer,
            socialLinks: content.footer.socialLinks.filter((link) => link.id !== id),
          },
        })
      },
      refetch: async () => {
        await homepageQuery.refetch()
      },
    }),
    [content, homepageQuery, saveContent],
  )

  return <HomePageContentContext.Provider value={value}>{children}</HomePageContentContext.Provider>
}

export function useHomePageContent() {
  const context = useContext(HomePageContentContext)
  if (!context) {
    throw new Error('useHomePageContent must be used within HomePageContentProvider')
  }
  return context
}
