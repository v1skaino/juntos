import { cn } from '@/shared/utils/cn'

export type LogoProps = {
  tone?: 'marinho' | 'branco'
  className?: string
}

export function Logo({ tone = 'marinho', className }: LogoProps) {
  return (
    <span
      className={cn(
        'font-semibold tracking-tight',
        tone === 'branco' ? 'text-white' : 'text-marinho',
        className,
      )}
    >
      junto$
    </span>
  )
}
