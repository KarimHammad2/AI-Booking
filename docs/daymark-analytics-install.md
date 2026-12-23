# Site tracking

Paste this in the shared layout. Use the public origin shown in Booking widget, not a secret.

```html
<script
  src="https://YOUR_DAYMARK_ORIGIN/widget.js"
  data-business="your-slug"
  data-installation="YOUR_PUBLIC_INSTALLATION_ID"
  data-analytics="only"
  defer>
</script>
```

On booking pages, omit `data-analytics="only"` and add the booking target. Reinstalling the script on the same page does not add a second page view.

Consent stays off until the site grants it:

```html
<script>
  window.Daymark = window.Daymark || {}
  window.Daymark.consent = function (status) {}
  // After the visitor accepts optional analytics:
  window.Daymark.consent('granted')
  // To stop and clear optional identifiers:
  window.Daymark.consent('denied')
  // To return to the undecided state:
  window.Daymark.consent('reset')
</script>
```

Test it by opening `/widget-test?business=your-slug`, granting consent, visiting two routes, opening the widget and completing a booking. Add `?daymark_debug=1` to keep those events in the isolated diagnostics counters. Test events stay out of live counters when `environment` is `test`.

Tracking is not live on a customer domain until Daymark has accepted an event from that authorised installation.
