# Daymark metrics

All cards, charts, drill-downs and CSV export use `daymark_report_period`. Periods are half-open business-local dates converted to UTC. A dash means the denominator is zero or the measurement is unavailable. Zero means a measured count is zero.

| Metric | Formula |
| --- | --- |
| Visitors | Distinct consented visitor IDs with a session starting in the period. |
| Sessions | Distinct consented session IDs started in the period. |
| Page views | Accepted, deduplicated `page_view` events by event time. |
| Site-to-booking conversion | Sessions started in the period linked to a confirmed booking within 24 hours, divided by those sessions. A session counts once. |
| AI-referred visitors | Distinct visitor IDs with at least one AI-referral session in the period. Share uses all measured visitors. |
| AI referral conversion | The session formula limited to sessions whose observed entry source was an AI referral. |
| Agent conversion | Distinct eligible agent journeys started in the period that reached confirmation within 24 hours, divided by eligible journeys. |
| Website funnel | Distinct sessions reaching each step in order: session, widget opened, service, availability, slot, review, approved, confirmed. |
| Agent funnel | Journeys, availability checked, approval requested, approved, confirmed. |
| Confirmed bookings | Distinct bookings by first confirmation time. Later cancellation does not remove the confirmation. |
| AI share | AI-channel confirmed bookings divided by all confirmed bookings. |
| AI-influenced bookings | Distinct union of AI-referral linked bookings and AI-channel bookings. Overlap counts once. |
| Lead conversion | Distinct leads created in the period with at least one confirmed or completed booking by period end, divided by leads created in the period. |
| Crawler requests | Authenticated server events classified as crawlers. They are excluded from visitor and agent funnels. |

Attribution cannot prove what caused a customer to book. A claimed UTM campaign is tagged traffic, not provider identity.
