export {}

const appOrigin = process.env.NEXT_PUBLIC_APP_ORIGIN ?? 'http://localhost:3000'
const secret = process.env.DAYMARK_WORKER_SECRET

async function tick() {
  if (!secret) {
    console.error('DAYMARK_WORKER_SECRET is not set.')
    process.exit(1)
  }
  const response = await fetch(`${appOrigin}/api/internal/worker`, {
    method: 'POST',
    headers: { authorization: `Bearer ${secret}` },
  })
  const body = await response.json()
  console.log(new Date().toISOString(), response.status, body)
}

void tick()
