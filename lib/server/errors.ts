export type DaymarkErrorCode =
  | 'validation_error'
  | 'unauthenticated'
  | 'forbidden'
  | 'not_found'
  | 'slot_taken'
  | 'slot_unavailable'
  | 'approval_required'
  | 'intent_expired'
  | 'intent_consumed'
  | 'idempotency_conflict'
  | 'schedule_changed'
  | 'channel_disabled'
  | 'calendar_unknown'
  | 'needs_connection'
  | 'rate_limited'
  | 'conflict'

const statusByCode: Record<DaymarkErrorCode, number> = {
  validation_error: 400,
  unauthenticated: 401,
  forbidden: 403,
  not_found: 404,
  slot_taken: 409,
  slot_unavailable: 409,
  approval_required: 409,
  intent_expired: 410,
  intent_consumed: 409,
  idempotency_conflict: 409,
  schedule_changed: 409,
  channel_disabled: 403,
  calendar_unknown: 503,
  needs_connection: 503,
  rate_limited: 429,
  conflict: 409,
}

export class DaymarkError extends Error {
  code: DaymarkErrorCode
  status: number
  details?: unknown

  constructor(code: DaymarkErrorCode, message: string, details?: unknown) {
    super(message)
    this.code = code
    this.status = statusByCode[code]
    this.details = details
  }
}

export function errorBody(error: unknown, requestId: string) {
  if (error instanceof DaymarkError) {
    return { error: { code: error.code, message: error.message, details: error.details ?? null, request_id: requestId } }
  }
  return { error: { code: 'validation_error', message: 'The request could not be completed.', details: null, request_id: requestId } }
}

export function mapDatabaseError(error: { message?: string } | null): DaymarkError {
  const message = error?.message ?? ''
  if (message.includes('slot_taken')) return new DaymarkError('slot_taken', 'That time is no longer available.')
  if (message.includes('approval_required')) return new DaymarkError('approval_required', 'Customer approval is required.')
  if (message.includes('intent_expired')) return new DaymarkError('intent_expired', 'This booking review has expired.')
  if (message.includes('intent_consumed')) return new DaymarkError('intent_consumed', 'This booking has already been confirmed.')
  if (message.includes('approval_declined')) return new DaymarkError('approval_required', 'This booking request was declined.')
  if (message.includes('idempotency_conflict')) return new DaymarkError('idempotency_conflict', 'This idempotency key was reused with a different request.')
  if (message.includes('schedule_changed')) return new DaymarkError('schedule_changed', 'Availability changed. Review the time again.')
  if (message.includes('slug_reserved')) return new DaymarkError('validation_error', 'That booking link is reserved.')
  throw new Error(message || 'The request could not be completed.')
}
