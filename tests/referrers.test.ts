import { describe, expect, it } from 'vitest'
import { classifyReferrer } from '../lib/server/referrers'

describe('AI referral host map', () => {
  it('recognises known AI hosts and ignores lookalike domains', () => {
    expect(classifyReferrer('https://chatgpt.com/share/abc').kind).toBe('ai_referral')
    expect(classifyReferrer('https://www.perplexity.ai/search').source).toBe('www.perplexity.ai')
    expect(classifyReferrer('https://claude.ai/').kind).toBe('ai_referral')
    expect(classifyReferrer('https://gemini.google.com/').kind).toBe('ai_referral')
    expect(classifyReferrer('https://copilot.microsoft.com/').kind).toBe('ai_referral')
    expect(classifyReferrer('https://notchatgpt.com/').kind).not.toBe('ai_referral')
    expect(classifyReferrer(null, 'chatgpt').kind).toBe('tagged')
  })
})
