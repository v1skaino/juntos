import { BRAND_COLORS } from '@/shared/config/brand/colors'
import { cn } from '@/shared/utils/cn'

export type OndasProps = {
  height?: number
  className?: string
}

export function Ondas({ height = 220, className }: OndasProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1440 220"
      preserveAspectRatio="none"
      width="100%"
      height={height}
      className={cn('block w-full', className)}
    >
      <path
        fill={BRAND_COLORS.coral4}
        d="M0,0 L0,185 C240,215 480,170 720,200 C960,225 1200,175 1440,205 L1440,0 Z"
      />
      <path
        fill={BRAND_COLORS.coral3}
        d="M0,0 L0,135 C240,185 480,110 720,155 C960,200 1200,115 1440,160 L1440,0 Z"
      />
      <path
        fill={BRAND_COLORS.coral2}
        d="M0,0 L0,95 C240,140 480,75 720,110 C960,145 1200,80 1440,115 L1440,0 Z"
      />
      <path
        fill={BRAND_COLORS.coral1}
        d="M0,0 L0,60 C240,100 480,40 720,70 C960,100 1200,40 1440,70 L1440,0 Z"
      />
    </svg>
  )
}
