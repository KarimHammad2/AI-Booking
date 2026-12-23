import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { createAdminClient } from '@/lib/supabase/admin'
import { DaymarkError } from '@/lib/server/errors'
import { appOrigin } from '@/lib/server/http'
import { addDays, formatInZone, nowUtc } from '@/lib/server/time'
import {
  bookingPageUrl,
  configFingerprint,
  connectionUrl,
  deriveStatus,
  listAiTools,
  loadAiSettings,
  type AiChannel,
} from '@/lib/server/ai-channels'
import type { Json } from '@/lib/database.types'

type CheckResult = {
  channel: AiChannel
  status: string
  passed: string[]
  failure: string | null
  next_action: string | null
  evidence: Record<string, unknown>
  browser_supported: boolean | null
}

function probeHeaders(channel: AiChannel) {
  return {
    'x-daymark-transport': channel === 'webmcp' ? 'webmcp' : 'mcp',
    'x-daymark-probe': 'verify',
    'x-daymark-run-id': `verify-${channel}-${Date.now()}`,
  }
}

async function firstBookableService(workspaceId: string, channel: AiChannel) {
  const admin = createAdminClient()
  const { data } = await admin.from('services').select('*').eq('workspace_id', workspaceId).eq('active', true).is('archived_at', null)
  return (data ?? []).find(service => service.channel_ai && (channel === 'webmcp' ? service.channel_webmcp : service.channel_remote_mcp)) ?? null
}

async function readJson(response: Response) {
  const text = await response.text()
  try {
    return JSON.parse(text) as Record<string, unknown>
  } catch {
    return { raw: text.slice(0, 200) }
  }
}

export async function verifyWebsiteAi(workspaceId: string, slug: string, browser?: { supported?: boolean; tools?: string[]; availability?: boolean }) {
  const origin = appOrigin()
  const passed: string[] = []
  const evidence: Record<string, unknown> = { booking_url: bookingPageUrl(slug) }
  const settings = await loadAiSettings(workspaceId)
  if (!settings.website_ai_enabled) {
    return saveCheck(workspaceId, {
      channel: 'webmcp',
      status: 'Off',
      passed,
      failure: 'Website AI booking is turned off.',
      next_action: 'Enable Website AI booking, then verify again.',
      evidence,
      browser_supported: browser?.supported ?? null,
    })
  }

  const page = await fetch(`${origin}/book/${slug}`, { headers: { 'x-daymark-probe': 'verify' } })
  evidence.booking_page_status = page.status
  if (!page.ok) {
    return saveCheck(workspaceId, fail(workspaceId, 'webmcp', passed, evidence, `The booking page returned ${page.status}.`, 'Publish the booking page, then verify again.', browser?.supported ?? null))
  }
  const html = await page.text()
  if (!html.includes('WebMCP') && !html.includes('webmcp') && !html.includes('modelContext')) {
    evidence.page_contains_bridge = false
  } else {
    evidence.page_contains_bridge = true
    passed.push('Booking page is reachable')
  }
  if (!passed.includes('Booking page is reachable')) passed.push('Booking page is reachable')

  const widget = await fetch(`${origin}/widget.js`)
  const widgetSource = await widget.text()
  evidence.widget_allows_tools = widgetSource.includes('allow", "tools"') || widgetSource.includes("allow', 'tools'") || widgetSource.includes('allow="tools"')
  evidence.widget_registers_host_tools = widgetSource.includes('registerHostTools') || widgetSource.includes('list_services')
  if (evidence.widget_allows_tools) passed.push('Embedded widget allows assistant tools')
  else {
    return saveCheck(workspaceId, fail(workspaceId, 'webmcp', passed, evidence, 'The website installer does not allow assistant tools on the embedded booking form.', 'Update the widget installer, then verify again.', browser?.supported ?? null))
  }

  const service = await firstBookableService(workspaceId, 'webmcp')
  if (!service) {
    return saveCheck(workspaceId, fail(workspaceId, 'webmcp', passed, evidence, 'No active service is bookable through Website AI booking.', 'Turn on at least one service for this connection.', browser?.supported ?? null))
  }

  const servicesResponse = await fetch(`${origin}/api/v1/businesses/${slug}/services?channel=ai`, { headers: probeHeaders('webmcp') })
  const servicesBody = await readJson(servicesResponse)
  evidence.list_services_status = servicesResponse.status
  if (!servicesResponse.ok || !Array.isArray(servicesBody.services)) {
    return saveCheck(workspaceId, fail(workspaceId, 'webmcp', passed, evidence, 'Service discovery failed for Website AI booking.', 'Check that the booking page is published and Website AI booking is enabled.', browser?.supported ?? null))
  }
  passed.push('Read-only service discovery succeeded')

  const admin = createAdminClient()
  const { data: workspace } = await admin.from('workspaces').select('timezone').eq('id', workspaceId).single()
  const today = formatInZone(nowUtc(), workspace?.timezone ?? 'Europe/London').date
  const from = addDays(today, 1)
  const availabilityResponse = await fetch(`${origin}/api/v1/businesses/${slug}/availability?service_id=${service.id}&from=${from}&to=${from}&channel=ai`, { headers: probeHeaders('webmcp') })
  const availabilityBody = await readJson(availabilityResponse)
  evidence.availability_status = availabilityResponse.status
  evidence.availability_slot_count = Array.isArray(availabilityBody.slots) ? availabilityBody.slots.length : 0
  if (!availabilityResponse.ok) {
    return saveCheck(workspaceId, fail(workspaceId, 'webmcp', passed, evidence, 'A read-only availability check failed.', 'Retry verification after checking availability settings.', browser?.supported ?? null))
  }
  passed.push('Read-only availability check succeeded')

  if (browser?.supported === false) {
    evidence.browser = 'unsupported'
  } else if (browser?.supported && browser.availability) {
    passed.push('Compatible browser discovered tools and checked availability')
    evidence.browser_tools = browser.tools ?? []
  }

  const verified = Boolean(browser?.supported && browser.availability)
  return saveCheck(workspaceId, {
    channel: 'webmcp',
    status: verified ? 'Verified' : 'Enabled · unverified',
    passed,
    failure: verified ? null : browser?.supported === false ? 'Unsupported in this browser. Server checks passed. Customers can still use the ordinary booking form.' : 'Server checks passed. A compatible browser still needs to discover the tools and complete a read-only availability call.',
    next_action: verified ? null : browser?.supported === false ? 'Open this page in a compatible browser to finish verification. This browser does not mark the business offline.' : 'Use Verify in a compatible browser on the booking page.',
    evidence,
    browser_supported: browser?.supported ?? null,
  })
}

