import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'

type Appointment = { id: string; calendarId?: string; contactId?: string; startTime?: string; title?: string }

export type FakeProviderState = {
  googleEvents: Map<string, unknown>
  ghlAppointments: Map<string, Appointment>
  ghlContacts: Map<string, { id: string; email: string }>
  googleWrites: number
  ghlWrites: number
}

function readBody(request: IncomingMessage) {
  return new Promise<string>((resolve, reject) => {
    const chunks: Buffer[] = []
    request.on('data', chunk => chunks.push(Buffer.from(chunk)))
    request.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    request.on('error', reject)
  })
}

function json(response: ServerResponse, status: number, body: unknown) {
  response.writeHead(status, { 'content-type': 'application/json' })
  response.end(JSON.stringify(body))
}

export async function startFakeProviders() {
  const state: FakeProviderState = {
    googleEvents: new Map(),
    ghlAppointments: new Map(),
    ghlContacts: new Map(),
    googleWrites: 0,
    ghlWrites: 0,
  }

  const server = createServer(async (request, response) => {
    const url = new URL(request.url ?? '/', 'http://127.0.0.1')
    const body = request.method === 'GET' || request.method === 'DELETE' ? '' : await readBody(request)

    if (url.pathname === '/token' || url.pathname === '/oauth/token') {
      json(response, 200, { access_token: 'fake-access', refresh_token: 'fake-refresh', expires_in: 3600, token_type: 'Bearer' })
      return
    }
    if (url.pathname === '/calendar/v3/users/me/calendarList') {
      json(response, 200, { items: [{ id: 'primary', summary: 'Studio calendar', primary: true }] })
      return
    }
    if (url.pathname === '/calendar/v3/freeBusy') {
      const payload = JSON.parse(body || '{}') as { items?: Array<{ id?: string }> }
      const calendars = Object.fromEntries((payload.items ?? [{ id: 'primary' }]).map(item => [item.id || 'primary', { busy: [] }]))
      json(response, 200, { calendars })
      return
    }
    if (url.pathname === '/calendar/v3/calendars' && request.method === 'POST') {
      const payload = JSON.parse(body || '{}') as { summary?: string }
      json(response, 200, { id: 'daymark-cal', summary: payload.summary || 'Daymark' })
      return
    }
    const googleCalendar = url.pathname.match(/^\/calendar\/v3\/calendars\/([^/]+)$/)
    if (googleCalendar && request.method === 'GET') {
      if (googleCalendar[1] !== 'daymark-cal') {
        json(response, 404, { error: { message: 'missing' } })
        return
      }
      json(response, 200, { id: 'daymark-cal', summary: 'Daymark · Provider Studio' })
      return
    }
    const googleEvent = url.pathname.match(/^\/calendar\/v3\/calendars\/([^/]+)\/events(?:\/([^/]+))?$/)
    if (googleEvent) {
      const eventId = googleEvent[2]
      if (request.method === 'POST') {
        const payload = JSON.parse(body || '{}') as { id?: string }
        const id = payload.id || `g-${state.googleEvents.size + 1}`
        if (state.googleEvents.has(id)) {
          json(response, 409, { error: { message: 'duplicate' } })
          return
        }
        state.googleEvents.set(id, payload)
        state.googleWrites += 1
        json(response, 200, { id })
        return
      }
      if (request.method === 'PATCH' && eventId) {
        state.googleEvents.set(eventId, JSON.parse(body || '{}'))
        json(response, 200, { id: eventId })
        return
      }
      if (request.method === 'GET' && eventId) {
        if (!state.googleEvents.has(eventId)) {
          json(response, 404, { error: { message: 'missing' } })
          return
        }
        json(response, 200, { id: eventId })
        return
      }
      if (request.method === 'DELETE' && eventId) {
        state.googleEvents.delete(eventId)
        response.writeHead(204)
        response.end()
        return
      }
    }
    if (url.pathname === '/contacts/upsert') {
      const payload = JSON.parse(body || '{}') as { email?: string }
      const email = payload.email ?? 'unknown'
      const existing = state.ghlContacts.get(email)
      const id = existing?.id ?? `c-${state.ghlContacts.size + 1}`
      state.ghlContacts.set(email, { id, email })
      json(response, 200, { contact: { id } })
      return
    }
    if (url.pathname === '/calendars/' || url.pathname === '/calendars') {
      json(response, 200, { calendars: [{ id: 'ghl-cal', name: 'HighLevel calendar' }] })
      return
    }
    if (url.pathname === '/calendars/events/appointments' && request.method === 'POST') {
      const payload = JSON.parse(body || '{}') as Appointment
      const id = `a-${state.ghlAppointments.size + 1}`
      state.ghlAppointments.set(id, { ...payload, id })
      state.ghlWrites += 1
      json(response, 200, { id })
      return
    }
    const appointment = url.pathname.match(/^\/calendars\/events\/appointments\/([^/]+)$/)
    if (appointment && request.method === 'PUT') {
      const payload = JSON.parse(body || '{}') as Appointment
      state.ghlAppointments.set(appointment[1], { ...payload, id: appointment[1] })
      json(response, 200, { id: appointment[1] })
      return
    }
    const cancel = url.pathname.match(/^\/calendars\/events\/([^/]+)$/)
    if (cancel && request.method === 'DELETE') {
      state.ghlAppointments.delete(cancel[1])
      json(response, 200, { ok: true })
      return
    }
    json(response, 404, { error: 'not found', path: url.pathname })
  })

  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Fake provider did not bind.')
  const base = `http://127.0.0.1:${address.port}`
  return {
    base,
    state,
    close: () => new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())),
  }
}
