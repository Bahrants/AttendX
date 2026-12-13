# AttendX — Cloud-ready school attendance app

AttendX is a responsive installable web app for Windows and Android. It uses Supabase Auth + Postgres for shared accounts and records, IndexedDB for local attendance storage, and a Supabase Edge Function + Resend for director email notifications.

**This is a deployable first release, not a preconfigured hosted school system.** You must create and configure the school's Supabase and email-provider accounts. Never put real student records into an unconfigured test deployment.

## 1. What works in this release

- Email/password sign-in using Supabase Auth; no hard-coded demo passwords.
- Roles: `admin`, `director`, `guard` (enforced by database row-level security).
- Shared student directory and attendance records across signed-in devices.
- Admin can add students and generate/print unique QR cards.
- Guard can scan QR codes using a phone camera or manually enter a student ID.
- Attendance is saved locally in IndexedDB immediately and queued for cloud upload when offline.
- Duplicate student/day attendance is blocked locally and by a database unique constraint across devices.
- Director/admin can view provisional absence reports, confirm the register is complete, close the day, and send the report to the director email.
- CSV exports, dark theme, mobile layout, and PWA install manifest.

## 2. Create the Supabase project

1. Create a project at https://supabase.com/ and keep its database password private.
2. Open **Project Settings → API**. Copy the Project URL and the `anon` / publishable public key.
3. Edit `config.js` and paste those two values. Do **not** paste a `service_role` key into `config.js` or any browser file.
4. In the Supabase SQL Editor, run all of `supabase/schema.sql`.
5. In **Authentication → Providers**, keep Email enabled. For a school deployment, configure SMTP and require email verification. Do not enable public sign-up for an open school system.
6. In **Authentication → URL Configuration**, add `http://localhost:4173` to the redirect URL allow-list. Add your production HTTPS domain there after deployment so password-reset links can return to AttendX.

## 3. Set up the school and first administrator

The first administrator is created from AttendX's **Set up this school** screen. The setup function creates the school, Auth account, and matching admin profile together. It can also finish setup for an Auth user that was already created but has no profile yet; the password entered here becomes that user's password.

1. Install the Supabase CLI if needed, open a terminal in the AttendX folder, sign in, and link this folder to the project:

   ```bash
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   ```

2. Generate a private one-time setup code (at least 24 characters), then add it as a Supabase Function secret. For example, generate one with Node.js:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   supabase secrets set ATTENDX_SETUP_CODE=PASTE_GENERATED_CODE_HERE
   ```

   Do not put this code or a service-role key in `config.js` or any browser file.
3. Deploy the setup function:

   ```bash
   supabase functions deploy setup-school
   ```

4. Open AttendX, choose **Set up this school**, and enter the school name, director/report email, administrator's name and email, a password of at least 12 characters, and the private setup code. The email is confirmed as part of this trusted first-admin setup so the administrator can sign in immediately.
5. After the school is ready, remove the setup code from the Supabase project:

   ```bash
   supabase secrets unset ATTENDX_SETUP_CODE
   ```

The setup page refuses to run once a school profile exists. This release supports one school per Supabase project. Then use the in-app **Staff management** page to create director and guard accounts; it creates each Auth user and matching school profile together. Do not create staff through Authentication -> Users manually.

## 4. Deploy the director email function

1. Create a Resend account at https://resend.com/ and verify a sender domain owned by the school. Do not use a personal or unverified sender for real parent/school communications.
2. Install the Supabase CLI and sign in, then link this folder to the project:

   ```bash
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   ```
3. Set the function secrets (use your actual values):

   ```bash
   supabase secrets set RESEND_API_KEY=re_... ATTENDX_FROM_EMAIL="AttendX <attendance@your-school.org>"
   ```

   Supabase supplies `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions. Never expose the service role key to the browser.
4. Deploy:

   ```bash
   supabase functions deploy send-absence-report
   ```
5. Set the correct director email in `public.schools.director_email`.

The report function only sends after a director/admin has closed that date. The app asks the user to confirm that every gate device has synchronized. The school must actually verify this; the software cannot know that an offline device sitting elsewhere has unsent scans.

## 5. Run locally on Windows

1. Install Node.js LTS from https://nodejs.org/.
2. Extract the ZIP.
3. Open the AttendX folder in VS Code or File Explorer.
4. Double-click `run.bat` (or run `npm`-free server using `node server.js`).
5. Open http://localhost:4173 and sign in with the admin account you created.

For camera scanning and PWA install, use localhost or HTTPS. To install on Android or other school computers, deploy the folder to an HTTPS static host (for example, Cloudflare Pages, Netlify, or Vercel). Configure `config.js` before deployment. The static app can be hosted independently from Supabase.

## 6. Offline behavior and important limits

- A device must sign in online at least once and load the student directory before it can scan offline. Its Supabase session and local student list are cached on that device.
- Offline scans are stored in that device's IndexedDB and uploaded when the connection returns. Do not clear browser data or uninstall the app until pending scans have synchronized.
- Adding students requires an internet connection. Changes made by an admin appear on other devices after their next sync.
- The database blocks more than one attendance row per student per day. If two devices scan the same student while disconnected, the first cloud insert wins when they sync; the other scan will be rejected as a duplicate by the database.
- The app does not silently treat an offline device as synchronized. A director/admin must check all registered guard devices and explicitly confirm before closing the day. A closed report should be corrected by an authorized administrator if a late device sync reveals an error.
- This release does not implement push notifications to parents, facial recognition, payroll, student self-check-in, bulk CSV import, or automated multi-campus management. Schools can add these after a security review.
- Email reports go to the configured director email, not directly to parents. Parent contact must follow school policy and be handled by authorized staff.
- QR codes are bearer identifiers and can be copied. Guards must verify the student in person; QR alone is not identity proof.

