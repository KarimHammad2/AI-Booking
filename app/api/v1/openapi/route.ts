import { json } from '@/lib/server/http'

export async function GET() {
  return json({
    openapi: '3.1.0',
    info: { title: 'Daymark booking API', version: '1.0.0' },
    paths: {
      '/api/v1/businesses/{slug}/services': { get: { summary: 'List services' } },
      '/api/v1/businesses/{slug}/availability': { get: { summary: 'Get availability' } },
      '/api/v1/businesses/{slug}/booking-intents': { post: { summary: 'Prepare a booking' } },
      '/api/v1/businesses/{slug}/booking-intents/{id}/confirm': { post: { summary: 'Confirm with customer approval' } },
      '/api/v1/businesses/{slug}/booking-intents/{id}/status': { get: { summary: 'Read attempt status' } },
      '/api/v1/businesses/{slug}/enquiries': { post: { summary: 'Submit an enquiry' } },
    },
  })
}
