ATTENDX — CLOUD-READY RELEASE

Start here: open SETUP.md. This release uses Supabase for shared authentication and data, IndexedDB for offline check-ins, and an optional Resend-powered Supabase Edge Function for director email reports.

Quick local run on Windows:
1. Install Node.js LTS.
2. Configure config.js with your Supabase project URL and anon/public key.
3. Complete the database and admin setup in SETUP.md.
4. Double-click run.bat.
5. Open http://localhost:4173.

There are no demo credentials. Create your school's first admin account in Supabase as described in SETUP.md. Do not place a service_role key in config.js. Do not use real student information until the school approves the system and security setup.

Features: role-based access, student directory, QR cards, QR camera/manual check-in, offline attendance queue, cloud sync, reports, CSV export, and director email workflow after explicit attendance closure.

In-app staff creation is available to admins after completing section 8 of SETUP.md and deploying the create-staff-user Edge Function. Parents and students do not have accounts; the login is for school staff only.


STUDENT PHOTO VERIFICATION
--------------------------
This update changes scanning so a valid QR code does NOT immediately mark a student present. The guard first sees the student's school photo, name, ID and class, then must confirm that the child standing at the gate matches the photo. If the photo is missing or cannot load, attendance is not recorded.

Before using this feature:
1. Back up the Supabase project.
2. Open Supabase Dashboard -> SQL Editor.
3. Run supabase/student-photos-migration.sql.
4. Sign in as the administrator and add/update each student's photo in Students.
5. Sign in on each guard device while online and Sync so the roster and short-lived photo links are refreshed.

Photos are stored in a PRIVATE Supabase Storage bucket. Only active staff in the same school can view photos; only admins can upload, replace or delete them. The app accepts JPG, PNG and WebP files up to 5 MB. Signed photo links expire after 24 hours and refresh on sync.

IMPORTANT: Student photos are personal information, especially because students are children. Obtain written school approval and the required parent/guardian consent before collecting or uploading photos. Use school-owned accounts/devices, restrict access, and agree on retention/deletion rules. Do not use real student photos in a demo or competition without approval; use fictional test students instead. Have staff visually compare the child with the photo. This is a human identity check, not facial-recognition technology, and must not be treated as infallible.


STUDENT DIRECTORY PHOTO DISPLAY
-------------------------------
The Students directory now displays each student's stored school photo beside their name and student code. Grade and section remain visible in their own columns. If a photo is missing or its signed link cannot load, the row shows the student's initials instead. Admins can continue to add or update photos from the row actions.


ADVANCED SCHOOL OPERATIONS UPDATE

This package adds: attendance analytics (last 30 days), student profile popups with recent attendance, a school activity/audit log, absence follow-up statuses and notes, class/section management, guard-device sync monitoring, early-departure records, and printable reports (use the browser print dialog and choose Save as PDF).

REQUIRED DATABASE MIGRATION

After the base AttendX schema and student-photos-migration.sql have been applied, open Supabase Dashboard -> SQL Editor and run: supabase/attendx-advanced-features-migration.sql

This migration creates attendance_events, absence_followups, class_groups, and early_departures with row-level security. It does not change existing student or attendance rows. Admins and directors can use the reporting pages; only admins can create class groups.

IMPORTANT LIMITS

- Analytics and reports use records currently synchronized to the device. A report must remain provisional until all gate devices have synchronized and a director/admin has checked them.
- Offline check-ins remain in the existing local queue. Their audit event is written after successful cloud sync.
- The activity log is operational evidence, not tamper-proof forensic logging.
- Student and guardian information is sensitive. Use real records only after school approval, guardian consent where required, and review of storage/RLS policies.
- Print / Save PDF opens the browser print dialog; it does not silently upload or email a PDF.


ETHIOPIAN CALENDAR DISPLAY
--------------------------
AttendX now displays attendance dates, student attendance history, analytics dates, activity timestamps, device sync timestamps, and printable report dates using the Ethiopian (Ge'ez) calendar. Attendance date keys are still stored and synchronized as ISO Gregorian dates (YYYY-MM-DD) in Supabase and IndexedDB. This is intentional: it preserves existing database records, uniqueness rules, offline sync, reports, and date queries. The Ethiopian date is generated for display using the browser's built-in Intl calendar support; no extra library or SQL migration is required.