## 7. Student photo verification at the gate

This update adds an identity-check step before a scan can record attendance. A valid QR scan opens a confirmation dialog showing the student's photo, name, ID, grade and section. The guard must compare the child physically present with the photo and press **Confirm present**. If the photo is missing or cannot load, the app does not record attendance. Manual ID entry uses the same verification step.

Before enabling it, back up the database and run `supabase/student-photos-migration.sql` in the Supabase SQL Editor. This adds `students.photo_path`, creates a private `student-photos` Storage bucket, and adds policies allowing active staff in the same school to read photos while only admins can upload/update/delete them. Admins can add or replace a student's photo from the Students page.

Photos are JPG, PNG or WebP, up to 5 MB. The app creates signed photo links that expire after 24 hours; guard devices should sync while online before the school day. Existing students must have photos uploaded and synced before guards can check them in.

Student photos are sensitive personal information. Obtain written school approval and required parent/guardian consent before collection. Use school-owned accounts/devices, restrict access, and define retention/deletion procedures. Use fictional photos for demonstrations unless the school has approved real student images. The guard's visual comparison is a human check, not facial recognition or a guarantee against impersonation.

## 8. Before using real student data

Get written school approval. Have the school own the Supabase, hosting, and email accounts. Review local privacy and child-data requirements, restrict access to guardian contact information, configure backups and email verification, use HTTPS, test role permissions, rotate compromised QR tokens, and agree on retention/deletion procedures. Use fictional data until those checks are complete.

Guardian names and phone numbers are stored in a separate `student_guardians` table. Database policies restrict those contact details to administrator/director accounts; guards only receive the student roster fields required to validate QR check-ins.

## 9. Enable in-app staff management (admin only)

Parents and students do not sign in to AttendX. The login screen is for authorized school staff only: administrators, directors, and guards. Parents are contacted by the school using the guardian contact details held by authorized staff; they do not get app accounts.

To enable the **Staff management** page:

1. In Supabase SQL Editor, run `supabase/staff-management-migration.sql`.
2. Install the Supabase CLI if you have not already, open a terminal in this project folder, and run:
   ```bash
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   supabase functions deploy create-staff-user
   ```
3. Confirm the function is deployed in Supabase → Edge Functions.
4. In Supabase → Authentication → URL Configuration, allow your local URL `http://localhost:4173` and your production HTTPS URL when deployed.
5. Configure school-owned SMTP in Authentication → SMTP Settings so staff confirmation and password-reset emails can be delivered. Keep email confirmation enabled for staff accounts.
6. Sign out and back in as the administrator, then open **Staff management** → **Add staff member**. Create director and guard accounts there.

The Edge Function validates the caller's signed-in identity and administrator role, creates the Auth user server-side, and assigns the new profile to the same school. Its service-role key is provided by Supabase to the function runtime only; never put it in `config.js`. The function only allows `director` and `guard` roles; it cannot create another administrator. If profile creation fails, it rolls back the newly created Auth user.

Use a temporary password of at least 12 characters and share it privately. The staff member should confirm their email and use **Forgot password?** on the login screen to set a private password. Do not send passwords through group chats.


## 10. Staff deactivation and individual permissions

After installing this update:

1. In Supabase → SQL Editor, run `supabase/staff-permissions-migration.sql`.
2. In Supabase → Edge Functions → Deploy a new function → Via Editor, create a function named `manage-staff-user`.
3. Replace its editor contents with `supabase/functions/manage-staff-user/index.ts` from this project and deploy it. Keep JWT verification enabled.
4. Open AttendX again and sign in as the admin. Staff Management now has **Permissions** and **Deactivate / Reactivate** actions.

Permissions control access to the Dashboard, Students, Scan attendance, Attendance records, and Absence reports pages. Admin-only staff management and student creation stay restricted to admins. Deactivation blocks future sign-ins and database access through row-level security; devices that are offline may not receive the change until they reconnect. Attendance history is retained.

Never put a Supabase service-role/secret key in browser files. The new Edge Function uses the server-side service-role environment variable supplied by Supabase.


## 10. Advanced attendance operations

After the base schema and `supabase/student-photos-migration.sql` are installed, run `supabase/attendx-advanced-features-migration.sql` in the Supabase SQL Editor. This adds the activity log, absence follow-up, class groups, and early-departure records with school-scoped row-level security.

The app then provides attendance analytics, student profile popups, a director/admin activity log, absence follow-up statuses, class/section management, guard-device monitoring, early-departure recording, and printable reports. PDF output uses the browser print dialog: choose **Save as PDF**.

Analytics and absence totals are based on attendance records synchronized to the current device. Do not treat a provisional absence list as final until all registered guard devices have synchronized and the director/admin has verified the register. Offline check-ins remain queued locally and are added to the activity log after successful cloud synchronization.
