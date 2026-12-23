import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { createDaymarkMcp, resolveMcpClient } from '@/lib/server/mcp'
import { resolveBusiness } from '@/lib/server/public'
import { fail, rateLimit, requestId } from '@/lib/server/http'
import { assertAiChannel } from '@/lib/server/ai-channels'
import { isProbe } from '@/lib/server/ai-probe'

async function handle(request: Request, slug: string) {
  const id = requestId(request)
  try {
    await rateLimit(`mcp:${slug}:${request.headers.get('x-forwarded-for') ?? 'local'}`, 60)
    const business = await resolveBusiness(slug, { requirePublished: true })
    await assertAiChannel(business.id, 'mcp', 'ai')
    const client = await resolveMcpClient(request, business.id)
    const runId = request.headers.get('x-daymark-run-id') || crypto.randomUUID()
    const server = createDaymarkMcp(slug, runId, { probe: isProbe(request), clientId: client?.id ?? null })
    const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined })
    await server.connect(transport)
    return await transport.handleRequest(request)
  } catch (error) {
    return fail(error, id)
  }
}

export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params
  return handle(request, slug)
}

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params
  return handle(request, slug)
}

export async function DELETE(request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params
  return handle(request, slug)
}
