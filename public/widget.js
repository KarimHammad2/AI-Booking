(function () {
  var script = document.currentScript
  if (!script) return
  var business = script.getAttribute('data-business')
  var installation = script.getAttribute('data-installation') || ''
  var target = script.getAttribute('data-target') || '#daymark-booking'
  var origin = script.getAttribute('data-origin') || new URL(script.src).origin
  var mode = script.getAttribute('data-mode') || 'inline'
  var placement = script.getAttribute('data-placement') || 'inline'
  var label = script.getAttribute('data-label') || 'Book an appointment'
  var accent = script.getAttribute('data-accent') || '#096550'
  if (!business) {
    console.error('[Daymark] Missing data-business on the widget script.')
    return
  }

  function storage(kind) {
    try { return window[kind] } catch (error) { return null }
  }

  function id(key, store) {
    var current = store ? store.getItem(key) : null
    if (current) return current
    var next = Math.random().toString(36).slice(2) + Date.now().toString(36)
    if (store) store.setItem(key, next)
    return next
  }

  function consent() {
    var value = window.DaymarkConsent && window.DaymarkConsent.status
    return value === 'granted' || value === 'denied' ? value : 'unknown'
  }

  function diagnostics() {
    try {
      return new URLSearchParams(location.search).get('daymark_debug') === '1' || script.getAttribute('data-environment') === 'test'
    } catch (error) {
      return false
    }
  }

  function analyticsIds() {
    if (consent() !== 'granted') return { visitor: null, session: null }
    var visitor = id('daymark.visitor.' + installation, storage('localStorage'))
    var sessionStore = storage('sessionStorage')
    var stampKey = 'daymark.session.stamp.' + installation
    var sessionKey = 'daymark.session.' + installation
    var last = Number(sessionStore && sessionStore.getItem(stampKey))
    if (!last || Date.now() - last > 30 * 60 * 1000) {
      if (sessionStore) sessionStore.removeItem(sessionKey)
    }
    var session = id(sessionKey, sessionStore)
    if (sessionStore) sessionStore.setItem(stampKey, String(Date.now()))
    if (sessionStore) sessionStore.setItem('daymark.analytics.session', session)
    return { visitor: visitor, session: session }
  }

  function handoff(frameWindow) {
    if (!frameWindow) return
    var ids = analyticsIds()
    frameWindow.postMessage({
      source: 'daymark-host',
      type: 'analytics',
      consent: consent(),
      session_id: ids.session,
      visitor_id: ids.visitor,
      installation_id: installation,
      environment: diagnostics() ? 'test' : 'live',
    }, origin)
  }

  function trackHost() {
    if (!installation || consent() !== 'granted') return
    var ids = analyticsIds()
    var sessionStore = storage('sessionStorage')
    var seen = 'daymark.page.' + location.pathname
    if (sessionStore && sessionStore.getItem(seen) === ids.session) return
    if (sessionStore) sessionStore.setItem(seen, ids.session)
    var body = {
      installation_id: installation,
      consent: 'granted',
      host_page: true,
      environment: diagnostics() ? 'test' : 'live',
      events: [{
        event_id: (ids.session + ':' + location.pathname).slice(0, 200),
        name: 'page_view',
        event_time: new Date().toISOString(),
        session_id: ids.session,
        visitor_id: ids.visitor,
        path: location.pathname,
        referrer: document.referrer,
        width: window.innerWidth,
      }],
    }
    fetch(origin + '/api/analytics/collect', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), keepalive: true }).catch(function () {})
  }

  window.Daymark = window.Daymark || {}
  window.Daymark.consent = function (status) {
    if (status === 'reset') {
      window.DaymarkConsent = { status: 'unknown' }
      status = 'unknown'
    } else {
      window.DaymarkConsent = { status: status }
    }
    if (status !== 'granted') {
      try {
        localStorage.removeItem('daymark.visitor.' + installation)
        sessionStorage.removeItem('daymark.session.' + installation)
        sessionStorage.removeItem('daymark.analytics.session')
        sessionStorage.removeItem('daymark.session.stamp.' + installation)
      } catch (error) {}
      return
    }
    trackHost()
  }

  function report() {
    if (business === 'willow-nursery') return
    try {
      fetch(origin + '/api/v1/businesses/' + encodeURIComponent(business) + '/widget-seen', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ installation_id: installation }),
        keepalive: true,
      }).catch(function () {})
    } catch (error) {}
  }

  function frame() {
    var iframe = document.createElement('iframe')
    iframe.src = origin + '/embed/' + encodeURIComponent(business)
    iframe.addEventListener('load', function () { handoff(iframe.contentWindow) })
    iframe.title = 'Book an appointment'
    iframe.style.width = '100%'
    iframe.style.height = '640px'
    iframe.style.border = '0'
    iframe.style.display = 'block'
    iframe.setAttribute('loading', 'lazy')
    iframe.setAttribute('allow', 'tools')
    return iframe
  }

  function registerHostTools() {
    var host = document.modelContext || navigator.modelContext
    if (!host || !host.registerTool) return
    var controller = new AbortController()
    window.Daymark = window.Daymark || {}
    window.Daymark.unregisterTools = function () { controller.abort() }
    var headers = { 'x-daymark-transport': 'webmcp' }
    var register = function (tool) {
      return host.registerTool(tool, { signal: controller.signal })
    }
    fetch(origin + '/api/v1/businesses/' + encodeURIComponent(business) + '/ai-booking').then(function (response) { return response.json() }).then(function (config) {
      if (!config || !config.website_ai_enabled) return
      var tools = [
        { name: 'list_services', description: 'List services this business allows website assistants to book.', inputSchema: { type: 'object', properties: {} }, execute: function () { return fetch(origin + '/api/v1/businesses/' + encodeURIComponent(business) + '/services?channel=ai', { headers: headers }).then(function (response) { return response.json() }) } },
        { name: 'get_availability', description: 'Return available start times for a service.', inputSchema: { type: 'object', properties: { service_id: { type: 'string' }, from: { type: 'string' }, to: { type: 'string' } } }, execute: function (input) { var params = new URLSearchParams({ service_id: input.service_id, from: input.from, to: input.to, channel: 'ai' }); return fetch(origin + '/api/v1/businesses/' + encodeURIComponent(business) + '/availability?' + params, { headers: headers }).then(function (response) { return response.json() }) } },
        { name: 'prepare_booking', description: 'Prepare a booking for customer review. This does not create an appointment.', inputSchema: { type: 'object', additionalProperties: true }, execute: function (input) { return fetch(origin + '/api/v1/businesses/' + encodeURIComponent(business) + '/booking-intents', { method: 'POST', headers: { 'content-type': 'application/json', 'x-daymark-transport': 'webmcp' }, body: JSON.stringify(input) }).then(function (response) { return response.json() }) } },
      ]
      return Promise.all(tools.map(register))
    }).catch(function () {})
  }

  function textOn(colour) {
    var match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(colour)
    if (!match) return '#ffffff'
    var parts = [match[1], match[2], match[3]].map(function (part) {
      var value = parseInt(part, 16) / 255
      return value <= 0.03928 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4)
    })
    var luminance = 0.2126 * parts[0] + 0.7152 * parts[1] + 0.0722 * parts[2]
    return 1.05 / (luminance + 0.05) >= 3.6 ? '#ffffff' : '#172D28'
  }

  function styleButton(button) {
    button.style.appearance = 'none'
    button.style.border = '0'
    button.style.borderRadius = '999px'
    button.style.padding = '12px 18px'
    button.style.background = accent
    button.style.color = textOn(accent)
    button.style.font = '600 15px/1.2 Inter, system-ui, sans-serif'
    button.style.cursor = 'pointer'
    button.style.boxShadow = '0 8px 24px rgba(23, 45, 40, 0.2)'
  }

  function openDialog() {
    var existing = document.getElementById('daymark-booking-dialog')
    if (existing) return
    var overlay = document.createElement('div')
    overlay.id = 'daymark-booking-dialog'
    overlay.setAttribute('role', 'dialog')
    overlay.setAttribute('aria-modal', 'true')
    overlay.style.position = 'fixed'
    overlay.style.inset = '0'
    overlay.style.zIndex = '2147483000'
    overlay.style.background = 'rgba(23, 45, 40, 0.48)'
    overlay.style.display = 'flex'
    overlay.style.alignItems = window.matchMedia('(max-width: 720px)').matches ? 'stretch' : 'center'
    overlay.style.justifyContent = 'center'
    overlay.style.padding = window.matchMedia('(max-width: 720px)').matches ? '0' : '24px'

    var panel = document.createElement('div')
    panel.style.position = 'relative'
    panel.style.width = window.matchMedia('(max-width: 720px)').matches ? '100%' : 'min(960px, 96vw)'
    panel.style.height = window.matchMedia('(max-width: 720px)').matches ? '100%' : 'min(860px, 92vh)'
    panel.style.background = '#ffffff'
    panel.style.borderRadius = window.matchMedia('(max-width: 720px)').matches ? '0' : '18px'
    panel.style.overflow = 'hidden'
    panel.style.boxShadow = '0 24px 80px rgba(23, 45, 40, 0.28)'

    var close = document.createElement('button')
    close.type = 'button'
    close.setAttribute('aria-label', 'Close booking')
    close.textContent = '×'
    close.style.position = 'absolute'
    close.style.top = '10px'
    close.style.right = '10px'
    close.style.zIndex = '2'
    close.style.width = '36px'
    close.style.height = '36px'
    close.style.border = '0'
    close.style.borderRadius = '999px'
    close.style.background = 'rgba(255,255,255,0.92)'
    close.style.fontSize = '24px'
    close.style.cursor = 'pointer'

    var iframe = frame()
    iframe.style.height = '100%'
    iframe.style.minHeight = '100%'
    panel.appendChild(close)
    panel.appendChild(iframe)
    overlay.appendChild(panel)
    document.body.appendChild(overlay)
    document.body.style.overflow = 'hidden'

    function shut() {
      overlay.remove()
      document.body.style.overflow = ''
      document.removeEventListener('keydown', onKey)
    }
    function onKey(event) {
      if (event.key === 'Escape') shut()
    }
    close.addEventListener('click', shut)
    overlay.addEventListener('click', function (event) {
      if (event.target === overlay) shut()
    })
    document.addEventListener('keydown', onKey)
  }

  function watchSpa() {
    var push = history.pushState
    history.pushState = function () {
      push.apply(history, arguments)
      trackHost()
    }
    window.addEventListener('popstate', trackHost)
  }

  if (script.getAttribute('data-analytics') === 'only') {
    trackHost()
    watchSpa()
    return
  }

  var mount = null
  if (mode === 'popup' && placement === 'floating') {
    mount = document.createElement('div')
    mount.id = 'daymark-booking-float'
    document.body.appendChild(mount)
  } else {
    mount = document.querySelector(target)
    if (!mount) {
      console.error('[Daymark] Could not find the widget target "' + target + '". Add the matching element, or use data-placement="floating" for a popup button.')
      return
    }
  }

  if (mount.getAttribute('data-daymark-mounted') === business) return
  mount.setAttribute('data-daymark-mounted', business)

  if (mode === 'popup') {
    var button = document.createElement('button')
    button.type = 'button'
    button.textContent = label
    styleButton(button)
    if (placement === 'floating') {
      button.style.position = 'fixed'
      button.style.right = '20px'
      button.style.bottom = '20px'
      button.style.zIndex = '2147482999'
    }
    button.addEventListener('click', openDialog)
    mount.appendChild(button)
  } else {
    mount.appendChild(frame())
  }

  report()
  trackHost()
  watchSpa()
  registerHostTools()

  window.addEventListener('message', function (event) {
    if (event.origin !== origin) return
    if (!event.data || event.data.source !== 'daymark') return
    if (event.data.type === 'ready') {
      var frames = document.querySelectorAll('iframe[title="Book an appointment"]')
      for (var r = 0; r < frames.length; r += 1) handoff(frames[r].contentWindow)
    }
    if (event.data.type === 'resize' && typeof event.data.height === 'number') {
      var frames = document.querySelectorAll('iframe[title="Book an appointment"]')
      for (var i = 0; i < frames.length; i += 1) {
        var iframe = frames[i]
        if (iframe.closest('#daymark-booking-dialog')) continue
        iframe.style.height = Math.max(320, event.data.height) + 'px'
      }
    }
  })
})()
