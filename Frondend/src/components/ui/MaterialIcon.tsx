interface MaterialIconProps {
  name: string
  className?: string
  fill?: boolean
}

export function MaterialIcon({ name, className = '', fill = false }: MaterialIconProps) {
  return (
    <span
      className={`material-symbols-outlined ${className}`}
      style={fill ? { fontVariationSettings: "'FILL' 1, 'wght' 300, 'GRAD' 0, 'opsz' 24" } : undefined}
    >
      {name}
    </span>
  )
}
