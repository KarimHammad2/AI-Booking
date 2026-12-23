export function isProbe(request: Request) {
  return request.headers.get('x-daymark-probe') === 'verify'
}

export function requestEnvironment(request: Request): 'live' | 'test' {
  if (isProbe(request)) return 'test'
  return request.headers.get('x-daymark-environment') === 'test' ? 'test' : 'live'
}
