import { requireMembership, requireUser } from '@/lib/server/auth'
import { createWorkspace, loadWorkspaceData } from '@/lib/server/workspace'
import { cancelBooking, confirmBooking, markBookingOutcome, prepareBooking, rescheduleBooking } from '@/lib/server/booking'
import { createAdminClient } from '@/lib/supabase/admin'
import { assertSameOrigin, fail, json, requestId } from '@/lib/server/http'
import { DaymarkError } from '@/lib/server/errors'
import type { Database } from '@/lib/database.types'
import { hashToken, randomToken } from '@/lib/server/crypto'
import { zonedLocalToUtc } from '@/lib/server/time'
import { isValidTimeZone } from '@/lib/regional'
import { parseWidgetConfig } from '@/lib/widget-config'
import type { Json } from '@/lib/database.types'

export async function POST(request: Request) {
  const id = requestId(request)
  try {
    assertSameOrigin(request)
    const body = await request.json() as Record<string, unknown>
    const action = String(body.action ?? '')
    const { userId, email } = await requireUser()
    const admin = createAdminClient()

    if (action === 'create_workspace') {
      const workspaceId = await createWorkspace(userId, {
        name: String(body.name ?? ''),
        location: String(body.location ?? ''),
        serviceName: String(body.serviceName ?? 'Appointment'),
        duration: Number(body.duration ?? 30),
        meetingType: body.meetingType === 'By phone' ? 'By phone' : 'In person',
        daysOpen: Array.isArray(body.daysOpen) ? body.daysOpen.map(Boolean) : [true, true, true, true, true, false, false],
        openingTime: String(body.openingTime ?? '09:00'),
        closingTime: String(body.closingTime ?? '17:00'),
        contactEmail: email,
      })
      return json({ workspace: await loadWorkspaceData(workspaceId) }, 200, id)
    }

    const workspaceId = String(body.workspaceId ?? '')
    const membership = await requireMembership(workspaceId)

    if (action === 'save_services') {
      if (membership.role !== 'owner') throw new DaymarkError('forbidden', 'Only an owner can change services.')
      const items = Array.isArray(body.services) ? body.services as Array<Record<string, unknown>> : []
      const { data: resource, error: resourceError } = await admin.from('resources').select('id').eq('workspace_id', workspaceId).eq('is_default', true).single()
      if (resourceError || !resource) throw new DaymarkError('not_found', 'This business has no booking resource.')
      for (const item of items) {
        const payload = {
          workspace_id: workspaceId,
          resource_id: resource.id,
          name: String(item.name ?? ''),
          duration_minutes: Number(item.duration ?? 30),
          description: String(item.description ?? ''),
          colour: String(item.colour ?? '#279271'),
          location: String(item.location ?? ''),
          meeting_type: item.meetingType === 'By phone' ? 'By phone' as const : 'In person' as const,
          active: Boolean(item.active),
          channel_website: Boolean((item.channels as { website?: boolean } | undefined)?.website),
          channel_ai: Boolean((item.channels as { ai?: boolean } | undefined)?.ai),
          channel_webmcp: Boolean((item.channels as { ai?: boolean } | undefined)?.ai),
          channel_remote_mcp: Boolean((item.channels as { ai?: boolean } | undefined)?.ai),
          channel_staff: Boolean((item.channels as { staff?: boolean } | undefined)?.staff),
        }
        if (typeof item.id === 'string' && item.id.includes('-') && item.id.length > 20) {
          const { error } = await admin.from('services').update(payload).eq('id', item.id).eq('workspace_id', workspaceId)
          if (error) throw new DaymarkError('validation_error', 'Could not save this service.')
        } else {
          const { error } = await admin.from('services').insert(payload)
          if (error) throw new DaymarkError('conflict', error.message.includes('duplicate') || error.code === '23505' ? 'A service with this name already exists.' : 'Could not save this service.')
        }
      }
      const { bumpAiRevision } = await import('@/lib/server/ai-channels')
      await bumpAiRevision(workspaceId)
      const { error: revisionError } = await admin.from('schedule_settings').update({ revision: Date.now() }).eq('workspace_id', workspaceId)
      if (revisionError) throw new DaymarkError('validation_error', 'Could not save services.')
      return json({ workspace: await loadWorkspaceData(workspaceId) }, 200, id)
    }

    if (action === 'archive_service') {
      if (membership.role !== 'owner') throw new DaymarkError('forbidden', 'Only an owner can archive services.')
      const { error } = await admin.from('services').update({ active: false, archived_at: new Date().toISOString() }).eq('id', String(body.serviceId)).eq('workspace_id', workspaceId)
      if (error) throw new DaymarkError('validation_error', 'Could not archive this service.')
      return json({ workspace: await loadWorkspaceData(workspaceId) }, 200, id)
    }

    if (action === 'save_availability') {
      if (membership.role !== 'owner') throw new DaymarkError('forbidden', 'Only an owner can change availability.')
      const availability = body.availability as Record<string, unknown>
      const daysOpen = Array.isArray(availability.daysOpen) ? availability.daysOpen.map(Boolean) : []
      const dayHours = Array.isArray(availability.dayHours) ? availability.dayHours as Array<{ start?: string; end?: string }> : []
      const nextHours: Array<{ workspace_id: string; weekday: number; start_local: string; end_local: string }> = []
      for (let day = 0; day < 7; day += 1) {
        if (daysOpen[day]) {
          const start = String(dayHours[day]?.start ?? availability.openingTime ?? '09:00')
          const end = String(dayHours[day]?.end ?? availability.closingTime ?? '17:00')
          if (end <= start) throw new DaymarkError('validation_error', 'Each open day needs an end time after the start time.')
          nextHours.push({ workspace_id: workspaceId, weekday: day, start_local: start, end_local: end })
        }
      }
      const { error: hoursDeleteError } = await admin.from('weekly_hours').delete().eq('workspace_id', workspaceId)
      if (hoursDeleteError) throw new DaymarkError('validation_error', 'Could not save availability.')
      if (nextHours.length > 0) {
        const { error: hoursInsertError } = await admin.from('weekly_hours').insert(nextHours)
        if (hoursInsertError) throw new DaymarkError('validation_error', 'Could not save availability.')
      }
      const { error: breaksDeleteError } = await admin.from('weekly_breaks').delete().eq('workspace_id', workspaceId)
      if (breaksDeleteError) throw new DaymarkError('validation_error', 'Could not save availability.')
      if (availability.lunchEnabled) {
        const { error: breaksInsertError } = await admin.from('weekly_breaks').insert({
          workspace_id: workspaceId,
          weekday: null,
          start_local: String(availability.lunchStart ?? '12:00'),
          end_local: String(availability.lunchEnd ?? '13:00'),
        })
        if (breaksInsertError) throw new DaymarkError('validation_error', 'Could not save availability.')
      }
      const { error: overridesDeleteError } = await admin.from('date_overrides').delete().eq('workspace_id', workspaceId)
      if (overridesDeleteError) throw new DaymarkError('validation_error', 'Could not save availability.')
      for (const override of (availability.dateOverrides as Array<Record<string, string>> | undefined) ?? []) {
        const { error: overrideInsertError } = await admin.from('date_overrides').insert({
          workspace_id: workspaceId,
          on_date: override.date,
          kind: override.kind === 'closed' ? 'closed' : override.kind === 'morning' ? 'morning' : 'custom',
          start_local: override.kind === 'closed' ? null : override.start ?? '09:00',
          end_local: override.kind === 'closed' ? null : override.end ?? '12:00',
          note: override.note ?? '',
        })
        if (overrideInsertError) throw new DaymarkError('validation_error', 'Could not save availability.')
      }
      const { error: settingsError } = await admin.from('schedule_settings').update({
        buffer_minutes: Number(availability.bufferMinutes ?? 0),
        notice_minutes: Number(availability.minimumNoticeMinutes ?? 0),
        horizon_days: Number(availability.bookingWindowDays ?? 60),
        avoid_calendar_conflicts: Boolean(availability.avoidCalendarConflicts),
        revision: Date.now(),
      }).eq('workspace_id', workspaceId)
      if (settingsError) throw new DaymarkError('validation_error', 'Could not save availability.')
      return json({ workspace: await loadWorkspaceData(workspaceId) }, 200, id)
    }

    if (action === 'save_widget') {
      if (membership.role !== 'owner') throw new DaymarkError('forbidden', 'Only an owner can change the widget.')
      const widget = body.widget as Record<string, unknown>
      let config
      try {
        config = parseWidgetConfig(widget.config ?? widget, {
          heading: String(widget.heading ?? 'Book an appointment'),
          button_label: String(widget.buttonText ?? widget.buttonLabel ?? 'Continue'),
          accent: String(widget.accent ?? '#096550'),
          show_service_details: Boolean(widget.showServiceDetails ?? widget.show_service_details ?? true),
          show_branding: Boolean(widget.showDaymarkBranding ?? widget.showBranding ?? true),
        })
      } catch (error) {
        throw new DaymarkError('validation_error', error instanceof Error ? error.message : 'Could not save widget settings.')
      }
      const { coverImageUrl: _cover, thankYouImageUrl: _thanks, ...stored } = config
      const { error } = await admin.from('widget_settings').update({
        heading: stored.heading,
        button_label: stored.buttonLabel,
        accent: stored.accent,
        show_service_details: stored.showServiceDetails,
        show_branding: stored.showBranding,
        config: stored as unknown as Json,
        published: true,
      }).eq('workspace_id', workspaceId)
      if (error) throw new DaymarkError('validation_error', 'Could not save widget settings.')
      return json({ workspace: await loadWorkspaceData(workspaceId) }, 200, id)
    }

    if (action === 'save_profile') {
      if (membership.role !== 'owner') throw new DaymarkError('forbidden', 'Only an owner can change business settings.')
      const profile = body.profile as Record<string, string>
      const name = String(profile.name ?? '').trim()
      const email = String(profile.email ?? '').trim()
      const timezone = String(profile.timezone || 'Europe/London')
      if (!name) throw new DaymarkError('validation_error', 'Enter a business name.')
      if (email && !/^\S+@\S+\.\S+$/.test(email)) throw new DaymarkError('validation_error', 'Enter a complete contact email.')
      if (!isValidTimeZone(timezone)) throw new DaymarkError('validation_error', 'Choose a valid time zone.')
      const { error } = await admin.from('workspaces').update({
        name,
        location: String(profile.location ?? '').trim(),
        city: String(profile.location ?? '').split(',').at(-1)?.trim() || String(profile.location ?? '').trim(),
        contact_email: email,
        contact_phone: String(profile.phone ?? '').trim(),
        timezone,
        time_format: profile.timeFormat === '12 hours' ? '12 hours' : '24 hours',
      }).eq('id', workspaceId)
      if (error) throw new DaymarkError('validation_error', 'Could not save business settings.')
      return json({ workspace: await loadWorkspaceData(workspaceId) }, 200, id)
    }

    if (action === 'save_owner') {
      const name = String(body.name ?? '').trim()
      const language = body.language === 'English (UK)' ? 'English (UK)' : null
      if (!name) throw new DaymarkError('validation_error', 'Enter your name.')
      if (!language) throw new DaymarkError('validation_error', 'Choose a display language.')
      const { error } = await admin.from('profiles').update({ full_name: name, display_language: language }).eq('id', userId)
      if (error) throw new DaymarkError('validation_error', 'Could not save your profile.')
      return json({ ok: true, owner: { name, language } }, 200, id)
    }

    if (action === 'add_lead') {
      const email = String(body.email ?? '').trim()
      const { error } = await admin.from('leads').insert({
        workspace_id: workspaceId,
        email,
        email_normalized: email.toLowerCase(),
        name: String(body.name ?? ''),
        phone: String(body.phone ?? ''),
        first_source: 'Manual',
        stage: (body.status as 'New') ?? 'New',
        service_interest: String(body.service ?? ''),
        enquiry: String(body.enquiry ?? ''),
        note: String(body.note ?? ''),
      })
      if (error) throw new DaymarkError('conflict', 'A lead with this email already exists in this business.')
      return json({ workspace: await loadWorkspaceData(workspaceId) }, 200, id)
    }

    if (action === 'update_lead') {
      const patch = body.patch as Record<string, string>
      const update: Database['public']['Tables']['leads']['Update'] = { last_activity_at: new Date().toISOString() }
      if (typeof patch.name === 'string') update.name = patch.name
      if (typeof patch.email === 'string') {
        update.email = patch.email
        update.email_normalized = patch.email.trim().toLowerCase()
      }
      if (typeof patch.phone === 'string') update.phone = patch.phone
      if (patch.status === 'New' || patch.status === 'Follow-up' || patch.status === 'Contacted' || patch.status === 'Booked') update.stage = patch.status
      if (typeof patch.service === 'string') update.service_interest = patch.service
      if (typeof patch.note === 'string') update.note = patch.note
      const { error } = await admin.from('leads').update(update).eq('id', String(body.leadId)).eq('workspace_id', workspaceId)
      if (error) throw new DaymarkError('conflict', 'Could not update this lead.')
      return json({ workspace: await loadWorkspaceData(workspaceId) }, 200, id)
    }

    if (action === 'create_booking') {
      const { data: workspace } = await admin.from('workspaces').select('timezone').eq('id', workspaceId).single()
      const { data: service } = await admin.from('services').select('id').eq('workspace_id', workspaceId).eq('name', String(body.service)).maybeSingle()
      if (!service || !workspace) throw new DaymarkError('not_found', 'Service not found.')
      const starts = zonedLocalToUtc(String(body.date), String(body.time), workspace.timezone)
      if (!starts) throw new DaymarkError('validation_error', 'That local time is not valid.')
      const prepared = await prepareBooking({
        workspaceId,
        serviceId: service.id,
        startsAt: starts.toISOString(),
        channel: 'staff',
        transport: 'dashboard',
        sessionId: userId,
        name: String(body.name),
        email: String(body.email),
        phone: String(body.phone ?? ''),
      })
      const confirmed = await confirmBooking({
        intentId: prepared.intent_id,
        approvalToken: prepared.approval_token,
        actorKey: `staff:${userId}`,
        idempotencyKey: String(body.idempotencyKey ?? crypto.randomUUID()),
      })
      if (body.note) await admin.from('bookings').update({ note: String(body.note) }).eq('id', confirmed.booking_id)
      return json({ workspace: await loadWorkspaceData(workspaceId), bookingId: confirmed.booking_id }, 200, id)
    }

    if (action === 'cancel_booking') {
      await cancelBooking(workspaceId, String(body.bookingId), `staff:${userId}`, String(body.idempotencyKey ?? crypto.randomUUID()))
      return json({ workspace: await loadWorkspaceData(workspaceId) }, 200, id)
    }

    if (action === 'complete_booking' || action === 'no_show_booking') {
      await markBookingOutcome(workspaceId, String(body.bookingId), action === 'complete_booking' ? 'completed' : 'no_show')
      return json({ workspace: await loadWorkspaceData(workspaceId) }, 200, id)
    }

    if (action === 'reschedule_booking') {
      const { data: workspace } = await admin.from('workspaces').select('timezone').eq('id', workspaceId).single()
      const starts = zonedLocalToUtc(String(body.date), String(body.time), workspace!.timezone)
      if (!starts) throw new DaymarkError('validation_error', 'That local time is not valid.')
      await rescheduleBooking(workspaceId, String(body.bookingId), starts.toISOString())
      return json({ workspace: await loadWorkspaceData(workspaceId) }, 200, id)
    }

    if (action === 'list_members') {
      const { data } = await admin.from('memberships').select('id, role, user_id, revoked_at, profiles!inner(full_name)').eq('workspace_id', workspaceId).is('revoked_at', null)
      const { data: invites } = membership.role === 'owner'
        ? await admin.from('invitations').select('id, email, role, expires_at, accepted_at, revoked_at').eq('workspace_id', workspaceId).is('accepted_at', null).is('revoked_at', null).order('created_at', { ascending: false })
        : { data: [] }
      return json({ members: data ?? [], invites: invites ?? [] }, 200, id)
    }

    if (action === 'revoke_member') {
      if (membership.role !== 'owner') throw new DaymarkError('forbidden', 'Only an owner can revoke members.')
      const target = String(body.userId ?? '')
      const { data: owners } = await admin.from('memberships').select('user_id').eq('workspace_id', workspaceId).eq('role', 'owner').is('revoked_at', null)
      if ((owners ?? []).length <= 1 && (owners ?? []).some(item => item.user_id === target)) {
        throw new DaymarkError('conflict', 'The last owner cannot be removed.')
      }
      const { error } = await admin.from('memberships').update({ revoked_at: new Date().toISOString() }).eq('workspace_id', workspaceId).eq('user_id', target)
      if (error) throw new DaymarkError('validation_error', 'Could not remove this member.')
      return json({ ok: true }, 200, id)
    }

    if (action === 'revoke_invite') {
      if (membership.role !== 'owner') throw new DaymarkError('forbidden', 'Only an owner can revoke invitations.')
      const { error } = await admin.from('invitations').update({ revoked_at: new Date().toISOString() }).eq('id', String(body.inviteId ?? '')).eq('workspace_id', workspaceId).is('accepted_at', null)
      if (error) throw new DaymarkError('validation_error', 'Could not revoke this invitation.')
      return json({ ok: true }, 200, id)
    }

    if (action === 'invite_member') {
      if (membership.role !== 'owner') throw new DaymarkError('forbidden', 'Only an owner can invite members.')
      const token = randomToken()
      const email = String(body.email ?? '').trim().toLowerCase()
      if (!/^\S+@\S+\.\S+$/.test(email)) throw new DaymarkError('validation_error', 'Enter a complete email address.')
      const { error } = await admin.from('invitations').insert({
        workspace_id: workspaceId,
        email,
        role: body.role === 'owner' ? 'owner' : 'staff',
        token_hash: hashToken(token),
        invited_by: userId,
        expires_at: new Date(Date.now() + 7 * 86400000).toISOString(),
      })
      if (error) throw new DaymarkError('validation_error', 'Could not create this invitation.')
      return json({ invitePath: `/invite/${token}` }, 200, id)
    }

    throw new DaymarkError('validation_error', 'Unknown action.')
  } catch (error) {
    return fail(error, id)
  }
}
