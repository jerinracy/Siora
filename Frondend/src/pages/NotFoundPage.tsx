import { Link } from 'react-router-dom'
import { Button } from '../components/ui/Button'

export function NotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-ivory-cream p-8 text-center">
      <h1 className="font-display-lg text-6xl">404</h1>
      <p className="mb-stack-lg mt-2 text-on-surface-variant">This SIORA page is not available.</p>
      <Link to="/"><Button>Return Home</Button></Link>
    </main>
  )
}