export async function verifyRemoteMcp(workspaceId: string, slug: string) {
  const passed: string[] = []
  const evidence: Record<string, unknown> = { connection_url: connectionUrl(slug) }
  const settings = await loadAiSettings(workspaceId)
  if (!settings.remote_mcp_enabled) {
    return saveCheck(workspaceId, {
      channel: 'remote_mcp',
      status: 'Off',
      passed,
      failure: 'External AI assistant booking is turned off.',
      next_action: 'Enable External AI assistants, then verify again.',
      evidence,
      browser_supported: null,
    })
  }

  const endpoint = connectionUrl(slug)
  const client = new Client({ name: 'daymark-verify', version: '1.0.0' })
  const transport = new StreamableHTTPClientTransport(new URL(endpoint), {
    requestInit: { headers: probeHeaders('remote_mcp') },
  })
  try {
    await client.connect(transport)
    passed.push('MCP client connected')
    const listed = await client.listTools()
    const names = listed.tools.map(tool => tool.name)
    evidence.tools = names
    const expected = await listAiTools(workspaceId, 'remote_mcp')
    const missing = expected.filter(name => !names.includes(name))
    if (missing.length) {
      return saveCheck(workspaceId, fail(workspaceId, 'remote_mcp', passed, evidence, `Tool discovery missed ${missing.join(', ')}.`, 'Retry verification after checking External AI assistant settings.', null))
    }
    passed.push('MCP tool discovery succeeded')

    const services = await client.callTool({ name: 'list_services', arguments: {} })
    evidence.list_services = summariseTool(services)
    passed.push('Read-only service discovery succeeded')

    const service = await firstBookableService(workspaceId, 'remote_mcp')
    if (!service) {
      return saveCheck(workspaceId, fail(workspaceId, 'remote_mcp', passed, evidence, 'No active service is bookable through External AI assistants.', 'Turn on at least one service for this connection.', null))
    }
    const admin = createAdminClient()
    const { data: workspace } = await admin.from('workspaces').select('timezone').eq('id', workspaceId).single()
    const today = formatInZone(nowUtc(), workspace?.timezone ?? 'Europe/London').date
    const from = addDays(today, 1)
    const availability = await client.callTool({ name: 'get_availability', arguments: { service_id: service.id, from, to: from } })
    evidence.availability = summariseTool(availability)
    if (availability.isError) {
      return saveCheck(workspaceId, fail(workspaceId, 'remote_mcp', passed, evidence, 'A read-only availability call failed.', 'Retry verification after checking availability settings.', null))
    }
    passed.push('Read-only availability call succeeded')
    return saveCheck(workspaceId, {
      channel: 'remote_mcp',
      status: 'Verified',
      passed,
      failure: null,
      next_action: null,
      evidence,
      browser_supported: null,
    })
  } catch (error) {
    evidence.error = error instanceof Error ? error.message : 'MCP verification failed'
    return saveCheck(workspaceId, fail(workspaceId, 'remote_mcp', passed, evidence, 'The remote MCP connection could not be verified.', 'Confirm the HTTPS connection URL is reachable, then verify again.', null))
  } finally {
    await transport.close().catch(() => undefined)
    await client.close().catch(() => undefined)
  }
}

function summariseTool(result: unknown) {
  const value = result as { isError?: boolean; content?: Array<{ text?: string }> }
  const text = value.content?.[0]?.text ?? ''
  return { isError: Boolean(value.isError), preview: text.slice(0, 240) }
}

