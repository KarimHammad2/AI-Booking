export function GoogleCalendarMark({ className = 'size-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 42 42" className={className} aria-hidden="true">
      <rect x="3" y="3" width="36" height="36" rx="6" fill="#4285F4" />
      <path d="M32 10H10v22h22z" fill="#fff" />
      <path d="M32 10h7v22h-7z" fill="#FBBC04" />
      <path d="M10 32h22v7H10z" fill="#34A853" />
      <path d="M32 32h7l-7 7z" fill="#EA4335" />
      <path d="M32 39h7v-7z" fill="#fff" />
      <path d="M32 3h1a6 6 0 0 1 6 6v1h-7z" fill="#1967D2" />
      <text x="21" y="26.2" fill="#1967D2" textAnchor="middle" fontFamily="Arial,sans-serif" fontWeight="bold" fontSize="15">31</text>
    </svg>
  )
}

export function HighLevelMark({ className = 'size-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 38" className={className} fill="none" aria-hidden="true">
      <path d="M3 32V21H0L7 12l7 9h-3v11Z" fill="#27A95F" />
      <path d="M16 32V12h-3l7-10 7 10h-3v20Z" fill="#F2B51C" />
      <path d="M29 32V18h-3l7-10 7 10h-3v14Z" fill="#348ADD" />
    </svg>
  )
}

export function IntegrationMark({ kind, className }: { kind: 'calendar' | 'crm'; className?: string }) {
  return kind === 'calendar' ? <GoogleCalendarMark className={className} /> : <HighLevelMark className={className} />
}
