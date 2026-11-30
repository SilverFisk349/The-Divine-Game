# Public account release v0.5.0 — staged, not deployed

- Base: tested v0.4.27.
- Root / and /index.html remain the official game. Legacy GitHub Pages links continue redirecting through the existing CNAME; query strings do not pin a build.
- /account-test/index.html forwards query and fragment to the root, retaining the previously tested authentication callback. Browser confirmation/recovery/Google flows must be tested on the final host before opening registrations.
- Existing local-only game saves are intentionally not migrated. Test account cloud saves remain intact. The compatibility marker lets the old game updater recognize this release.
- Root PWA service worker does not serve old game HTML when offline. Session and auto-update safety from v0.4.27 retained.
- Release blockers: finalize controller legal name and contact, age policy, retention/deletion routine, processor/transfer details, terms/privacy approval; confirm Google production branding and auth redirect configuration; confirm SMTP and provider capacity/rate limits. The existing invite-only registration trigger remains in place until these checks are complete. No registration policy changed in this staging step.
- After approval, update draft legal pages, remove test-only signup restrictions while retaining account validation and abuse controls, deploy this branch to main, test public account creation, email confirmation, recovery, old URL, installed PWA and session takeover. Roll back to base commit if necessary.