function fail(workspaceId: string, channel: AiChannel, passed: string[], evidence: Record<string, unknown>, failure: string, next_action: string, browser_supported: boolean | null): CheckResult {
  void workspaceId
  return { channel, status: 'Needs attention', passed, failure, next_action, evidence, browser_supported }
}

async function saveCheck(workspaceId: string, result: CheckResult) {
  const admin = createAdminClient()
  const fingerprint = await configFingerprint(workspaceId)
  const row = {
    workspace_id: workspaceId,
    channel: result.channel,
    status: result.status,
    checked_at: new Date().toISOString(),
    config_revision: fingerprint.revision,
    passed: result.passed,
    failure: result.failure,
    next_action: result.next_action,
    evidence: result.evidence as Json,
    browser_supported: result.browser_supported,
  }
  const { error } = await admin.from('ai_connection_checks').upsert(row, { onConflict: 'workspace_id,channel' })
  if (error) throw new DaymarkError('validation_error', 'Could not save this verification result.')
  return loadConnectionState(workspaceId)
}

export async function loadConnectionState(workspaceId: string) {
  const admin = createAdminClient()
  const settings = await loadAiSettings(workspaceId)
  const fingerprint = await configFingerprint(workspaceId)
  const [{ data: workspace }, { data: widget }, { data: services }, { data: checks }, { data: lastWeb }, { data: lastRemote }, { data: clients }] = await Promise.all([
    admin.from('workspaces').select('slug, name, timezone').eq('id', workspaceId).single(),
    admin.from('widget_settings').select('published, last_seen_at, last_seen_origin').eq('workspace_id', workspaceId).maybeSingle(),
    admin.from('services').select('id, name, active, channel_ai, channel_webmcp, channel_remote_mcp, duration_minutes').eq('workspace_id', workspaceId).eq('active', true).is('archived_at', null).order('created_at'),
    admin.from('ai_connection_checks').select('*').eq('workspace_id', workspaceId),
    admin.from('bookings').select('id, confirmed_at, public_reference, transport').eq('workspace_id', workspaceId).eq('transport', 'webmcp').not('confirmed_at', 'is', null).order('confirmed_at', { ascending: false }).limit(1),
    admin.from('bookings').select('id, confirmed_at, public_reference, transport').eq('workspace_id', workspaceId).in('transport', ['mcp', 'remote_mcp']).not('confirmed_at', 'is', null).order('confirmed_at', { ascending: false }).limit(1),
    admin.from('agent_clients').select('id, name, scopes, revoked_at, created_at').eq('workspace_id', workspaceId).order('created_at', { ascending: false }),
  ])
  if (!workspace) throw new DaymarkError('not_found', 'Business not found.')
  const webCheck = (checks ?? []).find(item => item.channel === 'webmcp') ?? null
  const remoteCheck = (checks ?? []).find(item => item.channel === 'remote_mcp') ?? null
  const webServices = (services ?? []).filter(service => service.channel_ai && service.channel_webmcp)
  const remoteServices = (services ?? []).filter(service => service.channel_ai && service.channel_remote_mcp)
  const webTools = await listAiTools(workspaceId, 'webmcp')
  const remoteTools = await listAiTools(workspaceId, 'remote_mcp')
  return {
    settings,
    fingerprint,
    business: { slug: workspace.slug, name: workspace.name, timezone: workspace.timezone, booking_url: bookingPageUrl(workspace.slug), connection_url: connectionUrl(workspace.slug) },
    installation: { published: Boolean(widget?.published), last_seen_at: widget?.last_seen_at ?? null, last_seen_origin: widget?.last_seen_origin ?? null },
    services: (services ?? []).map(service => ({
      id: service.id,
      name: service.name,
      duration_minutes: service.duration_minutes,
      website_ai: Boolean(service.channel_ai && service.channel_webmcp),
      remote_mcp: Boolean(service.channel_ai && service.channel_remote_mcp),
    })),
    website: {
      status: deriveStatus({ enabled: settings.website_ai_enabled, published: Boolean(widget?.published), hasServices: webServices.length > 0, check: webCheck, revision: fingerprint.revision }),
      tools: webTools,
      tool_count: webTools.length,
      check: webCheck,
      last_booking: lastWeb?.[0] ?? null,
    },
    remote: {
      status: deriveStatus({ enabled: settings.remote_mcp_enabled, published: Boolean(widget?.published), hasServices: remoteServices.length > 0, check: remoteCheck, revision: fingerprint.revision }),
      tools: remoteTools,
      tool_count: remoteTools.length,
      check: remoteCheck,
      last_booking: lastRemote?.[0] ?? null,
    },
    clients: (clients ?? []).map(client => ({ id: client.id, name: client.name, scopes: client.scopes, revoked_at: client.revoked_at, created_at: client.created_at })),
  }
}

export async function recordBrowserEvidence(workspaceId: string, evidence: { supported: boolean; tools?: string[]; availability?: boolean }) {
  const admin = createAdminClient()
  const { data: workspace } = await admin.from('workspaces').select('slug').eq('id', workspaceId).single()
  if (!workspace) throw new DaymarkError('not_found', 'Business not found.')
  return verifyWebsiteAi(workspaceId, workspace.slug, evidence)
}
