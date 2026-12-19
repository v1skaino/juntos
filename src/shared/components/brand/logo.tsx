import { cn } from '@/shared/utils/cn'

export type LogoProps = {
  tone?: 'forte' | 'branco'
  className?: string
}

export function Logo({ tone = 'forte', className }: LogoProps) {
  return (
    <span
      className={cn(
        'font-semibold tracking-tight',
        tone === 'branco' ? 'text-white' : 'text-forte',
        className,
      )}
    >
      junto$
    </span>
  )
}
