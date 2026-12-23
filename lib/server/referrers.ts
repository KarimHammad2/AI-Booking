const AI_HOSTS = [
  'chatgpt.com',
  'openai.com',
  'perplexity.ai',
  'claude.ai',
  'gemini.google.com',
  'copilot.microsoft.com',
]

const SEARCH_HOSTS = ['google.com', 'google.co.uk', 'bing.com', 'duckduckgo.com', 'yahoo.com']
const SOCIAL_HOSTS = ['facebook.com', 'instagram.com', 'linkedin.com', 't.co', 'twitter.com', 'x.com', 'tiktok.com']

export function hostnameOf(value: string | null | undefined) {
  if (!value) return null
  try {
    const host = new URL(value).hostname.toLowerCase().replace(/\.$/, '')
    return host || null
  } catch {
    return null
  }
}

function matches(host: string, domain: string) {
  return host === domain || host.endsWith(`.${domain}`)
}

export function classifyReferrer(referrer: string | null | undefined, utmSource?: string | null, utmMedium?: string | null) {
  const host = hostnameOf(referrer)
  if (host && AI_HOSTS.some(domain => matches(host, domain))) {
    return { kind: 'ai_referral' as const, source: host, host }
  }
  if (utmMedium && /cpc|ppc|paid/i.test(utmMedium)) return { kind: 'paid' as const, source: safeToken(utmSource) || 'paid', host }
  if (utmMedium && /email/i.test(utmMedium)) return { kind: 'email' as const, source: safeToken(utmSource) || 'email', host }
  if (host && SEARCH_HOSTS.some(domain => matches(host, domain))) return { kind: 'organic' as const, source: host, host }
  if (host && SOCIAL_HOSTS.some(domain => matches(host, domain))) return { kind: 'social' as const, source: host, host }
  if (host) return { kind: 'referral' as const, source: host, host }
  if (utmSource) return { kind: 'tagged' as const, source: safeToken(utmSource) || 'tagged', host: null }
  return { kind: 'direct' as const, source: 'direct', host: null }
}

export function safeToken(value: string | null | undefined) {
  if (!value) return null
  const cleaned = value.toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 64)
  return cleaned || null
}

export function safePath(value: string | null | undefined) {
  if (!value) return '/'
  try {
    const url = value.startsWith('http') ? new URL(value) : new URL(value, 'https://example.invalid')
    const path = url.pathname.replace(/\/[0-9a-f-]{8,}/gi, '/:id').replace(/\/\d+/g, '/:id')
    return path.slice(0, 180) || '/'
  } catch {
    return '/'
  }
}

export function deviceClass(width: number | null | undefined) {
  if (!width) return null
  if (width < 768) return 'mobile'
  if (width < 1024) return 'tablet'
  return 'desktop'
}

export function browserFamily(ua: string | null | undefined) {
  if (!ua) return null
  if (/edg\//i.test(ua)) return 'edge'
  if (/chrome|crios/i.test(ua)) return 'chrome'
  if (/safari/i.test(ua) && !/chrome/i.test(ua)) return 'safari'
  if (/firefox|fxios/i.test(ua)) return 'firefox'
  return 'other'
}

export function automationKind(ua: string | null | undefined) {
  if (!ua) return 'unknown'
  if (/googlebot|bingbot|duckduckbot|applebot/i.test(ua)) return 'search_crawler'
  if (/gptbot|claudebot|anthropic|bytespider|ccbot/i.test(ua)) return 'training_crawler'
  if (/bot|crawler|spider|preview/i.test(ua)) return 'suspected'
  return null
}
