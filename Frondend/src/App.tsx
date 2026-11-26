import { useEffect, useRef, type RefObject } from 'react'
import { useLocation } from 'react-router-dom'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import { AppRoutes } from './routes/AppRoutes'

function useSmoothScroll() {
  const lenisRef = useRef<Lenis | null>(null)

  useEffect(() => {
    if (typeof window === 'undefined') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const lenis = new Lenis({
      autoRaf: true,
      lerp: 0.14,
      smoothWheel: true,
      wheelMultiplier: 1.2,
      anchors: true,
      allowNestedScroll: true,
    })

    lenisRef.current = lenis
    return () => {
      lenis.destroy()
      lenisRef.current = null
    }
  }, [])

  return lenisRef
}

function ScrollToTop({ lenisRef }: { lenisRef: RefObject<Lenis | null> }) {
  const location = useLocation()

  useEffect(() => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate: true })
      return
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [lenisRef, location.pathname, location.search])

  return null
}

export default function App() {
  const lenisRef = useSmoothScroll()

  return (
    <>
      <ScrollToTop lenisRef={lenisRef} />
      <AppRoutes />
    </>
  )
}
