import { Button } from '../ui/Button'
import { MaterialIcon } from '../ui/MaterialIcon'

interface StateViewProps {
  title: string
  description?: string
  actionLabel?: string
  onAction?: () => void
  icon?: string
}

export function StateView({ title, description, actionLabel, onAction, icon = 'hourglass_empty' }: StateViewProps) {
  return (
    <div className="flex min-h-64 flex-col items-center justify-center border border-outline-variant/30 bg-pure-white p-10 text-center">
      <MaterialIcon name={icon} className="mb-4 text-4xl text-champagne-gold" />
      <h2 className="font-headline-md text-headline-md text-onyx-black">{title}</h2>
      {description ? <p className="mt-2 max-w-md text-on-surface-variant">{description}</p> : null}
      {actionLabel && onAction ? (
        <Button className="mt-6" onClick={onAction}>
          {actionLabel}
        </Button>
      ) : null}
    </div>
  )
}

export function LoadingState() {
  return <StateView title="Loading" description="Preparing the latest SIORA data." />
}
