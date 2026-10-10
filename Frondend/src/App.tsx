import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { AppRoutes } from './routes/AppRoutes'

function ScrollToTop() {
  const location = useLocation()

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [location.pathname, location.search])

  return null
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <AppRoutes />
    </>
  )
}
