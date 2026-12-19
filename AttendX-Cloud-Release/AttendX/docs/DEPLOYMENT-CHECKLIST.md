# AttendX production deployment checklist

Use this checklist before a school starts using real attendance records.

## Hosting and configuration

- [ ] Deploy the app to an HTTPS static host.
- [ ] Set the correct Supabase project URL and publishable/anon key in `config.js`.
- [ ] Confirm that no service-role key, setup code, or other server secret is present in browser files.
- [ ] Add the production app URL to Supabase Authentication redirect URL allow-list.
- [ ] Confirm the service worker and web app manifest load from the production domain.
- [ ] Test installation on the actual Android devices and school computers.

## Supabase

- [ ] Apply the base schema.
- [ ] Apply the student-photo migration if photo verification is enabled.
- [ ] Apply the advanced-features migration if those pages are enabled.
- [ ] Review row-level security policies for each table and Storage bucket.
- [ ] Create the first administrator using the documented setup flow.
- [ ] Remove the one-time setup secret after initial setup.
- [ ] Configure backups and verify that a restore procedure is documented.

## Accounts and privacy

- [ ] Use school-owned hosting, Supabase, and email-provider accounts.
- [ ] Create individual accounts for administrators, directors, and guards.
- [ ] Require strong passwords and email verification as appropriate.
- [ ] Obtain school approval and required guardian consent before storing student photos or personal details.
- [ ] Define who can view student and guardian information.
- [ ] Define a retention and deletion process for student records and photos.
- [ ] Use fictional data during demonstrations and testing.

## Go-live checks

- [ ] Test each role with a separate account.
- [ ] Test QR check-in and duplicate-day protection.
- [ ] Test missing-photo behavior if photo verification is enabled.
- [ ] Test offline queueing and later synchronization.
- [ ] Verify every guard device is synchronized before closing a day's register.
- [ ] Confirm the director report reaches the intended school email.
- [ ] Record the person responsible for support and incident response.

Do not use real student records until the school has approved the deployment and its privacy and access controls.