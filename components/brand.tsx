import type { CSSProperties } from 'react'

export function DaymarkMark({ className = 'size-8' }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 32 32" className={className}>
      <path fill="#096550" d="M2 3a1 1 0 0 1 1-1h12a14 14 0 0 1 0 28H3a1 1 0 0 1-1-1V17h8v6h5a7 7 0 1 0 0-14H2Z" />
      <path fill="#38BF94" d="M2 11h10a4 4 0 0 1 4 4v4H6a4 4 0 0 1-4-4Z" />
    </svg>
  )
}

export function DaymarkLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <DaymarkMark className={compact ? 'size-7' : 'size-8'} />
      <span className={`${compact ? 'text-[20px]' : 'text-[24px]'} font-bold tracking-[-1.24px]`}>Daymark</span>
    </div>
  )
}

export function BusinessMark({ kind, className = 'size-8', src }: { kind: 'nursery' | 'studio'; className?: string; src?: string | null }) {
  if (src) return <img src={src} alt="" className={`${className} rounded-[10px] object-cover`} />
  return kind === 'studio' ? <StudioMark className={className} /> : <WillowMark className={className} />
}

export function WillowMark({ className = 'size-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" className={className} aria-label="Willow Nursery">
      <rect width="36" height="36" rx="10" fill="#F8E8CD" />
      <circle cx="18" cy="12" r="5.6" fill="#E58C4F" />
      <path d="M18 29c0-9 4-14 12-15 0 8-4 14-12 15" fill="#50886A" />
      <path d="M18 29C9 28 6 22 6 14c8 2 12 7 12 15" fill="#164D40" />
    </svg>
  )
}

export function StudioMark({ className = 'size-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" className={className} aria-label="Business logo">
      <rect width="36" height="36" rx="10" fill="#E7EEF8" />
      <path d="M10 24V14l8-5 8 5v10H10Z" fill="#4C6F9C" />
      <rect x="16" y="18" width="4" height="6" fill="#E7EEF8" />
    </svg>
  )
}

export function HillsArt({ className = '', preserveAspectRatio = 'xMidYMid meet', style }: { className?: string; preserveAspectRatio?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 310 235" className={className} style={style} aria-hidden="true" fill="none" preserveAspectRatio={preserveAspectRatio}>
      <circle cx="200" cy="104" r="44" fill="#F4B77F" />
      <path d="M0 81C120 51 203 201 310 106V235H0Z" fill="#BEDFCD" />
      <path d="M0 195C120 214 223 73 310 98V235H0Z" fill="#88BFA6" />
      <path d="M0 131C165 123 206 201 310 190V235H0Z" fill="#4B9378" />
      <path d="M116 235C187 196 240 147 310 151V235Z" fill="#276756" />
      <g stroke="#245B48" strokeWidth="2.4" strokeLinecap="round">
        <path d="M81 235Q68 145 41 82M73 184Q89 158 109 142M66 159Q46 135 21 128M57 124Q69 96 87 73" />
      </g>
      <g fill="#245B48">
        <path d="M47 98C13 90 23 62 25 46Q51 56 47 98M64 109C60 69 84 61 97 55Q94 92 64 109M59 152C27 159 14 140 7 123Q43 120 59 152M76 183Q79 141 126 130Q124 166 76 183M80 214Q39 210 30 180Q64 179 80 214" />
      </g>
      <path d="M0 191C49 206 83 202 154 235H0Z" fill="#154C3C" />
    </svg>
  )
}
