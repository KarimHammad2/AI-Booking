'use client'

import * as React from 'react'

type ToolHost = {
  registerTool?: (tool: unknown, options?: { signal?: AbortSignal; exposedTo?: string[] }) => Promise<unknown> | unknown
  waitForToolsUntil?: (promise: Promise<unknown>) => void
  getTools?: (options?: { fromOrigins?: string[] }) => Promise<Array<{ name: string }>>
  executeTool?: (name: string, input?: Record<string, unknown>) => Promise<unknown>
}

function modelContext(): ToolHost | null {
  if (typeof document === 'undefined') return null
  const host = (document as Document & { modelContext?: ToolHost }).modelContext
    ?? (navigator as Navigator & { modelContext?: ToolHost }).modelContext
  return host?.registerTool ? host : null
}

function parentOrigin() {
  try {
    if (window.parent === window) return null
    return document.referrer ? new URL(document.referrer).origin : null
  } catch {
    return null
  }
}

export function WebMcpBridge({ slug }: { slug: string }) {
  const [support, setSupport] = React.useState<'checking' | 'ready' | 'unsupported' | 'disabled'>('checking')

  React.useEffect(() => {
    const host = modelContext()
    const controller = new AbortController()
    const runId = sessionStorage.getItem('daymark.agent.run') || crypto.randomUUID()
    sessionStorage.setItem('daymark.agent.run', runId)
    const headers = { 'x-daymark-transport': 'webmcp', 'x-daymark-run-id': runId }
    const exposedTo = parentOrigin()

    const register = async () => {
      const configResponse = await fetch(`/api/v1/businesses/${slug}/ai-booking`)
      const config = await configResponse.json().catch(() => null) as { website_ai_enabled?: boolean; tools?: string[] } | null
      if (!configResponse.ok || !config?.website_ai_enabled) {
        setSupport('disabled')
        return
      }
      if (!host?.registerTool) {
        setSupport('unsupported')
        const detail = { supported: false, tools: [] as string[], availability: false }
        window.dispatchEvent(new CustomEvent('daymark-webmcp', { detail }))
        if (new URLSearchParams(window.location.search).get('daymark_verify') === '1') {
          window.parent.postMessage({ source: 'daymark', type: 'webmcp-verify', ...detail }, window.location.origin)
        }
        return
      }
      const execute = (path: string, init?: RequestInit) => fetch(path, init).then(response => response.json())
      const tools = [
        {
          name: 'list_services',
          description: 'List services this business allows website assistants to book.',
          inputSchema: { type: 'object', additionalProperties: false, properties: {} },
          annotations: { readOnlyHint: true },
          execute: async () => execute(`/api/v1/businesses/${slug}/services?channel=ai`, { headers }),
        },
        {
          name: 'get_availability',
          description: 'Return available start times for a service on the requested dates.',
          inputSchema: { type: 'object', properties: { service_id: { type: 'string' }, from: { type: 'string' }, to: { type: 'string' } }, required: ['service_id', 'from', 'to'] },
          annotations: { readOnlyHint: true },
          execute: async (input: Record<string, string>) => {
            const params = new URLSearchParams({ service_id: input.service_id, from: input.from, to: input.to, channel: 'ai' })
            return execute(`/api/v1/businesses/${slug}/availability?${params}`, { headers })
          },
        },
        {
          name: 'prepare_booking',
          description: 'Prepare a booking for customer review. This does not create an appointment.',
          inputSchema: { type: 'object', additionalProperties: true },
          execute: async (input: Record<string, string>) => execute(`/api/v1/businesses/${slug}/booking-intents`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', ...headers },
            body: JSON.stringify(input),
          }),
        },
        {
          name: 'confirm_booking',
          description: 'Confirmation requires the customer to approve on the Daymark review page.',
          inputSchema: { type: 'object', properties: { intent_id: { type: 'string' } } },
          execute: async () => ({ approval_required: true, message: 'Customer approval is required on the Daymark review page.' }),
        },
        {
          name: 'get_booking_status',
          description: 'Read the status of one booking attempt using its status capability.',
          inputSchema: { type: 'object', properties: { intent_id: { type: 'string' }, status_token: { type: 'string' } }, required: ['intent_id', 'status_token'] },
          annotations: { readOnlyHint: true },
          execute: async (input: Record<string, string>) => execute(`/api/v1/businesses/${slug}/booking-intents/${input.intent_id}/status?status_token=${encodeURIComponent(input.status_token)}`, { headers }),
        },
      ]
      if (config.tools?.includes('submit_enquiry')) {
        tools.push({
          name: 'submit_enquiry',
          description: 'Capture an explicitly approved request for contact without creating an appointment.',
          inputSchema: { type: 'object', additionalProperties: true },
          execute: async (input: Record<string, string>) => execute(`/api/v1/businesses/${slug}/enquiries`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', ...headers },
            body: JSON.stringify({ ...input, approved: String(input.approved) === 'true' ? 'true' : 'false' }),
          }),
        })
      }
      const allowed = new Set(config.tools ?? tools.map(tool => tool.name))
      const registration = Promise.all(tools.filter(tool => allowed.has(tool.name)).map(tool => host.registerTool?.(tool, { signal: controller.signal, ...(exposedTo ? { exposedTo: [exposedTo] } : {}) })))
      host.waitForToolsUntil?.(registration)
      await registration
      setSupport('ready')
      const names = tools.filter(tool => allowed.has(tool.name)).map(tool => tool.name)
      let availability = false
      try {
        if (host.getTools) {
          const discovered = await host.getTools(exposedTo ? { fromOrigins: [window.location.origin] } : undefined)
          availability = discovered.some(tool => tool.name === 'get_availability')
        } else {
          availability = names.includes('get_availability')
        }
      } catch {
        availability = names.includes('get_availability')
      }
      const detail = { supported: true, tools: names, availability }
      window.dispatchEvent(new CustomEvent('daymark-webmcp', { detail }))
      if (new URLSearchParams(window.location.search).get('daymark_verify') === '1') {
        window.parent.postMessage({ source: 'daymark', type: 'webmcp-verify', ...detail }, window.location.origin)
      }
    }

    void register()
    return () => controller.abort()
  }, [slug])

  if (support === 'unsupported') return <p className="sr-only">Unsupported in this browser. You can still use the booking form.</p>
  if (support === 'disabled') return <p className="sr-only">Website AI booking is turned off. The booking form is still available.</p>
  return <span hidden data-daymark-webmcp={support} />
}

export function detectWebMcpSupport() {
  return Boolean(modelContext())
}
