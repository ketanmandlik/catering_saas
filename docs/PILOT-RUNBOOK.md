# Caterly pilot runbook

The pilot covers the caterer mobile app, public booking page, API, and Super Admin. Invite two or three catering businesses that have agreed to participate. Use one named pilot coordinator and one platform admin for assistance and incident triage.

## Release setup

1. Provision PostgreSQL in the chosen staging environment. Put the API behind the HTTPS ingress. Let the database accept connections from API and migration workers. Inject the database credentials and three distinct authentication secrets through the host.
2. Configure live SMS delivery with the pilot sender and test OTP and invitation delivery to an opted-in Indian mobile number. Confirm the sender, templates, and routes are enabled for the pilot numbers in the provider account.
3. Deploy the API and run `pnpm --filter @caterly/api migration:run` with staging credentials. Verify `GET /api/v1/health` and `GET /api/v1/health/ready`. Set `HTTP_TRUST_PROXY_HOPS` only after the ingress strips untrusted forwarded headers and direct access to the API listener is blocked.
4. Set `PUBLIC_PORTAL_URL` to the externally reachable HTTPS booking site. Build the portal and admin with their public API URLs, set the portal runtime `PORTAL_API_URL` if it uses an internal route, and configure the deployed browser origins in the API CORS list. Verify phone and desktop submission against the deployed services.
5. Provision named platform admins through `pnpm --filter @caterly/api admin:create`. Keep bootstrap credentials in the secret system during provisioning. Test login, sign-out, expired sessions, and admin action auditing.
6. Build the mobile release with `MOBILE_API_URL` defined. Test a signed Android build on a real Android device and an iOS build on a real iPhone. Publish the approved builds to internal distribution or TestFlight after the staging gates pass.

### Backup and operational checks

- Run a PostgreSQL backup prior to each staging migration and keep scheduled encrypted backups in the hosting environment. Normalize the data retention and deletion procedure with the pilot owner before collecting real customer inquiries.
- Allow at least 6 MiB at the ingress for `POST /api/v1/business/media` so a 4 MB logo fits after base64 encoding.
- Rehearse the restore into an isolated database. Use `pg_dump --format=custom` and restore using `pg_restore --no-owner --no-privileges --exit-on-error`. Verify migration history, tenant status, a quote total, a payment ledger balance, and published media. Keep the restore record, backup timestamp, and recovery time in the pilot log.
- Route request logs and health checks to the chosen monitoring service. Alert on sustained API 5xx responses and readiness failures. Use the request ID for troubleshooting and keep OTP, contact details, and quote contents out of incident notes.
- Pause onboarding during a release failure. Return to the previous compatible app and web artifacts, and restore the tested backup only when recovery requires it. Preserve the affected database for investigation and avoid retrying a migration until the failure is understood.
- For an export or deletion request, verify the owner's identity, scope the request to the business or contact, and record approval and the completion timestamp. Rehearse the procedure on synthetic data before collecting live pilot records. Keep financial and consent retention decisions in the pilot policy.

## Acceptance walkthrough

1. Owner chooses English, Marathi, or Hindi, signs in by OTP, and creates their business. Verify exactly one Professional trial and its date in Super Admin. Invite a second verified number, accept the invitation, and verify both identities see the same tenant.
2. Create a sample menu category, an item, and a per-guest package. Configure the booking page, upload a logo and gallery photo, and share the booking QR. Scan the QR from a second device with no Caterly session. Submit an inquiry and check the matching mobile inbox.
3. Create and share a quotation PDF through the system share sheet. Revise the quote after changing the menu price, then reopen the original version and verify its total stayed fixed.
4. Confirm the chosen quote and record an advance once. Assign staff and add a checklist task. Complete the event while a balance remains due, then record the final payment and verify the balance becomes zero.
5. Verify a user in another business cannot read the inquiry, PDF, booking, or payment data. Expire the trial in staging, confirm protected writes are denied while history stays visible, and restore access using an audited admin override. Repeat language and accessibility checks on both mobile platforms with large text.
6. Verify the support contact, release rollback, and monitoring alerts. Record build IDs, environments, screenshots where there is no customer data, and pass/fail status.

## Caterer onboarding

Start with one business owner and ask each caterer to bring a menu and one sample event. For a synthetic run, use a Mains category with a vegetable curry, a Bread category with chapati, and a Family Buffet package at an example ₹450 per guest. Use a rehearsal inquiry for 80 guests, a test advance, and a printed QR generated by the app. Delete the rehearsal data according to the pilot policy before onboarding production customers.

Record the time to create the inquiry and share the first quote, the number of inquiries converted, technical defects, crashes, and support requests. Capture the app version, platform, locale, workflow step, expected result, and actual result. Use masked test IDs for reports. Keep blockers and data or access defects at the top of triage.

Pilot exit requires at least two participating caterers to finish the core workflow independently, both mobile builds to pass, and all critical defects to be resolved. Record which steps needed assistance and use those findings to prioritize the next release.
