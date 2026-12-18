# Shiok Side — desktop preview

Run `node server.js`, then open http://localhost:3000. No dependencies required.

## Scope
Interactive desktop-first concept with consumer, business, creator, supplier, organiser and admin workspaces. Example listings, analytics and loyalty balances are illustrative. State is localStorage per browser, not a shared database. Do not enter sensitive information. No real authentication, verification, payment, push delivery, QR verification, live map pins or supplier messages. Plan switching is a simulation. Food art is illustrative. The map is an OpenStreetMap embed and directions link to Google Maps.

## Production backlog
- PostgreSQL/PostGIS, authenticated sessions, role/outlet authorization, private document storage, audit logs, migrations and tests.
- Legitimately sourced listings, actual dishes, source provenance, licensed imagery, synchronized map pins, verified operating status and dietary data.
- Structured review moderation, edit/report flows, smoothed reviewer reputation, secure points ledger and abuse detection.
- Merchant claim review, verified ownership, subscription billing, server-side entitlements, campaign scheduling, consent and frequency enforcement.
- Transaction-backed loyalty programmes, signed single-use QR, atomic redemption/reservation, expiry and reversal logic, POS integrations.
- First-party event collection, privacy thresholds and honest analytics; market insights only when data is sufficient.
- Creator campaigns, supplier RFQs and comparisons, procurement, event vendor workflow, franchise enquiries and B2B messaging with actual backend workflows.
- Full mobile adaptation, accessibility review, end-to-end tests and launch readiness.

Pricing hypotheses: Verified free, Growth S$29/outlet/month, Pro S$79/outlet/month, Intelligence S$249+/organisation/month, Enterprise custom from S$699.
